# Plan: Solana Perps and Prediction Markets hackathon

Written 2026-12-07. Status: **proposed** (D-064), waiting for a yes from AG and Wangsit. Tickets: GitHub issues #7 (W1) to #22 (S4), label `perps-hackathon`, in the order of the table in section 4.

## 1. The hackathon in short

| Item | Fact (checked 2026-12-07) |
|---|---|
| Page | https://hackathons.solana.com/hackathons/perps-and-prediction-markets |
| **Deadline** | **Tuesday 2026-12-08 16:00 ET = Wednesday 2026-12-09 04:00 WIB** (21:00 UTC). Edits allowed until then. |
| Main track | $50,000 from the Solana Foundation, places 1 to 6 ($9,900 down to $7,100). Judges score 1 to 10. |
| Main criterion | "could this be a real product that people will actually use?": a real user and problem, a working end-to-end demo, a reason it belongs on Solana, quality of execution. |
| Earlier work | Allowed, but judges score only what was built during the hackathon. The description must say what is new. |
| Submission | At least one link (repo, live demo or video). Pitch video max 3 min, technical video max 5 min. Devnet is accepted. Up to 3 sponsor tracks. |
| Our bounty | Best use of the pm-AMM by PREDICT: a $1,000 **investment** (not a grant) plus help to raise up to $25,000 on Backable. The pm-AMM must be a core part of the product, "not a side feature or a mock". No winner if nobody meets the bar. |
| Bounty rubric | Traction (biggest weight: real on-chain users, trades, volume, fees), Why the pm-AMM, Narrative, Depth of integration, Product today (end to end), Standalone potential. |

Past winners on this site (Stocklana, Sep 2026): the top 4 showed working end-to-end products, some on mainnet or a mainnet fork, and none showed user numbers. So the main track rewards a working, believable product. Traction matters most for the bounty.

## 2. Lessons from the Dev3pack AI judging report (2026-11-29)

| Score | Cause | Fix in this plan |
|---|---|---|
| Product 6/10, so the code was **never reviewed** | The product score gates the technical review | Lead with the product, users and proof. Add a technical video so the code is seen anyway. |
| Real-world impact 5.5 | "external user pilots have not yet started" | Real outside users trading on devnet, counted on-chain (S1, W5, A4) |
| Demo and pitch 5.5 | Thorough and honest, but reads as a prototype | Pitch opens with the user and the market, limits stay honest but short (S2, S3) |
| Clarity 6.9 | Fine | Keep the "lock your GPU bill" line, add the prediction market angle |

## 3. Product decision (D-064, proposed)

**The Clamp Index becomes the oracle and the pm-AMM becomes the market.** Clamp runs a ladder of binary pm-AMM markets on the GPU rental index: "Will the H100 average rental price for this period end above $X?", one market per strike. The worker creates the ladder for every new series and resolves it from the series settlement that is already computed on-chain. The existing claim market, pool, vault and locks stay as they are.

Why this is "core" and not a side feature:

- The ladder prices are the product's forecast: together they give the market's probability curve of the next GPU price average (shown on the index page).
- A renter hedges a bill by buying YES above their budget price; a GPU owner hedges by buying NO. This is the same two-way lock in binary form, with pm-AMM liquidity.
- The pm-AMM paper models outcomes that move like a random walk, with liquidity that decays as the end nears. A period average of a rental price is exactly that kind of outcome: its uncertainty shrinks every hour.
- The pm-AMM has no oracle ("Resolution is manual"). Clamp gives it one that anyone can check: every resolution points to a series settlement whose average is recomputable from on-chain observations.

Design rules:

| Rule | Value |
|---|---|
| Class | H100 (class 2). The RTX 4090 index barely moves (2 distinct prices in the last 700 updates), so its markets would be trivial. |
| Window | Same as the H100 daily series: the market closes at the series `close_ts` (no trading in the last hour, same as the Clamp pool) and is resolved after the series settles. |
| Strikes | 5 strikes around the series center, spaced by the recent daily volatility (the daily average moved 0.3% to 1.6% in Nov to Dec). Not spread over the full 20% band, where the outer strikes would be certain. Exact spacing set in W1. |
| Seed price | `Phi((projected average - strike) / sigma)`, clamped to 1% to 99%, from the index history. |
| Seed liquidity | From the worker's devnet mUSDC (pm-AMM faucet). Amount set in W1. |
| Resolution | YES when the settled series average is strictly above the strike, else NO. Sent by the worker key (the market authority) right after `settle_series`. |
| Collateral | pm-AMM devnet mUSDC (`3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ`). Clamp tUSDC stays for the Clamp series. The app offers both faucets. |
| Program | pm-AMM `GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y`, **devnet only**: the same ID holds real USDC on mainnet, so every client passes the devnet RPC and the mUSDC mint. |
| SDK | `@pm-amm/sdk` 0.2.0 (peer `@anchor-lang/core` ^1.0, we use 1.2.2: compatible) |

