import { embed128 } from "./embedder128";
import { currentEmbedderVersion } from "./embedderVersioning";
import { getGraphDB, getVectorDB, persistGraphDB, persistVectorDB } from "./ruvector";
import type { Signal, SignalLabel } from "./types";

const SIGNAL_IDS_KEY = "ci_signal_ids_v1";

function loadIds(): string[] {
  try {
    return JSON.parse(localStorage.getItem(SIGNAL_IDS_KEY) || "[]");
  } catch {
    return [];
  }
}
function saveIds(ids: string[]) {
  localStorage.setItem(SIGNAL_IDS_KEY, JSON.stringify(ids));
}

export async function listSignals(): Promise<Signal[]> {
  const db = await getVectorDB();
  const ids = loadIds();

  const out: Signal[] = [];
  for (const id of ids) {
    const entry = await db.get(id);
    if (!entry) continue;
    const meta = entry.metadata as Signal;
    out.push(meta);
  }

  // newest first
  out.sort((a, b) => b.ts - a.ts);
  return out;
}

export async function addSignal(input: Omit<Signal, "embedderVersion">): Promise<void> {
  const db = await getVectorDB();
  const graph = await getGraphDB();

  const embedderVersion = currentEmbedderVersion();
  const signal: Signal = { ...input, embedderVersion };

  const v = embed128(`${signal.title}\n${signal.text}`);

  // Insert vector with metadata. VectorDB.insert(vector, id?, metadata?)
  db.insert(v, signal.id, signal);

  // Graph nodes + edges
  // GraphDB.createNode(labels, properties)
  const competitorNodeId = graph.createNode(["Competitor"], {
    competitorId: signal.competitorId,
  });
  const signalNodeId = graph.createNode(["Signal"], {
    signalId: signal.id,
    competitorId: signal.competitorId,
    ts: signal.ts,
    source: signal.source,
    url: signal.url,
  });

  // competitor -[EMITTED]-> signal
  graph.createEdge(competitorNodeId, signalNodeId, "EMITTED", { ts: signal.ts });

  // signal -[LABELED_AS]-> label nodes
  for (const label of signal.labels) {
    const labelNodeId = graph.createNode(["Label"], { label });
    graph.createEdge(signalNodeId, labelNodeId, "LABELED_AS", {});
  }

  const ids = loadIds();
  if (!ids.includes(signal.id)) {
    ids.unshift(signal.id);
    saveIds(ids.slice(0, 5000));
  }

  await persistVectorDB();
  await persistGraphDB();
}

export async function updateSignalLabels(signalId: string, labels: SignalLabel[]): Promise<void> {
  const db = await getVectorDB();
  const entry = await db.get(signalId);
  if (!entry) return;

  const signal = entry.metadata as Signal;
  const updated: Signal = { ...signal, labels };

  // Replace: delete then insert updated metadata
  db.delete(signalId);
  const v = embed128(`${updated.title}\n${updated.text}`);
  db.insert(v, updated.id, updated);

  await persistVectorDB();
}
