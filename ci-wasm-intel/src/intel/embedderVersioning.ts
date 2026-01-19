import { EMBEDDER_VERSION } from "./embedder128";

export function currentEmbedderVersion(): string {
  return EMBEDDER_VERSION;
}

export function needsReembed(storedVersion: string): boolean {
  return storedVersion !== EMBEDDER_VERSION;
}
