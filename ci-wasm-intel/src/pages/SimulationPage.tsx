import { useEffect, useState } from "react";
import type { Prediction } from "../intel/types";
import { listPredictions } from "../intel/predictor";
import { recommendActions } from "../intel/simulate";

export function SimulationPage() {
  const [preds, setPreds] = useState<Prediction[]>([]);
  const [runs, setRuns] = useState(2000);

  useEffect(() => {
    listPredictions().then(setPreds);
  }, []);

  const recs = recommendActions(preds.slice(0, 25), runs);

  return (
    <div style={{ padding: 16 }}>
      <h2>Simulation Runner</h2>
      <p>Monte Carlo simulations that turn predictions into action recommendations.</p>

      <label>
        Runs
        <input
          type="number"
          value={runs}
          onChange={(e) => setRuns(Number(e.target.value))}
          style={{ marginLeft: 8 }}
        />
      </label>

      <hr />

      {recs.map(r => (
        <div key={r.actionId} style={{ border: "1px solid #333", padding: 12, borderRadius: 8, marginBottom: 12 }}>
          <div style={{ fontWeight: 800 }}>{r.actionName}</div>
          <div>Expected value: {r.expectedValue.toFixed(2)}</div>
          <div>Downside P10: {r.downsideP10.toFixed(2)}</div>
          <p style={{ opacity: 0.85 }}>{r.explanation}</p>
        </div>
      ))}
    </div>
  );
}
