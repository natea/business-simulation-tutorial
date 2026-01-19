import { embed128 } from "./embedder128";
import type { Prediction, Signal } from "./types";

// Mock GNN layer implementation
// In production, you would use @ruvector/gnn-wasm when available
class MockGNNLayer {
  private inputDim: number;
  private hiddenDim: number;

  constructor(inputDim: number, hiddenDim: number, _heads: number, _dropout: number) {
    this.inputDim = inputDim;
    this.hiddenDim = hiddenDim;
  }

  forward(
    nodeEmbedding: number[],
    neighborEmbeddings: number[][],
    edgeWeights: number[]
  ): number[] {
    // Simplified GNN forward pass: weighted aggregation of neighbors
    const result = new Array(this.hiddenDim).fill(0);

    // Self-contribution (projected to hidden dim)
    for (let i = 0; i < this.hiddenDim; i++) {
      result[i] = nodeEmbedding[i % this.inputDim] * 0.5;
    }

    // Neighbor aggregation with attention-like weighting
    if (neighborEmbeddings.length > 0) {
      const totalWeight = edgeWeights.reduce((a, b) => a + b, 0) || 1;
      for (let n = 0; n < neighborEmbeddings.length; n++) {
        const w = edgeWeights[n] / totalWeight;
        for (let i = 0; i < this.hiddenDim; i++) {
          result[i] += neighborEmbeddings[n][i % this.inputDim] * w * 0.5;
        }
      }
    }

    // Simple activation (tanh)
    return result.map(x => Math.tanh(x));
  }
}

// Cosine similarity helper
function cosine(a: Float32Array, b: Float32Array): number {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
}

function l2(v: Float32Array): number {
  let s = 0;
  for (let i = 0; i < v.length; i++) s += v[i] * v[i];
  return Math.sqrt(s);
}

export async function computeCompetitorPressure(args: {
  competitorIds: string[];
  signals: Signal[];
  predictions: Prediction[];
}): Promise<Record<string, number>> {
  const { competitorIds, signals, predictions } = args;

  // 1) competitor embedding = average of recent signals (simple baseline)
  const compVec: Record<string, Float32Array> = {};
  for (const c of competitorIds) {
    const recent = signals.filter(s => s.competitorId === c).slice(0, 20);
    if (recent.length === 0) {
      compVec[c] = embed128(`competitor:${c}`);
      continue;
    }
    const v = embed128(recent.map(r => `${r.title}\n${r.text}`).join("\n\n"));
    compVec[c] = v;
  }

  // 2) Build neighbors by similarity
  const neighbors: Record<string, Array<{ id: string; w: number }>> = {};
  for (const c of competitorIds) {
    const sims = competitorIds
      .filter(x => x !== c)
      .map(x => ({ id: x, w: Math.max(0, cosine(compVec[c], compVec[x])) }))
      .sort((a, b) => b.w - a.w)
      .slice(0, 6); // top neighbors
    neighbors[c] = sims;
  }

  // 3) GNN layer: input_dim=128, hidden_dim=64, heads=4, dropout=0.1
  const layer = new MockGNNLayer(128, 64, 4, 0.1);

  // 4) Forward pass per competitor node
  const pressure: Record<string, number> = {};
  for (const c of competitorIds) {
    const node = Array.from(compVec[c]); // Vec<f32>
    const neigh = neighbors[c];
    const neighEmbeddings = neigh.map(n => Array.from(compVec[n.id])); // array of Vec<f32>
    const edgeWeights = neigh.map(n => n.w); // Vec<f32>

    // forward(node_embedding, neighbor_embeddings, edge_weights)
    const updated = layer.forward(node, neighEmbeddings, edgeWeights);

    // pressure score: magnitude of update times neighborhood prediction activity
    const updatedVec = new Float32Array(updated);
    const delta = Math.max(0, l2(updatedVec) - l2(compVec[c]));

    // neighborhood "heat": sum of neighbor probabilities
    const neighHeat = neigh.reduce((s, n) => {
      const p = predictions
        .filter(pr => pr.competitorId === n.id)
        .slice(0, 5)
        .reduce((a, pr) => a + pr.probability, 0);
      return s + p * n.w;
    }, 0);

    pressure[c] = Number((delta * (1 + neighHeat)).toFixed(4));
  }

  return pressure;
}
