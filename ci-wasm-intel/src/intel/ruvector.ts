// Mock implementations for RuVector WASM
// These provide the expected API while using in-memory storage
// In a production app, you would use the actual @ruvector/wasm packages when available

export const VECTOR_DIM = 128;
const VEC_DB_NAME = "ci_signals_vecdb_v1";
const GRAPH_STORAGE_KEY = "ci_graph_cypher_v1";

// In-memory vector storage
type VectorEntry = {
  id: string;
  vector: Float32Array;
  metadata: unknown;
};

// Mock VectorDB implementation
class MockVectorDB {
  private entries: Map<string, VectorEntry> = new Map();

  constructor(_dimension: number, _metric: string, _useHnsw: boolean) {
    // Configuration stored for potential future use
  }

  insert(vector: Float32Array, id: string, metadata: unknown): void {
    this.entries.set(id, { id, vector: new Float32Array(vector), metadata });
  }

  get(id: string): VectorEntry | null {
    return this.entries.get(id) || null;
  }

  delete(id: string): boolean {
    return this.entries.delete(id);
  }

  search(query: Float32Array, k: number): Array<{ id: string; score: number }> {
    const results: Array<{ id: string; score: number }> = [];

    for (const [id, entry] of this.entries) {
      const score = this.cosine(query, entry.vector);
      results.push({ id, score });
    }

    return results
      .sort((a, b) => b.score - a.score)
      .slice(0, k);
  }

  private cosine(a: Float32Array, b: Float32Array): number {
    let dot = 0, magA = 0, magB = 0;
    for (let i = 0; i < a.length; i++) {
      dot += a[i] * b[i];
      magA += a[i] * a[i];
      magB += b[i] * b[i];
    }
    return dot / (Math.sqrt(magA) * Math.sqrt(magB) || 1);
  }

  async save_to_indexed_db(): Promise<void> {
    const data = Array.from(this.entries.entries()).map(([id, entry]) => ({
      id,
      vector: Array.from(entry.vector),
      metadata: entry.metadata,
    }));
    localStorage.setItem(VEC_DB_NAME, JSON.stringify(data));
  }

  static async load_from_indexed_db(name: string): Promise<MockVectorDB> {
    const data = localStorage.getItem(name);
    if (!data) throw new Error("No data found");

    const db = new MockVectorDB(VECTOR_DIM, "cosine", true);
    const entries = JSON.parse(data);
    for (const entry of entries) {
      db.entries.set(entry.id, {
        id: entry.id,
        vector: new Float32Array(entry.vector),
        metadata: entry.metadata,
      });
    }
    return db;
  }
}

// Mock GraphDB implementation
class MockGraphDB {
  private nodes: Map<string, { id: string; labels: string[]; properties: Record<string, unknown> }> = new Map();
  private edges: Map<string, { id: string; from: string; to: string; type: string; properties: Record<string, unknown> }> = new Map();
  private nodeCounter = 0;
  private edgeCounter = 0;

  constructor(_metric?: string) {}

  createNode(labels: string[], properties: Record<string, unknown>): string {
    const id = `node_${++this.nodeCounter}`;
    this.nodes.set(id, { id, labels, properties });
    return id;
  }

  createEdge(from: string, to: string, type: string, properties: Record<string, unknown>): string {
    const id = `edge_${++this.edgeCounter}`;
    this.edges.set(id, { id, from, to, type, properties });
    return id;
  }

  async importCypher(statements: string[]): Promise<number> {
    // Simplified: just count statements as imported
    return statements.length;
  }

  exportCypher(): string {
    const lines: string[] = [];

    for (const node of this.nodes.values()) {
      const labelsStr = node.labels.map(l => `:${l}`).join("");
      const propsStr = JSON.stringify(node.properties);
      lines.push(`CREATE (n${labelsStr} ${propsStr})`);
    }

    for (const edge of this.edges.values()) {
      lines.push(`MATCH (a), (b) WHERE id(a) = '${edge.from}' AND id(b) = '${edge.to}' CREATE (a)-[:${edge.type}]->(b)`);
    }

    return lines.join("\n");
  }
}

let _vec: MockVectorDB | null = null;
let _graph: MockGraphDB | null = null;

export async function getVectorDB(): Promise<MockVectorDB> {
  if (_vec) return _vec;

  try {
    _vec = await MockVectorDB.load_from_indexed_db(VEC_DB_NAME);
    return _vec;
  } catch {
    _vec = new MockVectorDB(VECTOR_DIM, "cosine", true);
    return _vec;
  }
}

export async function persistVectorDB(): Promise<void> {
  const db = await getVectorDB();
  await db.save_to_indexed_db();
}

export async function getGraphDB(): Promise<MockGraphDB> {
  if (_graph) return _graph;

  _graph = new MockGraphDB("cosine");

  // Restore graph from saved Cypher
  const cypher = localStorage.getItem(GRAPH_STORAGE_KEY);
  if (cypher && cypher.trim().length > 0) {
    const statements = cypher
      .split("\n")
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
    await _graph.importCypher(statements);
  }

  return _graph;
}

export async function persistGraphDB(): Promise<void> {
  const g = await getGraphDB();
  const cypher = g.exportCypher();
  localStorage.setItem(GRAPH_STORAGE_KEY, cypher);
}
