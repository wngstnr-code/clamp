import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // @pm-amm/sdk (ESM) imports named exports such as BN from @anchor-lang/core, which is CommonJS. Plain Node
    // cannot always see those names; letting Vite transform the package handles the interop.
    server: { deps: { inline: ["@pm-amm/sdk"] } },
  },
});
