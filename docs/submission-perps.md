# Submission text: Solana Perps and Prediction Markets hackathon

Draft for the form (S2, issue #20). The form needs a login, so its exact fields were not seen. Known from the site: GitHub repo, live demo, pitch video (max 3 min), technical video (max 5 min), team members by username, up to 3 sponsor tracks; at least one link; edits allowed until the deadline; one submission per team. The pm-AMM bounty also asks for "a short demo". Main track plus the pm-AMM bounty. Fill the video links after S3. Check every number against `/stats` just before submitting.

## Form, field by field

The form has 5 steps (seen 8 December). Limits: Short Description 280 characters, Full Description 5,000 (Markdown). At least one link and a contact are required.

| Step | Field | What to put |
|---|---|---|
| 1 | Project Name | Clamp |
| 1 | Short Description | The one-liner above (170 characters) |
| 1 | Full Description | The section "Description" above plus the "Links" paragraph (6171 characters with it; a YouTube link of about 28 characters still fits) |
| 2 | GitHub Repository | https://github.com/wngstnr-code/clamp |
| 2 | Demo URL | https://clampgpu.vercel.app (the live app; the demo video link goes in the Full Description and the README) |
| 2 | Pitch Video URL | to fill after S3 |
| 2 | Technical Video URL | to fill after W6 |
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

**The user and the problem.** AI teams, researchers and students rent GPUs by the hour on Vast.ai, RunPod, Akash and Nosana. The price of the same card moves with demand: the H100 rental price rose 22% in the month to 7 September 2026 (Akash report), and about 15% in 11 days in our own index. A small team cannot plan a month of compute and a GPU owner cannot plan next month's income.

**What 12 GPU users told us.** From 1 to 8 December we interviewed 9 renters (students to a lab head, a startup, a software house, freelancers) and 3 owners (a Vast.ai host, a Nosana node operator, a render farm). 10 of 12 had been hurt by a price move; 9 would lock, 2 lean yes, 1 says no (their GPU bill is too small to matter). The need comes from fixed budgets: research grants, fixed price client contracts, quarterly IT budgets. "A certain price matters more than the cheapest price," said a master's student in an NLP lab. They also told us what is missing: an invoice for grant reports, less paid up front, and longer locks. These are interviews, not pilots.

**Why now.** CME Group launched compute futures on 5 October 2026, so the market agrees this risk is real. But one contract is 730 GPU-hours and needs a broker account. A student or a small AI team renting a few hundred hours has nothing they can use. Clamp is the same protection, sized for them and open to anyone with a wallet.

**What Clamp does.**
1. The **Clamp Index**: the hourly price per GPU class from four providers, posted on-chain every 15 minutes by three reporters with a quorum of two, each report linked to its raw provider files. Live since 18 November.
2. **Price markets on the pm-AMM** (new in this hackathon): with each H100 daily series the worker opens five Yes or No markets, "will today's H100 average end above $X?". Their prices form a forecast curve of the day's average, shown next to the live index. After the Clamp program settles the day on-chain, each market resolves from that average.
3. **Bill Lock and Revenue Lock**: a renter sizes a lock from a real Vast.ai or RunPod bill and buys UP claims; an owner buys DOWN claims. One USDC always backs one UP plus one DOWN, so there is no margin, no debt and no liquidation.

**What makes it different.** Prediction markets usually lack a trusted source for real world prices, and price locks usually need a broker. Clamp builds a checkable index first, then lets both a market and a lock settle on it, with the payout computed on-chain.

**How it makes money.** Every claim pool trade pays a 1% fee: 80% to the vault that provides liquidity, 20% to the protocol treasury. The price markets earn the pm-AMM fee for whoever seeds their liquidity.

**Why Solana.** Reports every 15 minutes from three reporters cost a fraction of a cent each; the program keeps running sums of the index, so any period's time-weighted average is computed on-chain by one permissionless instruction; locks, pools, vault and pm-AMM markets are SPL token flows from one wallet.

**Why the pm-AMM.** Its Yes prices are probabilities, so five strikes give a full forecast curve, not one bet. Its liquidity shrinks as the day ends, which fits a market on one day's average. And it has no oracle: Clamp supplies a checkable one, the settled on-chain average.

**Proof.** Index: 3,790 on-chain updates since 18 November. 37 series settled on-chain (16 H100 daily). A new ladder of five pm-AMM markets opens with every H100 daily series. Outside traders are counted live from chain data at https://clamp-backend.vercel.app/stats, team wallets left out. A load test with 13 team test wallets trading at once passed 12 of 13 buys and 12 of 13 sells in about 3 s each (the two refusals were the pm-AMM slippage guard); those wallets are reported apart and never counted as users.

**Built during this hackathon (from 7 December 2026).** The pm-AMM price market ladder (creation, seeding, resolution from the Clamp settlement, liquidity reclaim), the SDK `pm-amm` module with tests, the `/markets` page, the forecast panel, price market positions and claims, `/stats` traction from chain data, and hardening found by live tests on devnet (compute limits, accrue every tick, a dedicated Helius RPC). The index, the claim market, the locks and the vault were built earlier (Dev3pack hackathon, 27 to 29 November, and before); the README separates them with dates.

**Limits, stated plainly.** Devnet and test tokens only. Our team runs the three reporters. The pm-AMM accepts a resolve only from the market authority, so our worker key signs it; the average it uses is computed by the Clamp program and anyone can recompute it. Not audited.

**Links.** Live app: https://clampgpu.vercel.app (price markets at /markets). Traction: https://clamp-backend.vercel.app/stats. Program (devnet): wXKbfiz8yqTgGksXC5ZpN77CzXgW77ttcqHxnpqMrhC, verified build. pm-AMM program used: GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y. Demo video: (to fill). Built on Helius RPC.
ily series. Outside traders are counted live from chain data at https://clamp-backend.vercel.app/stats, team wallets left out. A load test with 13 team test wallets trading at once passed 12 of 13 buys and 12 of 13 sells in about 3 s each (the two refusals were the pm-AMM slippage guard); those wallets are reported apart and never counted as users.

**Built during this hackathon (from 7 December 2026).** The pm-AMM price market ladder (creation, seeding, resolution from the Clamp settlement, liquidity reclaim), the SDK `pm-amm` module with tests, the `/markets` page, the forecast panel, price market positions and claims, `/stats` traction from chain data, and hardening found by live tests on devnet (compute limits, accrue every tick, a dedicated Helius RPC). The index, the claim market, the locks and the vault were built earlier (Dev3pack hackathon, 27 to 29 November, and before); the README separates them with dates.

**Limits, stated plainly.** Devnet and test tokens only. Our team runs the three reporters. The pm-AMM accepts a resolve only from the market authority, so our worker key signs it; the average it uses is computed by the Clamp program and anyone can recompute it. Not audited.

## Links

| Field | Value |
|---|---|
| Repository | https://github.com/wngstnr-code/clamp |
| Live app | https://clampgpu.vercel.app |
| Price markets | https://clampgpu.vercel.app/markets |
| Live traction | https://clamp-backend.vercel.app/stats |
| Program (devnet) | `wXKbfiz8yqTgGksXC5ZpN77CzXgW77ttcqHxnpqMrhC` |
| pm-AMM program used (devnet) | `GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y` |
| Demo video (form has a field for it) | to fill: full pm-AMM cycle, buy, resolve, claim, after 9 December 00:16 WIB |
| Pitch video (max 3 min) | to fill after S3 |
| Technical video (max 5 min) | to fill after W6, optional |
| Tracks | Main track; Best use of the pm-AMM by PREDICT |
| Team | AG (frontend), Wangsit (programs and backend); AG is invited by username in the form, so AG needs an account on hackathons.solana.com |
