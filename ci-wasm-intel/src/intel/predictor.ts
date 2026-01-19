import { embed128 } from "./embedder128";
import { currentEmbedderVersion } from "./embedderVersioning";
import { attentionWeights } from "./attention";
import type { Prediction, PredictionCategory, Signal } from "./types";
import { listSignals } from "./signalRepo";
import { getVectorDB, persistVectorDB } from "./ruvector";

const PRED_IDS_KEY = "ci_prediction_ids_v1";

function loadPredIds(): string[] {
  try { return JSON.parse(localStorage.getItem(PRED_IDS_KEY) || "[]"); } catch { return []; }
}
function savePredIds(ids: string[]) {
  localStorage.setItem(PRED_IDS_KEY, JSON.stringify(ids));
}

function uid(prefix = "pred"): string {
  return `${prefix}_${Math.random().toString(16).slice(2)}_${Date.now()}`;
}

// Simple business timeline heuristics by category
function horizonFor(category: PredictionCategory): { min: number; max: number } {
  switch (category) {
    case "Pricing": return { min: 3, max: 21 };
    case "Claims": return { min: 7, max: 30 };
    case "Market": return { min: 14, max: 60 };
    case "Technology": return { min: 21, max: 90 };
    case "Product": return { min: 14, max: 120 };
  }
}

function clamp01(x: number) {
  return Math.max(0.01, Math.min(0.99, x));
}

type Rule = {
  category: PredictionCategory;
  move: string;
  baseP: number;
  when: (signals: Signal[]) => boolean;
};

const RULES: Rule[] = [
  {
    category: "Pricing",
    move: "price_change",
    baseP: 0.55,
    when: (s) => s.some(x => x.source === "pricing" || x.labels.includes("Pricing")),
  },
  {
    category: "Market",
    move: "enterprise_push",
    baseP: 0.50,
    when: (s) => s.some(x => x.labels.includes("Hiring") && /enterprise|sales|account executive/i.test(x.text)),
  },
  {
    category: "Technology",
    move: "tech_acceleration",
    baseP: 0.48,
    when: (s) => s.some(x => x.labels.includes("Technology") || /model|ai|platform|infrastructure/i.test(x.text)),
  },
  {
    category: "Product",
    move: "new_feature_or_sku",
    baseP: 0.45,
    when: (s) => s.some(x => x.labels.includes("Product")),
  },
];

export async function generatePredictionsForCompetitor(competitorId: string): Promise<Prediction[]> {
  const all = await listSignals();
  const recent = all.filter(s => s.competitorId === competitorId).slice(0, 30);

  // If no signals, no predictions
  if (recent.length === 0) return [];

  // Build a "situation query" vector from recent text
  const situationText = recent.map(s => `${s.title}\n${s.text}`).join("\n\n");
  const situationVec = embed128(situationText);

  // Pull analogs from vector DB (pattern-based component)
  const db = await getVectorDB();
  const analogs = db.search(situationVec, 12); // VectorDB.search(query, k, filter?)

  // Attention weights for precursor signals
  const signalVecs = recent.map(s => embed128(`${s.title}\n${s.text}`));
  const weights = attentionWeights(situationVec, signalVecs);

  const topEvidence = recent
    .map((s, i) => ({ s, w: weights[i] }))
    .sort((a, b) => b.w - a.w)
    .slice(0, 6);

  // Rule proposals
  const proposals = RULES.filter(r => r.when(recent)).map(r => {
    // crude analog boost based on how many analog matches exist
    const analogBoost = Math.min(0.15, analogs.length * 0.01);
    return {
      category: r.category,
      move: r.move,
      p: clamp01(r.baseP + analogBoost),
      rationale: `Rule match + analog boost. Top analog IDs: ${analogs.slice(0, 3).map((a: { id: string; score: number }) => a.id).join(", ")}`,
    };
  });

  // Persist predictions as vectors too (optional, but useful for later retrieval)
  const embedderVersion = currentEmbedderVersion();
  const ids = loadPredIds();

  const predictions: Prediction[] = proposals.map(p => {
    const id = uid();
    return {
      id,
      competitorId,
      category: p.category,
      predictedMove: p.move,
      probability: p.p,
      horizonDays: horizonFor(p.category),
      createdAt: Date.now(),
      rationale: p.rationale,
      evidence: topEvidence.map(e => ({
        signalId: e.s.id,
        url: e.s.url,
        why: `High precursor weight from recent context`,
        weight: Number(e.w.toFixed(4)),
      })),
      embedderVersion,
    };
  });

  for (const pred of predictions) {
    const v = embed128(
      `${pred.category}\n${pred.predictedMove}\n${pred.rationale}\n` +
      pred.evidence.map(e => e.signalId).join(",")
    );
    db.insert(v, pred.id, pred); // store prediction metadata
    ids.unshift(pred.id);
  }

  savePredIds(ids.slice(0, 2000));
  await persistVectorDB();

  return predictions;
}

export async function listPredictions(): Promise<Prediction[]> {
  const db = await getVectorDB();
  const ids = loadPredIds();

  const out: Prediction[] = [];
  for (const id of ids) {
    const entry = await db.get(id);
    if (!entry) continue;
    const meta = entry.metadata as Prediction;
    out.push(meta);
  }
  out.sort((a, b) => b.createdAt - a.createdAt);
  return out;
}
