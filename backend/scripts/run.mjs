// Runs a backend entry file for a local command: `node scripts/run.mjs src/cli.ts tick`.
// The entry is bundled with esbuild first, because plain Node (tsx included) cannot import `BN` by name from
// the CommonJS @anchor-lang/core that @pm-amm/sdk uses. The Vercel build bundles too. Reads the repo root .env.
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { basename } from "node:path";
import { build } from "esbuild";

const [entry, ...args] = process.argv.slice(2);
if (!entry) throw new Error("usage: node scripts/run.mjs <entry.ts> [args...]");
const outfile = `dist/run-${basename(entry, ".ts")}.mjs`;
await build({
  entryPoints: [entry],
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node24",
  outfile,
  logLevel: "warning",
  banner: {
    js: "import { createRequire } from 'node:module'; import { fileURLToPath as __f } from 'node:url'; const require = createRequire(import.meta.url); const __filename = __f(import.meta.url); const __dirname = __filename.replace(/\\/[^/]*$/, '');",
  },
});
const envFile = existsSync("../.env") ? ["--env-file=../.env"] : [];
const res = spawnSync(process.execPath, [...envFile, outfile, ...args], { stdio: "inherit" });
process.exit(res.status ?? 1);
