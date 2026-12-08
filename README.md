<div align="center">

<img src="web/public/logo.svg" alt="Clamp" width="96">

# Clamp

### Know what your GPU hours will cost. Trade where the price is heading. On Solana.

A public GPU rental price index on Solana, with Yes or No price markets on the pm-AMM that forecast it, and a two-way price lock for GPU renters and owners. Every payout is computed on-chain from the index.

![Solana devnet](https://img.shields.io/badge/Solana-devnet-9945FF)
![Anchor](https://img.shields.io/badge/Anchor-1.2.2-4361ff)
![Verified build](https://img.shields.io/badge/program-verified_build-1f9d63)
![Supabase](https://img.shields.io/badge/data-Supabase-3ECF8E)
[![License: MIT](https://img.shields.io/badge/license-MIT-lightgrey)](LICENSE)

**[Launch app](https://clampgpu.vercel.app)** | **[Price markets](https://clampgpu.vercel.app/markets)** | **[Live trade counter](https://clamp-backend.vercel.app/stats)** | **[Pitch video](https://youtu.be/Y5QJeGcI8tw)** | **[Technical video](https://youtu.be/xfcTEaabF3Q)** | **[Demo video](https://youtu.be/PhKu4WqLRS8)** | **[Backend health](https://clamp-backend.vercel.app/health)** | **[Program on Explorer](https://explorer.solana.com/address/wXKbfiz8yqTgGksXC5ZpN77CzXgW77ttcqHxnpqMrhC?cluster=devnet)** | **[Docs](docs/product-spec.md)**

<img src="docs/assets/clamp-banner.png" alt="Ride the GPU price waves. Or lock them." width="100%">

</div>

---

## For judges

| Criterion | Where to see it |
|---|---|
| The idea | A public, checkable GPU rental price index on Solana, used as the oracle for pm-AMM prediction markets and for a fully collateralized price lock. Sections [The problem](#the-problem-and-why-now) and [The idea](#the-idea) |
| A real user and problem | GPU renters on a fixed budget and GPU owners with unsteady income: [The problem](#the-problem-and-why-now), and [12 interviews](#what-12-gpu-users-told-us) with renters and owners |
| Working end to end | [Live app](https://clampgpu.vercel.app), [price markets](https://clampgpu.vercel.app/markets), [on-chain proof](#proof-checkable-on-chain), [Try it](#try-it) |
| Users | Outside wallets, trades and volume counted live from chain data: [`/stats`](https://clamp-backend.vercel.app/stats) |
| Why Solana | [Why Solana](#why-solana) |
| Why the pm-AMM | [Why the pm-AMM](#why-the-pm-amm) |
| Quality | Verified build of the deployed program ([how to check](#verify-the-deployed-program)), 111 Rust, 137 SDK and 70 backend tests, every limit stated in [Limits](#limits) |
| New in this hackathon | [Built during the Solana Perps and Prediction Markets hackathon](#built-during-the-solana-perps-and-prediction-markets-hackathon) |

## The problem and why now

**GPU rent moves every hour. A compute budget does not.**

AI teams, researchers and students rent GPUs by the hour on marketplaces like Vast.ai, RunPod, Akash and Nosana. The price of the same card moves with demand: the H100 rental price rose 22% in the month to 7 September 2026, and a long-term rental index went from $1.70 to $2.35 per hour in five months ([Akash report](https://akash.network/the-bid/h100-rental-price-2026-cost-per-hour/)). In our own index the H100 swung by about 15% between 18 and 29 November 2026. A small team cannot plan a month of compute, and a GPU owner cannot plan next month's income.

**The market already agrees this risk is real.** CME Group launched compute futures on 5 October 2026 ([press release](https://www.cmegroup.com/media-room/press-releases/2026/8/11/cme_group_and_silicondatatolaunchcomputefuturesonoctober5tounloc.html)). They are sized for large buyers: one contract is 730 GPU-hours and it needs a broker account. A student or a five person AI team renting a few hundred hours on Vast.ai has nothing they can use.

## What 12 GPU users told us

Between 1 and 8 December 2026 we interviewed 12 people who rent or rent out GPUs: 9 renters (students from undergraduate to PhD, a lab head, a startup, a software house, two freelancers) and 3 owners (a Vast.ai host, a Nosana node operator, a small render farm). Full table in [docs/research.md](docs/research.md), roles only, quoted with permission, translated from Indonesian.

- **10 of 12 had been hurt by a price move. 9 would lock, 2 lean yes, 1 says no** (a freelancer whose GPU bill is under 5% of their fee: "If it gets expensive, I just move to Vast.").
- **Fixed budgets drive the need**: research grants, fixed price client contracts, quarterly IT budgets. "A certain price matters more than the cheapest price." (master's student, NLP lab)
- **Prices spike exactly when demand peaks**: conference and competition deadlines, new model releases. "Three days before the deadline the 4090 price went up, right when we needed it most." (student, ML competitions)
- **Owners face falling rates with fixed costs**: power bills and GPU loans. "If next month's income were certain, I'd be calmer deciding whether to upgrade." (Vast.ai host)

What they asked for, and what we do with it:

| They asked | Status |
|---|---|
| "Who is on the other side, and can they pay?" | Already true: every claim is backed 1:1 by USDC in the series account |
| An invoice for grant and company reports | Not built: on the roadmap |
| Less paid up front (10% to 15%, not one fifth) | Not built: narrower bands or partial locks, on the roadmap |
| Locks of three months | Not built: only daily and weekly series today |
| Cover for the rupiah exchange rate | Out of scope: Clamp settles in USD |

These are interviews, not pilots: nobody has locked a real bill yet.

## The idea

Clamp is the same protection, sized for a small team and open to anyone with a wallet.

1. **An index anyone can check.** The Clamp Index is the hourly rental price per GPU class from four providers, posted on Solana every 15 minutes by three reporters (quorum two). Every report links to the raw provider files it came from.
2. **Markets that forecast it.** Every day five Yes or No markets on the pm-AMM ask where the H100 average will end. Their prices form a live forecast of the day's GPU price, and the settled on-chain average resolves them.
3. **A lock that pays the difference.** A renter sizes a lock from a real Vast.ai or RunPod bill; if the average rises, the lock pays back the extra rent. A GPU owner takes the other side to protect income. One USDC always backs both sides, so there is no margin, no debt and no liquidation.

**What makes it different.** Prediction markets usually lack a trusted source for real world prices, and price locks usually need a broker. Clamp builds the index first, then lets both a market and a lock settle on it, with the payout computed on-chain where anyone can recompute it.

**How it makes money.** Every claim pool trade pays a 1% fee: 80% goes to the vault that provides the liquidity, 20% to the protocol treasury ([spec](docs/product-spec.md)). The price markets earn the pm-AMM fee for whoever seeds their liquidity, today the Clamp worker.

## What you can do today

- **Trade the day's H100 price** (`/markets`): five Yes or No markets per day on the pm-AMM, "will today's H100 average end above $2.64?". Their prices become a live forecast of the day's average, shown next to the index.
- **Lock your bill** (renters): show Clamp your Vast.ai or RunPod bill, it sizes a lock from your GPU hours, and you buy UP claims. If the average price rises, the claims pay back the extra rent.
- **Lock your revenue** (GPU owners): show your hours and earnings, and you buy DOWN claims. If the average price falls, the claims make up the lost income.
- **Fund the vault**: deposit test USDC; the vault keeps both sides of the claim pools liquid and earns the trade fees.
- **Check every payout**: your browser recomputes any settlement from the index history on Solana and compares it with the chain.

Everything runs on **Solana devnet with test tokens**: tUSDC for the locks (faucet in the app) and mUSDC for the price markets (pm-AMM faucet in the app).

## Proof, checkable on-chain

| What | Number (9 December 2026, 00:40 WIB) | Check it |
|---|---|---|
| Clamp Index live | since 18 November, 3,894 on-chain updates from 3 reporters (quorum 2) | [Index page](https://clampgpu.vercel.app/prices), `pnpm --filter @clamp/backend verify <signature>` |
| Series settled on-chain | 39, of which 17 H100 daily | [Proof pages](https://clampgpu.vercel.app/market) |
| Price markets | a new ladder of 5 pm-AMM markets with each H100 daily series, seeded by the worker; the first real day resolved at $2.6681 against a forecast of $2.6637 | [`/markets`](https://clampgpu.vercel.app/markets) |
| Outside traders | counted live from chain data, team wallets left out | [`/stats`](https://clamp-backend.vercel.app/stats): `wallets`, `trades`, `volumeMusdc` |
| Load test | 13 team test wallets trading at once: 12 of 13 buys and 12 of 13 sells passed, about 3 s each; the 2 refusals were the pm-AMM slippage guard | reported apart in `/stats` as `testWallets`, never counted as users |

## Why Solana

- **An index that updates every 15 minutes** costs a fraction of a cent per report, so three reporters can each post four provider prices around the clock.
- **Settlement from on-chain running sums**: the program keeps time-weighted sums of the index, so the period average is computed on-chain in one instruction that anyone can call.
- **One wallet, one stack**: the lock, the claim pools, the vault and the pm-AMM markets are all SPL token flows a user signs from the same wallet.

## Why the pm-AMM

- **Prices that mean something**: a pm-AMM Yes price is a probability, so five strikes around the day's center give a full forecast curve of the H100 average, not just one bet.
- **Liquidity that fits a market that ends**: the dynamic pm-AMM shrinks its liquidity as the day runs out, which keeps the liquidity provider's expected loss even over the day. A constant product pool would lose most of it in the last hours, when the outcome is nearly known.
- **Clamp supplies what the pm-AMM lacks**: the pm-AMM is binary and has no oracle. Clamp gives it a checkable one, the settled on-chain average of the Clamp Index, so every market resolves from public data.

## How the price lock works

One USDC mints one **UP** claim and one **DOWN** claim on the average GPU rental price of a period. At the end of the period:

```
UP value   = clamp((average index - lower bound) / (upper bound - lower bound), 0, 1)
DOWN value = 1 - UP value
```

So a pair is always worth exactly 1 USDC, and can be merged back into 1 USDC at any time.

| Feature | What it means for you |
|---|---|
| **Fully collateralized** | Every claim is backed 1:1 by USDC in the series account. No margin, no debt, no liquidation. The most you can lose is what you paid. |
| **Sized from your real bill** | Bill Lock reads your billing history (read-only key through a stateless proxy, or a bill file read in your browser), finds your GPU hours and your rate, and proposes the number of claims. |
| **Four honest warnings** | Before you sign: it works both ways, it only protects inside the band, the most you can lose, and how far your own rate is from the index. |
| **A public index** | The Clamp Index is the hourly price per GPU class from four providers, reported on-chain every 15 minutes by three reporters with a quorum of two. Every report links to its raw provider files. |
| **Settlement anyone can check** | The average is computed on-chain from the index history. Anyone can trigger settlement, and the proof page recomputes it in the browser. |
| **Auto-roll** | A lock can renew itself into the next series of the same class and period, with a price cap so nobody can make the owner overpay. |
| **Admin cannot touch funds** | The admin sets reporters and parameters for future series only. No instruction lets anyone move user collateral or change a live series. |

## How it works

### System overview

```mermaid
flowchart TB
    subgraph Providers["GPU marketplaces"]
        VAST["Vast.ai"]
        RUNPOD["RunPod"]
        AKASH["Akash"]
        NOSANA["Nosana"]
    end

    subgraph Reporters["Three reporters, quorum of two"]
        R1["Worker on Vercel<br/>also the crank"]
        R2["GitHub Actions"]
        R3["Netlify"]
    end

    subgraph Chain["Solana devnet: program clamp"]
        IDX["Index per GPU class<br/>median, running sums"]
        SER["Series<br/>daily and weekly, UP and DOWN mints"]
        POOL["Pool per series"]
        VAULT["Vault<br/>liquidity and fees"]
        LOCK["Locks<br/>Bill Lock and Revenue Lock"]
    end

    subgraph Off["Off-chain, holds no funds"]
        SB[("Supabase<br/>Postgres, pg_cron, raw file bucket")]
        PROXY["Bill and earnings proxy<br/>stateless, read-only keys"]
    end

    WEB["Web app<br/>Next.js and @clamp/sdk"]

    Providers --> Reporters
    Reporters -->|report with raw file hash| IDX
    Reporters --> SB
    SB -->|pg_cron every 15 min| R1
    R1 -->|create, seed, settle, roll| SER
    IDX --> SER
    SER --- POOL
    VAULT --- POOL
    LOCK --> POOL
    WEB --> PROXY --> Providers
    WEB -->|one transaction| LOCK
    WEB -->|recompute settlement| IDX
```

### Opening a Bill Lock

```mermaid
sequenceDiagram
    actor U as Renter
    participant W as Web app
    participant P as Bill proxy
    participant C as Program clamp

    U->>W: bill file, or a read-only Vast.ai or RunPod key
    W->>P: read the bill (key in memory only, never stored)
    P-->>W: GPU hours, cost, rate per hour
    W->>W: size the lock: hours x band width, show the four warnings
    U->>C: open_lock (one signature)
    C->>C: buy UP claims from the series pool, keep them in the lock escrow
    C-->>U: lock account with claims, hours, rate and auto-roll
    Note over C: after expiry the crank settles the series<br/>and rolls the lock if auto-roll is on
```

A Revenue Lock works the same way with DOWN claims.

### Who controls what

```mermaid
flowchart LR
    ADMIN["Config admin<br/>deployer keypair, devnet"] -->|reporters, quorum, bands, fees<br/>for future series only| CFG["Config and classes"]
    REP["Reporters"] -->|price reports only| IDX["Index"]
    ANY["Anyone"] -->|settle, sweep, roll| SER["Series"]
    USER["User"] -->|owns claims, locks,<br/>vault shares| SER
    ADMIN -. cannot move collateral<br/>or change a live series .-> SER
```

### Price markets on the pm-AMM

Each H100 daily series also gets five Yes or No markets on the external pm-AMM program (a dynamic prediction market AMM): "Will the H100 average of this day end above $X?". Their prices turn into a forecast of the day's average, shown next to the live index. Rules in [product-spec.md section 16](docs/product-spec.md), code in [`packages/sdk/src/pm-amm.ts`](packages/sdk/src/pm-amm.ts) and [`backend/src/ladder.ts`](backend/src/ladder.ts).

**Why daily markets first.** The users we interviewed want to lock a monthly or three month bill. Daily markets are the first step, not the end: they give the index a live forecast and a market every day while the history builds up. Weekly and longer ladders are on the roadmap. Today a renter can cover a month with a Bill Lock on a weekly series that auto-rolls, at each week's price, not one price for the month.

```mermaid
sequenceDiagram
    participant K as Worker tick (every 15 min)
    participant C as Program clamp
    participant P as pm-AMM program
    actor T as Trader

    K->>C: create the H100 daily series (crank)
    K->>P: 5 x initialize_market + deposit 200 mUSDC<br/>strikes = center +- 1 and 2 half sigmas, seed = Phi
    T->>P: swap mUSDC for Yes or No (2% pm-AMM fee)
    Note over P: trading ends at the series close_ts
    K->>C: settle_series (average from on-chain running sums)
    K->>P: resolve_market: Yes only if avg > strike
    K->>P: claim LP residuals, redeem, mUSDC seeds the next ladder
    T->>P: claim_winnings
```

| Piece | How |
|---|---|
| Strikes | Series center rounded to the cent, plus -2 to +2 steps of half a sigma. Sigma = 1.65% of the center: the RMS error of 15 settled H100 daily averages against their center. |
| Seed price | `Phi((projected average - strike) / sigma_left)`, clamped to 1% to 99%, with `sigma_left` shrinking with the square root of the time left. |
| Forecast | Yes prices give `P(avg > k)`. A running minimum keeps it falling in `k`; the differences are the bucket chances, and their midpoints give the expected average. The raw Yes prices can be out of order for a while (a higher strike showing a higher chance than a lower one) because each market is its own pool and thin markets are not yet arbitraged; the forecast uses the running minimum, so it never relies on that gap. |
| Finding markets | No database: markets are read on-chain with a memcmp filter on the worker key as authority, and parsed from their name. |
| Quotes | Buy through the pm-AMM SDK estimate; sell from the exact curve `y - x = L u`, both after the 2% fee. The app accepts 3% less than the estimate. |
| Traction | `GET https://clamp-backend.vercel.app/stats`: trades, wallets, volume and fees on these markets, read from chain data, team wallets left out. |
| Trust | The settlement average is computed by the Clamp program and anyone can recompute it. The resolve itself is signed by the worker key, the market authority: one honest step that is not trustless yet. |

## Security and trust

| | Status |
|---|---|
| Custody | Non-custodial. Claims are fully backed by USDC in each series account. The backend never holds user funds or user keys. |
| Admin power | Sets reporters, quorum and parameters for future series. Cannot move collateral, pool or vault funds, cannot change a live or settled series, cannot stop mint, merge, redeem or withdraw. |
| Oracle | Our own three reporters with a quorum of two. Every report stores the hash of its raw provider files, which are public. One reporter alone cannot move the index. |
| Settlement | Computed on-chain from the index running sums. Gaps longer than two hours do not count, so a dead oracle cannot fill a period with an old price. 18 of 18 settled series match a browser recomputation (29 November 2026). |
| Source verification | Verifiable build. The deployed program hash matches the repo (command below). |
| Upgradeability | The program is upgradeable on devnet, with the deployer as upgrade authority. Mainnet needs a timelock or a frozen program. |
| Testing | 111 Rust tests (unit and LiteSVM), 137 SDK tests, 70 backend tests. |
| External audit | **Not done** |

### Verify the deployed program

Needs Docker and `solana-verify`. From a clean clone:

```bash
solana-verify verify-from-repo --current-dir -u devnet \
  --program-id wXKbfiz8yqTgGksXC5ZpN77CzXgW77ttcqHxnpqMrhC \
  https://github.com/wngstnr-code/clamp \
  --commit-hash 18c6ddded3eecf773d5d3074d68e3bd48b7062d5 \
  --library-name clamp -b solanafoundation/solana-verifiable-build:4.3.0
```

Expected: `Program hash matches`, hash `6e926b1c9137cda843318d967a68bd19fb5119c36f961c1d1af9410ef42e0d1f`. Or compare the on-chain hash alone with `solana-verify get-program-hash -u devnet wXKbfiz8yqTgGksXC5ZpN77CzXgW77ttcqHxnpqMrhC`.

## Deployments (Solana devnet)

| Thing | Address |
|---|---|
| Program `clamp` | [`wXKbfiz8yqTgGksXC5ZpN77CzXgW77ttcqHxnpqMrhC`](https://explorer.solana.com/address/wXKbfiz8yqTgGksXC5ZpN77CzXgW77ttcqHxnpqMrhC?cluster=devnet) |
| Program `test_usdc` (faucet) | [`5QZihvTBjqZkmbX2gFcQjqnNBBq1AB3W8nRD2VeVUZLP`](https://explorer.solana.com/address/5QZihvTBjqZkmbX2gFcQjqnNBBq1AB3W8nRD2VeVUZLP?cluster=devnet) |
| tUSDC mint (6 decimals, minted only by the faucet) | [`7Cy32ram7nmVKVzty5Bw1Px3t9Dp2cTjXC1PmbEJdt4L`](https://explorer.solana.com/address/7Cy32ram7nmVKVzty5Bw1Px3t9Dp2cTjXC1PmbEJdt4L?cluster=devnet) |
| Vault | [`8bCLgMS6Uj2y43dzBzHMxSZwMbg3xYzjpbDwJJif95LS`](https://explorer.solana.com/address/8bCLgMS6Uj2y43dzBzHMxSZwMbg3xYzjpbDwJJif95LS?cluster=devnet) |
| Config | [`7yFBESGPYcdomHUBCwgE33im7fGYdu4GqPCzoDLqKZk2`](https://explorer.solana.com/address/7yFBESGPYcdomHUBCwgE33im7fGYdu4GqPCzoDLqKZk2?cluster=devnet) |
| pm-AMM program (external, price markets) | [`GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y`](https://explorer.solana.com/address/GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y?cluster=devnet) |
| mUSDC mint (pm-AMM test collateral) | [`3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ`](https://explorer.solana.com/address/3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ?cluster=devnet) |
| Web app | https://clampgpu.vercel.app |
| Backend (reporter, crank, bill proxy) | https://clamp-backend.vercel.app |

<details>
<summary><b>Index classes and reporters</b></summary>

| Class | ClassConfig | IndexState |
|---|---|---|
| 1, RTX 4090 | `DNu7f1q7gH6Je7DzBszCDouadGYfZnTUhYxsAhU5stpa` | `AALSnfuAPegBmMthTWJ8KEXFEbz8LcgdfDbw997j3sTq` |
| 2, H100 | `2ADhvfNd62U51EKMmPWFYNVRWbHjjxxed2S1wth3HaSW` | `8ZAzFLdgjjnhQzb7rHUy3ELsVqyrLqNxtKSjtZv6uH62` |

| Reporter | Runs on | Key |
|---|---|---|
| 1 | Vercel (the worker, also the crank) | `FxgwWh2iMLftA5PNTKCoXyDv9BN6JbERg16Qj4f8r2Bn` |
| 2 | GitHub Actions, scheduled | `2Yohxm6Yiip4Cync4kZpkXzS3iQ6CmEHeBedbRndQ7YQ` |
| 3 | Netlify, scheduled | `6sCG9nh9Z3pSGYQ38UTaiDTPDyh3x8eP4RLiMccQqU7` |

Quorum: 2 of 3 since 18 November 2026.

</details>

## Onchain proof

Real devnet transactions.

| What | Transaction |
|---|---|
| Index update for RTX 4090, three reporters, 29 Nov 03:15 UTC | [`5dth81Kb…JbQn`](https://explorer.solana.com/tx/5dth81Kb2rjYagBvYgrjWycKrCUB4UmEWwjHTe9CtuRWGQCLx8qhp1rupCrBPhVNwGDMKXyMiqY1jHikGXRLJbQn?cluster=devnet) |
| Index update for H100, three reporters, 29 Nov 03:15 UTC | [`25yaobU4…ixcE1`](https://explorer.solana.com/tx/25yaobU4h39YtkuFCMXNfwwZjrJgyJLeuJnJRPx3UHCZpNWML4TyMVLDDgHyCcy8tvhoanGLTswzzUWJqRHixcE1?cluster=devnet) |
| Settle H100 daily seq 6 (average $2.6960, UP 0.5496) | [`2vkQ4yEj…sCjg`](https://explorer.solana.com/tx/2vkQ4yEjAS6u2rptxnfGFXk3uFkEqSXYi65iE12k2QtqxjJEM4qxbwmJVEeQ5x4Gm7p1a4oXbMQmNSDqn7PusCjg?cluster=devnet) |
| Open a Bill Lock from the web app, sized from a real Vast.ai bill | [`3tTLW6ss…1h7jin`](https://explorer.solana.com/tx/3tTLW6ssbjW33XxQXz3iQycNu28cfdV3VUd15KEMWFod7SUKNeH7FP5Vnrtw9Gbb5iHYRijiegm7sxhr881h7jin?cluster=devnet) |
| Auto-roll of a lock into the next series, sent by the crank | [`3RYNybAR…4yHN`](https://explorer.solana.com/tx/3RYNybARSUmdEe5mtxLwxvJaegUHy3UZUUPYsXTZLbDApKuw53pzxtyMPzeJ3Dfk2wYy3it6oEbQo5C6ZzvB4yHN?cluster=devnet) |
| Close a Bill Lock sized from the first real bill (M3) | [`2Am8e9KP…cJvw7`](https://explorer.solana.com/tx/2Am8e9KPrwoHNArD9Ap93v44LXbbypEsBTbr8s3D6okkEpW3LBk6ebYFP1eK2sdDzMyAvgSM51dkcJRL2Y3cJvw7?cluster=devnet) |
| Price markets: the worker opens the H100 ladder market "avg above $2.64" for 8 December, seeded at 86.79% | [`3G5JAXRc…sPWMU`](https://explorer.solana.com/tx/3G5JAXRcWSi2DbVhcEotGp7WVxqntvhwq3Wac3Sq6kaHV7HBzfmLJv69wtrpeM5PYv3G9ns3mnoHmUF5e3XsPWMU?cluster=devnet) |
| Price markets: buy 5 mUSDC of Yes on $2.64 from a browser wallet on the live site (team wallet) | [`2FJvBpRh…Wo2Ss`](https://explorer.solana.com/tx/2FJvBpRhjT4Jz7fVYzc5XaXgS7HpRwJ3xzMwGkvnRKA8u4xDzPzLtyRbZzdr8ahS8S2xiuAqe2Mr9DmdJsHWo2Ss?cluster=devnet) |
| Price markets, first real H100 ladder (8 December): `resolve_market` on "avg above $2.66", Yes, settled average $2.6681 | [`5baJZkQb…s66em`](https://explorer.solana.com/tx/5baJZkQb41r2qnrgAZKi6eWqEwyirW4TxQKJ1WrUzjEPBWAYL442tYLAhJdqjPtWEtU8uPm8gmesHSbGAsts66em?cluster=devnet) |
| Price markets, same market: a winner claims 10.47 mUSDC from `/positions` (team test wallet) | [`2zCjzXpx…CrWZ3`](https://explorer.solana.com/tx/2zCjzXpxFVwcJrCnMndL915dEj7swR7vUfkztLV7vAp2nAy65pxRzgYnpRBjdiLyUU4de3WN5RxUq8KJFAvCrWZ3?cluster=devnet) |
| Price markets, 5 minute test market: `resolve_market` | [`27FMFoCD…zVE7k`](https://explorer.solana.com/tx/27FMFoCDGKjXAoNEkgdqVH6NkEMpeBu6Q8Hg8HUZCtNnfUiDzG5uS2YV8viovV2EtEbUkGapwd9LPCqbCi9zVE7k?cluster=devnet) |
| Price markets, same test market: `claim_lp_residuals` reclaims the seed liquidity | [`41uwT1YH…ZULGR`](https://explorer.solana.com/tx/41uwT1YHRqeYTnZpkrFMm6cv76UJKK8emK3TyXaadz3x75wsPrbjTFXRMTpzduwGRif3jcoWaqU6toV2hySZULGR?cluster=devnet) |
| Price markets, same test market: `claim_winnings` turns the winning side back into mUSDC | [`4Bapa7cy…FuhKp`](https://explorer.solana.com/tx/4Bapa7cyWxgx48ufh71158EyFkV7K9BqN8Ako2sVTxK1JqHkri52uWnf3xTigxcDu3kZr53rgT6BLeQbT88FuhKp?cluster=devnet) |

The first real ladder resolved when the H100 daily series of 8 December settled (9 December 00:16 WIB, 17:16 UTC on the 8th): settled average $2.6681, so $2.60 to $2.66 resolved Yes and $2.68 No. Just before the resolve the ladder's prices implied an average of $2.6637 (logged as `ladder:forecast:2026-12-08`). The worker logs every step in the `crank_runs` table.

Check any index report against its raw provider files: `pnpm --filter @clamp/backend verify <signature>`.

## Try it

Watch the [pitch video](https://youtu.be/Y5QJeGcI8tw) (2:46, with a live devnet demo of the price markets and Bill Lock), the [technical video](https://youtu.be/xfcTEaabF3Q) (2:57, how it works, with the first ladder resolve) or the earlier [demo video](https://youtu.be/PhKu4WqLRS8) (1:37), then try it yourself:

1. Open https://clampgpu.vercel.app and connect a Solana wallet set to **devnet** (Phantom: Settings, Developer Settings, Testnet Mode, Solana Devnet).
2. **Faucet**: get devnet SOL from the Solana faucet, then claim 1,000 tUSDC.
3. **Index**: see the RTX 4090 and H100 index, each provider's price, and every update with its transaction and raw files.
4. **Lock, Bill Lock**: drop a Vast.ai or RunPod billing JSON (read in your browser), or type your hours and spend. Pick daily or weekly, read the four warnings, lock.
5. **Positions**: your lock, what it is worth now, the outcome table, the auto-roll switch.
6. **Market**: pick a series and buy UP or DOWN, or see recently settled series.
7. **Proof**: open a settled series and let your browser recompute the payout from Solana.
8. **Vault**: deposit tUSDC and see the share price, idle USDC and active series.
9. **Price markets** (`/markets`): claim test mUSDC, buy Yes or No on the H100 average of the day, and see the forecast on the H100 index page. Winnings are claimed from Positions after the series settles.

## Built during the Solana Perps and Prediction Markets hackathon

Work for this hackathon started on **7 December 2026** (see `git log --since=2026-12-07` for every commit and its date). Everything below is new; the index, the claim market and the locks came from the earlier work listed after it.

| Area | Built 7 to 8 December |
|---|---|
| **Price market ladder** | Five pm-AMM markets per H100 daily series: strikes half a sigma apart around the series center (sigma from 15 settled days), seed price `Phi`, 200 mUSDC each, created by the worker tick ([spec 16](docs/product-spec.md), `backend/src/ladder.ts`) |
| **Resolution from the Clamp Index** | After `settle_series`, the worker resolves each market from the settled on-chain average (Yes only when strictly above the strike), then reclaims its liquidity through `claim_lp_residuals` and `claim_winnings` |
| **SDK `pm-amm` module** | Ladder strikes, seed price, implied forecast curve, quotes after the 2% fee, on-chain market discovery by name and authority (17 tests) |
| **Web** | `/markets` (ladder, Yes or No buy and sell, mUSDC faucet), the forecast panel on the H100 index page, price market positions and claims, the live traction section on the landing page |
| **Traction from chain data** | `GET /stats`: trades, wallets, volume and fees on the ladder markets, team wallets and the team's load test wallets reported apart |
| **Hardening found by live tests** | Compute limits measured on devnet (a swap used 708k CU, an idle accrue 554k), accrue of open markets every tick so quotes stay fresh, a dedicated devnet RPC (Helius) after a 13 wallet load test hit the public RPC limits |

## Built before and during the Dev3pack hackathon

The Dev3pack Global Hackathon kicked off on 27 November 2026 at 22:00 WIB and closes on 29 November. Building earlier is allowed when the README says what was built before and what during. Dates come from the commit history and [docs/progress.md](docs/progress.md).

| Before the kickoff (18 to 27 November, 150 commits) | During the hackathon (from the kickoff, 145 commits so far) |
|---|---|
| Project docs, spec and decisions | **Bill Lock**: `open_lock`, `close_lock`, lock escrow, sizing from a bill |
| Toolchain, verifiable builds, devnet keypairs | **Bill proxy** for Vast.ai and RunPod (stateless, read-only keys) and the bill parsers, tested with a real Vast.ai bill |
| **M1 index**: three reporters, quorum, raw file archive in Supabase, median per class, live since 18 November | **Revenue Lock**: earnings proxy and parsers, Nosana job history |
| **M2 claim market**: series, mint and merge, pool, settlement from running sums, crank on `pg_cron` | **Vault** checks and tests |
| Vault program code, faucet program, tUSDC mint | **Auto-roll** (`roll_lock`) with a price cap, and `verifySettlement` in the SDK |
| SDK readers and pool math | **The whole web app**: landing, Index, Market, Bill Lock, Revenue Lock, Vault, Positions, Proof, Faucet |
| Web app scaffold only (Next.js, wallet) | Deep review of M3 to M6, deploys, the demo video |

## Limits

- **Devnet and test USDC only.** No real funds, no mainnet deploy.
- **Our own reporters.** The three reporters are run by the team. Every report is checkable against public raw files, but mainnet needs outside reporters with a bond or proofs.
- **Few outside users yet.** We interviewed 12 GPU renters and owners, but nobody outside the team has locked a real bill. Invitations to trade the price markets went out on 8 December; the live count of outside traders is at [`/stats`](https://clamp-backend.vercel.app/stats). The team's own test wallets are reported apart and never counted.
- **Two GPU classes only.** The index covers the RTX 4090 and the H100 SXM. Most of the GPUs our interviewees rent (A100, L40S, RTX A6000, RTX 3090, RTX 4080) are not covered yet; 6 of the 12 rent at least one covered class. More classes are on the roadmap.
- **Price markets cover the H100 only.** Of our 12 interviewees, only one rents an H100 (a PhD student on RunPod, about 200 hours a month); the others rent the RTX 4090, A100, L40S, RTX A6000, 3090 or 4080. The H100 was picked because it is the class whose daily average moves (the RTX 4090 index barely does). Next: ladders for the A100 and L40S once the index covers them, markets on weekly and monthly averages to match how people budget, and a link from a Bill Lock to the market on the same class and period.
- **Nosana prices its H100 lower.** Nosana's two H100 markets pay $1.02 and $1.36 per hour (a host reward rate, variant not named) against about $2.40 to $2.73 elsewhere. They count with a fixed weight of 1 in a weighted median, so they cannot drag the H100 index ([D-053](docs/decisions.md)); the landing page still shows their raw price.
- **The RTX 4090 index moves little.** RunPod and Nosana post prices that change rarely, so several RTX 4090 series settled near the middle. The H100 class settles with a moving value.
- **Your rate is not the index.** A lock follows the index, not your exact rate. The app shows how far your rate is from it.
- **Front-running costs.** Someone who sees a provider price before the on-chain update can trade ahead of it. Bands are set wide to keep this small.
- **Upgradeable program, hot admin key** on devnet. The raw file archive is controlled by the team: files cannot change without breaking their on-chain hash, but they can be deleted (raw files older than 20 days are pruned, their hashes stay on-chain).
- **Price markets are resolved by our worker key.** The average comes from the Clamp program, but the pm-AMM only accepts a resolve from the market authority, which is the worker. Seed liquidity comes from the shared pm-AMM devnet faucet, which has a daily cap. A trustless resolver (the Clamp program resolving through CPI with a PDA as market authority) is designed, not built.
- **tUSDC has no token metadata**, so wallets show it as an unknown token.
- **Not audited, not legal advice, not licensed.** Clamp is a hackathon project.

The full list with severities is in [docs/progress.md](docs/progress.md) under "Known issues and limits".

## Tech stack

| Layer | Tools |
|---|---|
| Programs | Rust, Anchor 1.2.2, SPL Token, LiteSVM tests, `solana-verify` |
| SDK | TypeScript, `@coral-xyz/anchor`, `@solana/web3.js`, `@pm-amm/sdk` 0.2.0 (price markets), Vitest |
| Backend | Node.js, TypeScript, Vercel functions, GitHub Actions and Netlify reporters |
| Data | Supabase: Postgres tables for index history, `pg_cron` for the 15 minute tick, the `raw` storage bucket for the reporters' raw files |
| Web app | Next.js, React, Tailwind, Solana wallet adapter (Wallet Standard) |
| RPC | Helius devnet RPC for the web app and the backend (since 8 December) |
| Providers | Vast.ai, RunPod, Akash, Nosana |

## Getting started

Requirements: Node.js 24, pnpm, Rust, Solana CLI and Anchor 1.2.2, Docker (for verifiable builds).

```bash
pnpm install

# programs: build, IDL and types, tests
anchor build
cargo test
pnpm idl:sync          # copy the IDL and types into the SDK

# SDK
pnpm build:sdk
pnpm test:sdk

# backend tests
pnpm --filter @clamp/backend test

# web app against devnet (no env needed, the defaults point at devnet and the live backend)
cd web && pnpm dev     # http://localhost:3000
```

Devnet CLI for every flow, with a local keypair:

```bash
pnpm --filter @clamp/backend faucet-claim <keypair file>          # 1,000 tUSDC
pnpm --filter @clamp/backend series show 1 1 0                     # a series
pnpm --filter @clamp/backend series locks                          # locks of a wallet
pnpm --filter @clamp/backend series vault                          # vault NAV and share price
pnpm --filter @clamp/backend verify <signature>                    # check an index report
```

Environment variable names are in [`.env.example`](.env.example) (names only, never values). All commands are in [docs/build-and-deploy.md](docs/build-and-deploy.md).

## Repository structure

```
clamp/
├── programs/
│   ├── clamp/        Index, series, pool, vault and locks (Anchor)
│   └── test-usdc/    Devnet faucet for tUSDC
├── packages/sdk/     @clamp/sdk: IDL, PDAs, readers, pool math, bill parsers, settlement proof
├── backend/          Reporter, crank, bill and earnings proxy, devnet CLI
├── supabase/         Migrations: index history, pg_cron tick, raw file bucket
├── web/              Next.js web app
├── scripts/          Reporter packaging, dash check
└── docs/             Spec, architecture, plan, progress, decisions, research
```

The most useful docs:

- [product-spec.md](docs/product-spec.md): mechanics, formulas and parameters.
- [architecture.md](docs/architecture.md): programs, index and oracle, backend, web app, security model.
- [progress.md](docs/progress.md): status, reviews, known issues and every deployment.
- [decisions.md](docs/decisions.md): why things are the way they are.

## Roadmap

- [x] Clamp Index live on devnet with three reporters (18 November 2026)
- [x] Claim market, pool, vault and on-chain settlement
- [x] Bill Lock from a real Vast.ai bill, Revenue Lock, auto-roll
- [x] Browser proof of every settlement
- [x] H100 price markets on the pm-AMM, created and resolved from the Clamp Index (8 December 2026)
- [x] Interviews with 12 GPU renters and owners (1 to 8 December 2026)
- [ ] Pilots with renters and GPU owners
- [ ] Invoice for each lock, for grant and company reports (asked by 3 of 12)
- [ ] Cheaper locks: narrower bands or partial cover, and three month periods
- [ ] Trustless resolve: the Clamp program as the market authority through CPI
- [ ] Price markets for more GPU classes and for weekly periods
- [ ] Outside reporters with a bond, or zkTLS proofs of provider prices
- [ ] More GPU classes and providers
- [ ] Timelock or frozen program, external audit, then mainnet

## Team

Two students at Universitas Gadjah Mada, Indonesia.

| Person | Role |
|---|---|
| AG | Web app and design |
| Wangsit | Smart contracts, SDK and backend |

## Tools used

Claude Code for code, tests and docs; ElevenLabs for the demo video voice; Remotion and Playwright for the demo video.

## License and disclaimer

Released under the [MIT License](LICENSE).

Clamp is experimental, runs on devnet with test tokens, and is not audited. Nothing here is financial advice.
