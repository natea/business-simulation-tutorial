import { useEffect, useState } from "react";
import type { Signal, SignalLabel } from "../intel/types";
import { addSignal, listSignals, updateSignalLabels } from "../intel/signalRepo";

const ALL_LABELS: SignalLabel[] = [
  "Pricing","Product","Market","Claims","Technology","Partnership","Hiring","Regulatory","Risk"
];

function uid(prefix = "sig"): string {
  return `${prefix}_${Math.random().toString(16).slice(2)}_${Date.now()}`;
}

export function SignalsPage() {
  const [signals, setSignals] = useState<Signal[]>([]);
  const [competitorId, setCompetitorId] = useState("competitor_a");
  const [source, setSource] = useState<Signal["source"]>("press");
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");

  async function refresh() {
    setSignals(await listSignals());
  }

  useEffect(() => {
    refresh();
  }, []);

  async function onAdd() {
    await addSignal({
      id: uid(),
      competitorId,
      source,
      url,
      ts: Date.now(),
      title,
      text,
      labels: [],
    });
    setUrl("");
    setTitle("");
    setText("");
    await refresh();
  }

  async function toggleLabel(signal: Signal, label: SignalLabel) {
    const has = signal.labels.includes(label);
    const next = has ? signal.labels.filter(l => l !== label) : [...signal.labels, label];
    await updateSignalLabels(signal.id, next);
    await refresh();
  }

  return (
    <div style={{ padding: 16 }}>
      <h2>Signal Inbox</h2>
      <p>Add public signals, label them, then generate predictions.</p>

      <div style={{ display: "grid", gap: 8, maxWidth: 800 }}>
        <label>
          Competitor ID
          <input value={competitorId} onChange={e => setCompetitorId(e.target.value)} style={{ width: "100%" }} />
        </label>
        <label>
          Source
          <select value={source} onChange={e => setSource(e.target.value as any)} style={{ width: "100%" }}>
            <option value="press">press</option>
            <option value="pricing">pricing</option>
            <option value="jobs">jobs</option>
            <option value="patent">patent</option>
            <option value="github">github</option>
            <option value="partners">partners</option>
            <option value="earnings">earnings</option>
            <option value="other">other</option>
          </select>
        </label>
        <label>
          URL
          <input value={url} onChange={e => setUrl(e.target.value)} style={{ width: "100%" }} />
        </label>
        <label>
          Title
          <input value={title} onChange={e => setTitle(e.target.value)} style={{ width: "100%" }} />
        </label>
        <label>
          Text
          <textarea value={text} onChange={e => setText(e.target.value)} rows={5} style={{ width: "100%" }} />
        </label>

        <button onClick={onAdd}>Add Signal</button>
      </div>

      <hr />

      {signals.map(s => (
        <div key={s.id} style={{ border: "1px solid #333", padding: 12, borderRadius: 8, marginBottom: 12 }}>
          <div style={{ fontSize: 12, opacity: 0.8 }}>
            {new Date(s.ts).toLocaleString()} | {s.competitorId} | {s.source}
          </div>
          <div style={{ fontWeight: 700 }}>{s.title}</div>
          <div style={{ fontSize: 12 }}>
            <a href={s.url} target="_blank" rel="noreferrer">{s.url}</a>
          </div>
          <p style={{ whiteSpace: "pre-wrap" }}>{s.text}</p>

          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {ALL_LABELS.map(l => (
              <button
                key={l}
                onClick={() => toggleLabel(s, l)}
                style={{
                  padding: "4px 8px",
                  borderRadius: 999,
                  border: "1px solid #444",
                  opacity: s.labels.includes(l) ? 1 : 0.5,
                }}
              >
                {l}
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
