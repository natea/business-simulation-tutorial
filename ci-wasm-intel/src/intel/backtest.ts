import type { Prediction } from "./types";

export function brierScore(predictions: Prediction[]): number {
  const resolved = predictions.filter(p => typeof p.outcome === "number");
  if (resolved.length === 0) return NaN;

  let sum = 0;
  for (const p of resolved) {
    const y = p.outcome as number; // 0 or 1
    const err = p.probability - y;
    sum += err * err;
  }
  return sum / resolved.length;
}

export function calibrationBuckets(predictions: Prediction[], bucketSize = 0.1) {
  const resolved = predictions.filter(p => typeof p.outcome === "number");
  const buckets: Array<{ lo: number; hi: number; n: number; avgP: number; hitRate: number }> = [];

  for (let lo = 0; lo < 1; lo += bucketSize) {
    const hi = lo + bucketSize;
    const b = resolved.filter(p => p.probability >= lo && p.probability < hi);
    if (b.length === 0) continue;

    const avgP = b.reduce((s, p) => s + p.probability, 0) / b.length;
    const hitRate = b.reduce((s, p) => s + (p.outcome || 0), 0) / b.length;

    buckets.push({ lo, hi, n: b.length, avgP, hitRate });
  }

  return buckets;
}
