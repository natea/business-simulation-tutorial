import { useEffect, useState } from "react";
import type { Prediction } from "../intel/types";
import { getPredictionsWithOutcomes, setPredictionOutcome } from "../intel/predictionRepo";
import { brierScore, calibrationBuckets } from "../intel/backtest";

export function BacktestingPage() {
  const [preds, setPreds] = useState<Prediction[]>([]);

  async function refresh() {
    setPreds(await getPredictionsWithOutcomes());
  }

  useEffect(() => { refresh(); }, []);

  const score = brierScore(preds);
  const buckets = calibrationBuckets(preds);

  return (
    <div style={{ padding: 16 }}>
      <h2>Backtesting</h2>
      <p>Mark outcomes and track calibration with Brier score.</p>

      <div style={{ border: "1px solid #333", padding: 12, borderRadius: 8 }}>
        <div style={{ fontWeight: 800 }}>
          Brier score: {Number.isFinite(score) ? score.toFixed(4) : "No resolved predictions yet"}
        </div>

        <div style={{ marginTop: 8 }}>
          <div style={{ fontWeight: 700 }}>Calibration buckets</div>
          <ul>
            {buckets.map((b) => (
              <li key={`${b.lo}-${b.hi}`}>
                {(b.lo * 100).toFixed(0)}-{(b.hi * 100).toFixed(0)}%:
                {" "}n={b.n}, avgP={b.avgP.toFixed(2)}, hitRate={b.hitRate.toFixed(2)}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <hr />

      {preds.map(p => (
        <div key={p.id} style={{ border: "1px solid #333", padding: 12, borderRadius: 8, marginBottom: 12 }}>
          <div style={{ fontWeight: 800 }}>
            {p.competitorId} | {p.category} | {p.predictedMove} | {(p.probability * 100).toFixed(0)}%
          </div>
          <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
            <button onClick={async () => { await setPredictionOutcome(p.id, 1); await refresh(); }}>
              Mark True (1)
            </button>
            <button onClick={async () => { await setPredictionOutcome(p.id, 0); await refresh(); }}>
              Mark False (0)
            </button>
            <div style={{ opacity: 0.8 }}>
              Outcome: {typeof p.outcome === "number" ? p.outcome : "unresolved"}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
