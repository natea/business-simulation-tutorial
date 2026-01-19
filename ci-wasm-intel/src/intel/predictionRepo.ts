import { getVectorDB, persistVectorDB } from "./ruvector";
import type { Prediction } from "./types";
import { listPredictions } from "./predictor";

export async function setPredictionOutcome(predictionId: string, outcome: 0 | 1) {
  const db = await getVectorDB();
  const entry = await db.get(predictionId);
  if (!entry) return;

  const p = entry.metadata as Prediction;
  const updated: Prediction = { ...p, outcome, resolvedAt: Date.now() };

  // Replace
  db.delete(predictionId);
  // Re-embed optional. Keep it simple: reuse same embedder pipeline by embedding its text again if you want.
  // For tutorial we store metadata and ignore the vector for changed outcome.
  db.insert(entry.vector as any, updated.id, updated);

  await persistVectorDB();
}

export async function getPredictionsWithOutcomes(): Promise<Prediction[]> {
  return listPredictions();
}
