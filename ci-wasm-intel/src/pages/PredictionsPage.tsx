import { useEffect, useState } from "react";
import type { Prediction } from "../intel/types";
import { generatePredictionsForCompetitor, listPredictions } from "../intel/predictor";

export function PredictionsPage() {
  const [preds, setPreds] = useState<Prediction[]>([]);
  const [competitorId, setCompetitorId] = useState("competitor_a");

  async function refresh() {
    setPreds(await listPredictions());
  }

  useEffect(() => { refresh(); }, []);

  async function onGenerate() {
    await generatePredictionsForCompetitor(competitorId);
    await refresh();
  }

  return (
    <div style={{ padding: 16 }}>
      <h2>Predictions</h2>
      <p>Evidence-backed predictions with probability and timeline ranges.</p>

      <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
        <input value={competitorId} onChange={e => setCompetitorId(e.target.value)} />
        <button onClick={onGenerate}>Generate Predictions</button>
      </div>

      <hr />

      {preds.map(p => (
        <div key={p.id} style={{ border: "1px solid #333", padding: 12, borderRadius: 8, marginBottom: 12 }}>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <div>
              <div style={{ fontWeight: 800 }}>
                {p.competitorId} | {p.category} | {p.predictedMove}
              </div>
              <div style={{ fontSize: 12, opacity: 0.8 }}>
                Created: {new Date(p.createdAt).toLocaleString()}
              </div>
            </div>
            <div style={{ textAlign: "right" }}>
              <div style={{ fontSize: 18, fontWeight: 800 }}>
                {(p.probability * 100).toFixed(0)}%
              </div>
              <div style={{ fontSize: 12, opacity: 0.8 }}>
                Timeline: {p.horizonDays.min}-{p.horizonDays.max} days
              </div>
            </div>
          </div>

          <p style={{ marginTop: 8 }}>{p.rationale}</p>

          <div style={{ marginTop: 8 }}>
            <div style={{ fontWeight: 700 }}>Evidence</div>
            <ul>
              {p.evidence.map((e, i) => (
                <li key={`${p.id}_${i}`}>
                  <a href={e.url} target="_blank" rel="noreferrer">{e.signalId}</a>
                  {" "} - {e.why}
                  {typeof e.weight === "number" ? ` (weight ${e.weight})` : null}
                </li>
              ))}
            </ul>
          </div>
        </div>
      ))}
    </div>
  );
}
