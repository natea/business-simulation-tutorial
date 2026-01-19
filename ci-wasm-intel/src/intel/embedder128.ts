const DIM = 128 as const;

// Bump this when you change tokenization, hashing, weighting, etc.
export const EMBEDDER_VERSION = "hash128-v1";

// Simple tokenization
function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

// FNV-1a 32-bit hash
function fnv1a(str: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function l2Normalize(v: Float32Array): Float32Array {
  let sum = 0;
  for (let i = 0; i < v.length; i++) sum += v[i] * v[i];
  const norm = Math.sqrt(sum) || 1;
  for (let i = 0; i < v.length; i++) v[i] /= norm;
  return v;
}

/**
 * Fast 128D text embedder using feature hashing.
 * Works well as a baseline, and is cheap enough for heavy simulations.
 */
export function embed128(text: string): Float32Array {
  const v = new Float32Array(DIM);
  const tokens = tokenize(text);

  for (const tok of tokens) {
    const h = fnv1a(tok);
    const idx = h % DIM;

    // Signed hashing to reduce collisions
    const sign = (h & 1) === 0 ? 1 : -1;

    // Light TF shaping: repeated tokens matter, but not linearly
    v[idx] += sign * 1.0;
  }

  return l2Normalize(v);
}