Honest limits to state: resolution is signed by our worker key, not by the Clamp program (trust-minimised, not trustless: anyone can check it against the chain). A trustless resolver through CPI is a stretch goal (W7).

## 4. Tickets

Owner per CLAUDE.md section 3: Wangsit = programs, SDK, backend, database. AG = web app. Priority P0 = needed for a valid submission, P1 = strong, P2 = stretch.

| Id | Owner | P | Ticket | Done when |
|---|---|---|---|---|
| W1 | Wangsit | P0 | Ladder spec: strikes, sigma, seed, liquidity; `product-spec.md` and `architecture.md` updated; D-064 approved | Numbers in the spec, team said yes |
| W2 | Wangsit | P0 | SDK: `pm-amm` module (strike ladder, seed price, implied forecast curve, market readers, resolution check), with tests | `pnpm test:sdk` passes, AG can import it |
| W3 | Wangsit | P0 | Worker: create and seed the ladder for each new H100 daily series; table `pm_markets` | A real ladder live on devnet, rows in Supabase |
| W4 | Wangsit | P0 | Worker: resolve the ladder after settlement, claim LP residuals; proof link per market | First ladder resolved on devnet before the deadline |
| W5 | Wangsit | P1 | Traction stats: unique wallets, trades, volume, fees on our markets, from chain data; team wallets excluded | `/stats` API answers with real numbers |
| W6 | Wangsit | P1 | Technical video (5 min) and the README technical sections | Video uploaded, README updated |
| W7 | Wangsit | P2 | Trustless resolver: Clamp program instruction that resolves through CPI with a PDA as authority | Only if W1 to W5 are done |
| A1 | AG | P0 | `/markets` page: ladder list, YES/NO buy and sell through `@pm-amm/sdk`, mUSDC faucet button | A real trade from a browser wallet |
| A2 | AG | P0 | Forecast panel on the index page: the market's probability curve next to the live index | Visible on the live site |
| A3 | AG | P0 | Positions: pm-AMM positions, resolved result, claim winnings | A real claim from a browser wallet |
| A4 | AG | P1 | Traction panel on the landing page from W5 | Live numbers on the landing page |
| A5 | AG | P1 | Pen.dev design for A1 to A4 first (memory rule: FE follows pen.dev) | Frames in `clamp.pen` |
| S1 | Both | P0 | Recruit real users: campus, Solana communities, GPU renter groups. Target 30 outside wallets. Never count team wallets, never farm. | Numbers from W5 |
| S2 | Both | P0 | Rewrite README top and submission description: user, problem, proof, why Solana, why pm-AMM, "Built during this hackathon" with dates | Reviewed by both |
| S3 | Both | P0 | Pitch video (max 3 min) | Uploaded |
| S4 | Both | P0 | Submit: main track and the pm-AMM bounty, links, team invite; check the form fields early | Submitted before 2026-12-09 00:00 WIB |

## 5. Timeline (WIB)

| When | What |
|---|---|
| Mon 7 Dec, evening | D-064 yes. W1, W2. A5 then A1 against the SDK. S1 starts (post, DMs). |
| Tue 8 Dec, 00:16 | A new H100 daily series starts: the first ladder (W3) should be live for it, so it resolves Wed 9 Dec 00:16, before the deadline. |
| Tue 8 Dec, day | W3, W4, A1 to A3 done. W5, A4. Users trade. |
| Tue 8 Dec, 18:00 | **Feature freeze.** Only fixes after this. |
| Tue 8 Dec, evening | S2, S3, W6. Draft submission saved early. |
| Wed 9 Dec, 00:16 | First ladder resolves (W4). Screenshot the proof. |
| Wed 9 Dec, 01:00 | **Submit** (3 hours of buffer before 04:00). |

If the first ladder cannot be live by Tue 00:16, use a shorter test window resolved from `getTwap` over the observations, so one full cycle (create, trade, resolve, claim) still happens before the deadline.

## 6. Cut lines (in this order)

1. W7 (trustless resolver)
2. A4 (traction panel on the web; the numbers still go in the README)
3. Sell in A1 (keep buy and claim)
4. W6 technical video (keep the README sections)

Never cut: a real ladder traded and resolved on devnet, the "Built during this hackathon" section, honest numbers.

## 7. Risks

| Risk | Severity | Handling |
|---|---|---|
| Too few outside users for the bounty's traction weight | High | S1 starts tonight, not after the build |
| "Built before" work is not scored | High | S2 separates new work clearly, with commit dates |
| pm-AMM SDK surprises (stale reserves in quotes, `swap` needs both YES and NO token accounts, raw units in `send.swap`) | Medium | Use the repo's quote helpers, create both accounts first, unit tests in W2 |
| Mainnet program ID is the same as devnet | Medium | Devnet RPC and mUSDC mint hard set in the SDK module |
| Resolution signed by our key | Medium | Public proof per market; stated in Limits; W7 as stretch |
| Same project submitted to a second hackathon | Low | Allowed when new work is disclosed; S2 states it |
