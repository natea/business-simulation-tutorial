import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import wasm from "vite-plugin-wasm";

// Optional: only needed if you turn on true WASM threading features later.
// Some thread pools require cross-origin isolation headers.
const enableCOIHeaders = false;

export default defineConfig({
  plugins: [react(), wasm()],
  server: enableCOIHeaders
    ? {
        headers: {
          "Cross-Origin-Opener-Policy": "same-origin",
          "Cross-Origin-Embedder-Policy": "require-corp",
        },
      }
    : undefined,
});
