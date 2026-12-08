import { defineConfig } from "vitest/config";

// @pm-amm/sdk is ESM that imports named exports (BN) from the CommonJS @anchor-lang/core.
// Node refuses that; inlining the package lets Vite resolve the interop.
export default defineConfig({ test: { server: { deps: { inline: ["@pm-amm/sdk"] } } } });
