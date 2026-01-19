function dot(a: Float32Array, b: Float32Array): number {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
}

function softmax(xs: number[], temperature = 1): number[] {
  const t = Math.max(1e-6, temperature);
  const m = Math.max(...xs);
  const exps = xs.map(x => Math.exp((x - m) / t));
  const sum = exps.reduce((a, b) => a + b, 0) || 1;
  return exps.map(e => e / sum);
}

/**
 * Single-head attention weights between a "query" vector and a set of signal vectors.
 * This is enough to produce precursor signals + better aggregation.
 */
export function attentionWeights(query: Float32Array, keys: Float32Array[]): number[] {
  const d = query.length;
  const scores = keys.map(k => dot(query, k) / Math.sqrt(d));
  return softmax(scores, 0.7);
}
