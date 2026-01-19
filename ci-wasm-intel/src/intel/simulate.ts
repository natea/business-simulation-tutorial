import type { ActionRecommendation, Prediction } from "./types";

type Action = {
  id: string;
  name: string;
  // cost in arbitrary units
  cost: number;
  // effect multipliers
  defendPricing: number;   // reduces damage from competitor price cuts
  productVelocity: number; // reduces damage from competitor product moves
  demandGen: number;       // offsets market/claims pressure
};

const ACTIONS: Action[] = [
  { id: "hold", name: "Hold course", cost: 0, defendPricing: 1.0, productVelocity: 1.0, demandGen: 1.0 },
  { id: "price_match", name: "Selective price matching", cost: 15, defendPricing: 1.6, productVelocity: 1.0, demandGen: 1.0 },
  { id: "ship_fast", name: "Accelerate product delivery", cost: 20, defendPricing: 1.0, productVelocity: 1.7, demandGen: 1.0 },
  { id: "market_push", name: "Targeted market + claims response", cost: 12, defendPricing: 1.0, productVelocity: 1.0, demandGen: 1.5 },
];

function rand(): number {
  return Math.random();
}

function sampleBernoulli(p: number): 0 | 1 {
  return rand() < p ? 1 : 0;
}

// Simple payoff model: higher is better
function scoreWorld(preds: Prediction[], action: Action): number {
  // baseline profit score
  let score = 100;

  for (const p of preds) {
    const happens = sampleBernoulli(p.probability);
    if (!happens) continue;

    // damage by category
    if (p.category === "Pricing") score -= 18 / action.defendPricing;
    if (p.category === "Product") score -= 14 / action.productVelocity;
    if (p.category === "Technology") score -= 10 / action.productVelocity;
    if (p.category === "Market") score -= 12 / action.demandGen;
    if (p.category === "Claims") score -= 8 / action.demandGen;
  }

  score -= action.cost;
  return score;
}

function percentile(xs: number[], p: number): number {
  if (xs.length === 0) return NaN;
  const sorted = [...xs].sort((a, b) => a - b);
  const idx = Math.floor(p * (sorted.length - 1));
  return sorted[idx];
}

export function recommendActions(predictions: Prediction[], runs = 2000): ActionRecommendation[] {
  const recs: ActionRecommendation[] = [];

  for (const action of ACTIONS) {
    const scores: number[] = [];
    for (let i = 0; i < runs; i++) {
      scores.push(scoreWorld(predictions, action));
    }

    const expectedValue = scores.reduce((a, b) => a + b, 0) / scores.length;
    const downsideP10 = percentile(scores, 0.1);

    recs.push({
      actionId: action.id,
      actionName: action.name,
      expectedValue,
      downsideP10,
      explanation:
        `Optimizes expected outcome while managing downside. ` +
        `Cost=${action.cost}, defendPricing=${action.defendPricing}, productVelocity=${action.productVelocity}, demandGen=${action.demandGen}`,
    });
  }

  // Sort by expected value, break ties by downside risk
  recs.sort((a, b) => (b.expectedValue - a.expectedValue) || (b.downsideP10 - a.downsideP10));
  return recs;
}
