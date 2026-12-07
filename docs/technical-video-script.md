# Technical video script (W6, max 5 minutes)

For the perps hackathon submission. Recorded by the team on screen: the repo, the explorer, the live site. Show only real devnet state; if a step has no live data yet (no ladder trades), say so on camera instead of faking it. Timings are targets.

| Time | Show | Say (short) |
|---|---|---|
| 0:00 to 0:20 | README top, live site | Clamp is a two-way price lock on a GPU rental price index, on Solana devnet. This video shows how it is built. |
| 0:20 to 1:00 | `README.md` system diagram, then `/prices/h100` with an update row and its explorer link | The index: three reporters on three platforms, quorum of two, each report stores the hash of its raw provider files. The program keeps running sums, so the average of any period is computed on-chain. Run `pnpm --filter @clamp/backend verify <signature>` on one report. |
| 1:00 to 1:45 | `programs/clamp/src`, a settled series on `/market?view=settled`, the in-browser recompute | Series: 1 USDC mints one UP and one DOWN, always worth 1 USDC together. Settlement is `clamp((avg - lower) / (upper - lower), 0, 1)`, sent by anyone, and the proof page recomputes it in the browser from Solana. |
| 1:45 to 2:45 | `docs/product-spec.md` section 16, `packages/sdk/src/pm-amm.ts`, `backend/src/ladder.ts` | Price markets on the pm-AMM: five strikes around the H100 series center, half a sigma apart, sigma from 15 settled days. Seed price `Phi`, 200 mUSDC each, created by the 15 minute tick, found on-chain by name and authority, no database. |
| 2:45 to 3:30 | `/markets`: pick a row, buy Yes, explorer link of the swap | One swap through the pm-AMM SDK, 2% fee shown, minimum out 3% under the estimate. The forecast on the index page is built from the five Yes prices. |
| 3:30 to 4:15 | `crank_runs` rows `ladder:resolve`, the resolve transaction, a claim on `/positions` | After settlement the tick resolves each market from the settled average (Yes only above the strike), pulls its own liquidity back and the winners claim. |
| 4:15 to 4:45 | `curl https://clamp-backend.vercel.app/stats` | Traction from chain data only, team wallets left out. |
| 4:45 to 5:00 | README "Limits" | Honest limits: devnet, our own reporters, resolve signed by the worker key (next: a resolver through CPI), not audited. |

Checks before recording: `/health` ok, a ladder exists for the day, at least one real trade, the numbers in the README test row match `pnpm test:sdk`, `pnpm --filter @clamp/backend test` and `cargo test`.
