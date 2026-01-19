export type SignalSource =
  | "press"
  | "pricing"
  | "jobs"
  | "patent"
  | "github"
  | "partners"
  | "earnings"
  | "other";

export type SignalLabel =
  | "Pricing"
  | "Product"
  | "Market"
  | "Claims"
  | "Technology"
  | "Partnership"
  | "Hiring"
  | "Regulatory"
  | "Risk";

export type Signal = {
  id: string;
  competitorId: string;
  source: SignalSource;
  url: string;
  ts: number; // unix ms
  title: string;
  text: string;
  labels: SignalLabel[];
  embedderVersion: string;
};

export type PredictionCategory =
  | "Pricing"
  | "Product"
  | "Market"
  | "Claims"
  | "Technology";

export type Prediction = {
  id: string;
  competitorId: string;
  category: PredictionCategory;
  predictedMove: string;
  probability: number; // 0..1
  horizonDays: { min: number; max: number };
  createdAt: number;
  rationale: string;

  // Evidence includes an explicit "why" plus optional attention weight.
  evidence: Array<{
    signalId: string;
    url: string;
    why: string;
    weight?: number;
  }>;

  // Later filled in by backtesting
  resolvedAt?: number;
  outcome?: 0 | 1;

  embedderVersion: string;
};

export type ActionRecommendation = {
  actionId: string;
  actionName: string;
  expectedValue: number;
  downsideP10: number; // 10th percentile
  explanation: string;
};
