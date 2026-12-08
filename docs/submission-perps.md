# Submission text: Solana Perps and Prediction Markets hackathon

Draft for the form (S2, issue #20). The form needs a login, so its exact fields were not seen. Known from the site: GitHub repo, live demo, pitch video (max 3 min), technical video (max 5 min), team members by username, up to 3 sponsor tracks; at least one link; edits allowed until the deadline; one submission per team. The pm-AMM bounty also asks for "a short demo". Main track plus the pm-AMM bounty. Fill the video links after S3. Check every number against `/stats` just before submitting.

## Form, field by field

The form has 5 steps (seen 8 December). Limits: Short Description 280 characters, Full Description 5,000 (Markdown). At least one link and a contact are required.

| Step | Field | What to put |
|---|---|---|
| 1 | Project Name | Clamp |
| 1 | Short Description | The one-liner above (170 characters) |
| 1 | Full Description | The section "Description" above plus the "Links" paragraph (under the form's 5,000 character limit; the videos have their own fields) |
| 2 | GitHub Repository | https://github.com/wngstnr-code/clamp |
| 2 | Demo URL | https://clampgpu.vercel.app (the live app; there is no demo video field: the demo is inside the pitch video, and the full pm-AMM cycle is in the technical video) |
| 2 | Pitch Video URL | https://youtu.be/Y5QJeGcI8tw |
| 2 | Technical Video URL | https://youtu.be/xfcTEaabF3Q |
| 3 | How can judges reach you? | Wangsit fills it in the form (private, not in the repo) |
| 3 | Invite Team Member by Username | AG's username on hackathons.solana.com (AG must register in this hackathon first) |
| 4 | Bounty tracks | Best use of the pm-AMM by PREDICT. The OrbitFlare and Helius tracks are free RPC with "nothing to judge"; Helius asks to be mentioned, done in the Links paragraph |
| 5 | Review and Submit | Save Draft first; edits are allowed until the deadline |

## Project name

Clamp

## One-liner

Know what your GPU hours will cost: a public GPU rental price index on Solana, with pm-AMM price markets that forecast it and a two-way price lock for renters and owners.

## Short description (about 50 words)

GPU rent moves every hour, a compute budget does not. Clamp publishes an on-chain GPU rental price index from four providers, runs daily Yes or No pm-AMM markets on the H100 average that turn into a live forecast, and lets renters and GPU owners lock their price, fully collateralized, settled on-chain.

## Description

Paste as is into the Full Description field (Markdown, rendered by the form). Its headings are level 2 inside the form.

````markdown
> **Know what your GPU hours will cost.** A public GPU rental price index on Solana, pm-AMM price markets that forecast it, and a fully collateralized price lock for renters and owners.

## The problem
AI teams, researchers and students rent GPUs by the hour on **Vast.ai, RunPod, Akash and Nosana**. The price of the same card moves with demand: the H100 rose **22%** in the month to 7 September 2026 (Akash report), and about **15% in 11 days** in our own index. A small team cannot plan a month of compute, and a GPU owner cannot plan next month's income.

## What 12 GPU users told us
We interviewed **9 renters** (students to a lab head, a startup, a software house, freelancers) and **3 owners** (a Vast.ai host, a Nosana node operator, a render farm), 1 to 8 December.
- **10 of 12** had been hurt by a price move. **9 would lock, 2 lean yes, 1 says no** (bill too small to matter).
- The need comes from **fixed budgets**: research grants, fixed price client contracts, quarterly IT budgets.
- *"A certain price matters more than the cheapest price."* (master's student, NLP lab)
- Missing today: an invoice for grant reports, less paid up front, longer locks. These are interviews, not pilots.

## Why now
CME Group launched compute futures on **5 October 2026**: the risk is real. But one contract is **730 GPU-hours** and needs a broker. A student renting a few hundred hours has nothing. Clamp is the same protection, sized for them and open to anyone with a wallet.

## What Clamp does
1. **Clamp Index**: the hourly price per GPU class from four providers, posted on-chain every 15 minutes by three reporters (quorum two), each report linked to its raw provider files. Live since 18 November.
2. **Price markets on the pm-AMM** *(new in this hackathon)*: each H100 daily series gets five Yes or No markets, "will today's H100 average end above $X?". Their prices form a live forecast of the day's average. After Clamp settles the day on-chain, each market resolves from that average.
3. **Bill Lock and Revenue Lock**: a renter sizes a lock from a real Vast.ai or RunPod bill and buys UP claims; an owner buys DOWN. One USDC always backs one UP plus one DOWN: **no margin, no debt, no liquidation**.

**What makes it different:** prediction markets lack a trusted source for real world prices, and price locks need a broker. Clamp builds a checkable index first, then lets both a market and a lock settle on it, on-chain.

**How it makes money:** a 1% fee on every claim pool trade, 80% to the vault that provides liquidity and 20% to the treasury. Price markets earn the pm-AMM fee for whoever seeds them.

## Why Solana
- Reports every 15 minutes from three reporters cost a fraction of a cent each.
- Running sums of the index make any period's average **one permissionless instruction**.
- Locks, pools, vault and pm-AMM markets are SPL token flows from one wallet.

## Why the pm-AMM
- Yes prices are probabilities: five strikes give a **full forecast curve**, not one bet.
- Its liquidity shrinks as the day ends, which fits a market on one day's average.
- It has no oracle: **Clamp supplies a checkable one**, the settled on-chain average.

## Proof (devnet)
| What | Number |
|---|---|
| Index updates on-chain | **3,894** since 18 November |
| Series settled on-chain | **39** (17 H100 daily) |
| pm-AMM ladder | 5 new markets with every H100 daily series; the first real day (8 December) resolved from the settled average $2.6681 (4 Yes, 1 No), the ladder had forecast $2.6637 |
| Load test, 13 team wallets at once | 12 of 13 buys and sells passed, about 3 s each |
| Outside traders | none at submission (invites went out 8 December); live count from chain data at [/stats](https://clamp-backend.vercel.app/stats), team and test wallets left out |

## Built during this hackathon (from 7 December)
The pm-AMM ladder (create, seed, resolve from the Clamp settlement, reclaim liquidity), the SDK `pm-amm` module with tests, `/markets`, the forecast panel and its log against the settled result, price market positions and claims, `/stats`, a backup mUSDC drip for when the faucet is capped, and hardening from live devnet tests (compute limits, accrue every tick, Helius RPC). The index, claim market, locks and vault came earlier (Dev3pack, 27 to 29 November, and before); the README separates them with dates.

## Limits
Devnet and test tokens only. Our team runs the three reporters. The pm-AMM accepts a resolve only from the market authority, so our worker key signs it; the average it uses comes from the Clamp program and anyone can recompute it. Not audited.

## Links
- **Live app:** [clampgpu.vercel.app](https://clampgpu.vercel.app) (price markets at `/markets`)
- **Live trade counter, outside wallets only:** [clamp-backend.vercel.app/stats](https://clamp-backend.vercel.app/stats)
- **Program (devnet, verified build):** `wXKbfiz8yqTgGksXC5ZpN77CzXgW77ttcqHxnpqMrhC`
- **pm-AMM program used:** `GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y`
- Built on **Helius RPC**
````

## Links

| Field | Value |
|---|---|
| Repository | https://github.com/wngstnr-code/clamp |
| Live app | https://clampgpu.vercel.app |
| Price markets | https://clampgpu.vercel.app/markets |
| Live traction | https://clamp-backend.vercel.app/stats |
| Program (devnet) | `wXKbfiz8yqTgGksXC5ZpN77CzXgW77ttcqHxnpqMrhC` |
| pm-AMM program used (devnet) | `GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y` |
| Pitch video (max 3 min) | https://youtu.be/Y5QJeGcI8tw |
| Technical video (max 5 min) | https://youtu.be/xfcTEaabF3Q |
| Tracks | Main track; Best use of the pm-AMM by PREDICT |
| Team | AG (frontend), Wangsit (programs and backend); AG is invited by username in the form, so AG needs an account on hackathons.solana.com |
