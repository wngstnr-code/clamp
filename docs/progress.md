# Progress

Update this file at the end of every session and after every milestone. Newest entries go on top of the session log. Each person's sessions update only their own section and the shared sections.

## Current status


| Item              | Value                                                                                                                                                                                                                                        |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Phase | M0, M1, M2 done before the hackathon. M3 to M6 done during it (kickoff 2026-11-27 22:00 WIB). **M7 submission on 2026-11-29**: README, demo video, faucet fix done; the form is submitted by the team before 14:00 WIB. |
| Current milestone | M3 Bill Lock (Wangsit: program, proxy, SDK. AG: Bill Lock and positions pages) |
| Deadline          | Sunday 2026-11-29, hour not confirmed                                                                                                                                                                                                        |
| Hard dates        | Index live on devnet by 2026-11-20: **met 2026-11-18**. First weekly series created by 2026-11-21: open.                                                                                                                                     |
| Days left | 2 (as of 2026-11-27) |


## Next step (exact)

### Shared

0. **New since 2026-12-07: Solana Perps and Prediction Markets hackathon, deadline Wednesday 2026-12-09 04:00 WIB** (Tue 8 Dec 16:00 ET), plus the pm-AMM bounty. Plan, lessons from the Dev3pack AI report (Product 6/10, code not reviewed) and tickets W1 to W7, A1 to A5, S1 to S4: `plan-perps-hackathon.md`. D-064 (pm-AMM ladder on the Clamp Index) is proposed: both must say yes before W1 starts. Index check 2026-12-07: RTX 4090 had 2 distinct prices in the last 700 updates, H100 47 ($2.34 to $2.78); H100 daily settlements 2026-11-29 to 2026-12-06 gave UP 0.44 to 0.57.
1. **Deadline: Sunday 2026-11-29 12:00 WIB** (submission window 12:00 to 14:00 WIB), feature freeze Saturday 22:00 WIB (D-058, schedule in `development-plan.md`). AG and Wangsit are both accepted (2026-11-19); team "Clamp" created by Wangsit on 2026-11-19 (closed to new members); AG joined the same day (2 of 4 members).
2. ~~The user decides when the repo becomes public (D-046).~~ Public since 2026-11-27 14:50 WIB: https://github.com/wngstnr-code/clamp
3. AG clones the repo once it is on GitHub (`CLAUDE.md` is in git, D-049).

### Wangsit (programs and backend)

Updated 2026-11-27 late. Code of M3 to M6 is done, deployed and pushed; M0 to M2 were built before the hackathon (history in the session log).

Perps hackathon, 2026-12-07: **W1 (#7) and W2 (#8) done by AG in Wangsit's area** (AG asked for it in chat). Wangsit: please review. W1: ladder numbers in `product-spec.md` section 16 (5 strikes half a sigma apart around the series center, sigma 1.65% of the center from 15 settled H100 daily series, seed `Phi`, 200 mUSDC per market, end at `close_ts`), `architecture.md` section 6, D-064 row. D-064 itself is still proposed: Wangsit's yes is open. W2: `packages/sdk/src/pm-amm.ts` with 17 tests in `test/pm-amm.test.ts`, `@pm-amm/sdk` 0.2.0 added to the SDK; read on devnet once (`listLadderMarkets` with the authority filter answers, the mainnet RPC is refused). No database table: markets are found on-chain by name and authority. W3 (#9) code done by AG on 2026-12-07: `backend/src/ladder.ts` (`planLadder`, `ladderStep`), run in every tick after the crank and alone with `pnpm --filter @clamp/backend ladder`; 4 tests in `test/ladder-plan.test.ts`; SDK gained `seriesProjectedAvg` and a signing `pmAmmClient(connection, wallet)`. **Not run on devnet yet**: this laptop has no worker key, the devnet RPC airdrop is closed, and the pm-AMM faucet answered "daily cap, try again in 9 h" (2026-12-07 ~17:30 WIB). The worker holds 1.69 SOL and 0 mUSDC. Next: after a push to `main` the deployed tick runs the step by itself and claims mUSDC once the faucet opens; or Wangsit runs `pnpm --filter @clamp/backend ladder` with the worker key. Then W4 (resolve). W4 (#10) code done by AG on 2026-12-07: `resolveStep` in `backend/src/ladder.ts`, run first in the ladder step: for each worker market past its end whose day is settled, `resolveMarket` (YES only when the settled average is above the strike), then withdraw all LP shares and `claimWinnings`, so the mUSDC is reused for the next ladder; `planResolve` with 3 tests. **Not run on devnet yet** (no ladder market exists). Not done: a per-market proof link on the web (the lost row links to the settled H100 list; the resolve log in `crank_runs` holds the average and the signature). W5 (#11) code done by AG on 2026-12-07: `GET /stats` (`backend/src/stats.ts`), trades on the worker's ladder markets from chain data (a trade = a transaction where the pm-AMM DAO's mUSDC grows), team wallets from the new env `TEAM_WALLETS` (public keys, not secret; **set it in Vercel**) plus the worker; 5 tests; the trade parser checked on 4 real pm-AMM devnet swaps, all read right. Answers zeros today (no ladder yet). W6 (#12) partly: README sections "Price markets on the pm-AMM", deployments, test counts, limits, try it; script in `docs/technical-video-script.md`. Video not recorded. W7 (#13) not started, on purpose: the pm-AMM accepts `resolve_market` only from the market authority, so a CPI resolver needs the Clamp program to create the markets itself with a PDA as authority (CPI `initialize_market` and `deposit_liquidity` from a PDA-owned mUSDC account), then a program upgrade with a new verifiable build and the pm-AMM program in the LiteSVM tests. Too big and too risky before the Tue 18:00 feature freeze, and the plan only allows it after W1 to W5 are proven live.

1. Real tests, in one batch (Wangsit's choice: code first): the Vast.ai bill with a read-only key (A6), then a lock sized from it opened and closed on devnet (M3 done-when); a Runpod read-only key (A8); host earnings: not testable (A18), the owner types the hours; one auto-roll lock rolled by the tick on devnet (M6 done-when).
2. M7: README (written last, with the before and during sections), verify from a clean clone, final deep review.
3. ~~Open decision for the team: D-063 (`roll_lock` rules)~~ approved 2026-11-27.
4. No user interviews or pilots (decided 2026-11-28): the README states under its limits that Clamp is not validated with users yet.

### AG (web app)

Perps hackathon, 2026-12-07: A5 (#18) designed in `clamp.pen`, new section "12 · Price markets": `Markets · H100 ladder` (desktop), `Markets · Phone`, `Index · H100 with forecast`, `Positions · With price markets`, `Landing · Traction`, `Markets · States`. Numbers in the frames are layout samples only. A1 (#14) partly done on 2026-12-07: page `/markets` with the real H100 daily series stats (index now, average so far, close time), an honest "No markets open yet" ladder state, the renter and owner cards, and a working mUSDC faucet card (pm-AMM devnet faucet, mUSDC balance live). Link from `/market`, nav shows Market as active. The mUSDC mint and faucet URL now come from `@clamp/sdk` (W2). A1 to A3 code done on 2026-12-07 against the W2 SDK: `/markets` ladder rows (chance bar, Yes and No prices, pick a row), "Market expects" stat, trade panel (buy and sell Yes or No through the pm-AMM `swap`, 2% fee shown, accepts 3% less than the estimate, claim once resolved) in `components/price-markets.tsx` and `lib/pm-amm.ts`; forecast panel on `/prices/h100` (`components/market-forecast.tsx`, bars from zero, the bar holding the index now in blue); "Price markets" section on `/positions` (`components/ladder-positions.tsx`: holds, Trading, Won or Lost, claim). All read the worker's markets on-chain by name and authority. Not tested: any trade or claim, because no ladder market exists yet (needs W3 #9); today every panel shows its honest empty state. Typecheck and `next build` pass. Not done: ladder rows, trade panel, forecast stat (need W2 #8 and live markets from W3 #9). Not tested: a faucet claim from a real browser wallet. A4 (#17) done on 2026-12-07: "Real trades, counted on-chain" section on the landing page after the providers section (`components/landing/traction.tsx`, `clamp.pen` frame `Landing · Traction`): wallets, trades, mUSDC volume and markets settled from the backend `GET /stats`, read on the server and revalidated each minute; a plain message when the backend does not answer in 10 s. Needed one small backend addition (Wangsit's area): `marketsResolved` in `/stats`. "See every trade" links to `/markets`, since no trade list page exists. Today the numbers are honest zeros.

Updated 2026-11-29 00:56 WIB. Issue #3 done, lock pages follow pen.dev, own wallet modal, index charts as step lines (session log). Next, in order:

1. ~~Deploy `web/` on Vercel~~ done by Wangsit: https://clampgpu.vercel.app (project `clamp-web`, root `web`, deploys from `main`). It has only the two Supabase env vars, so the RPC is the public devnet one (rate limited) and the backend URL uses the code's default. Add `NEXT_PUBLIC_SOLANA_RPC_URL` there if pages hit 429 errors.
2. AG opens one real lock from their own browser wallet, checks it in Positions, then closes it or moves the claims out. Only simulated on devnet so far. Connect through the new wallet modal once: it is not tried in a browser yet.
3. Visual check of the live site, phone width included; screenshots; demo video.
4. Bring the product changes into pen.dev (bill file JSON, typed fallback, Nosana first, selectable connect cards, progress bar).

1. ~~Scaffold `web/` and connect a devnet wallet~~ (done 2026-11-19, committed 2026-11-20): Next.js 16, Tailwind 4, wallet adapter with Wallet Standard, header with a devnet badge, home page with the wallet's live SOL and tUSDC balances. Build and typecheck pass. Packages in D-060 (proposed, waiting for AG). Not tested yet with a real wallet extension: AG checks connect in their own browser. AG has no root `.env` yet: ask Wangsit for the public values (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, RPC) before the index page.
2. Next: the index page (M1 AG), see below. Pre-built M3+ work waits for the hackathon window before it is committed (Wangsit's rule, 2026-11-19);.
3. Start the index page from the real program interface (ready since 2026-11-18, M1 stage 2). What is final for the index pages:
   - **IDL and types:** `packages/sdk/src/idl/clamp.json` and `clamp.ts` (copies of the Anchor build, refreshed by Wangsit on every program change). Use them only through `packages/sdk` (CLAUDE.md section 3), never a hand-written copy.
   - **Accounts to read:** `ClassConfig` (PDA `["class", class_id]`: name, reporters, `min_reporters`, sources, bounds), `IndexState` (PDA `["index", class_id]`: `last_price`, `last_ts`, `update_count`, `reports[]` with each reporter's latest prices), `Observations` (address in `IndexState.observations`, ring of 2,048 entries, newest at `obs_index`, `obs_count` filled). Layouts in `architecture.md` section 3.1.
   - **Events:** `ReportSubmitted` (per reporter: prices, capacities, raw hashes by source slot) and `IndexUpdated` (price, candidate before the step limit, `reporter_count`, per source `{source_id, price, capacity, weight}`, weight 0 = left out). Fields in `architecture.md` section 3.7.
   - **Units:** prices are micro-USD per GPU-hour (`340000` = $0.34), timestamps are unix seconds. Class 1 = RTX 4090, 2 = H100. Source 1 Vast.ai, 2 RunPod, 3 Akash, 4 Nosana.
   - **History for charts:** the Supabase tables `index_updates` and `source_ticks` (public read with the anon key, `architecture.md` section 5.1). They fill once reporter 1 runs (M1 stage 4).
   - Readers in `packages/sdk` (since M1 stage 3): `getIndex`, `getObservations`, `getTwap`, `twapFromObservations`, `verifyReport`, PDA helpers, class specs with a `description` per source for the index page (`RTX4090`, `H100`, `SOURCE_NAMES`). Build with `pnpm build:sdk`.
   - Market (since M2): the program on devnet has series, pairs, settlement, redeem, the vault and the pool. `packages/sdk` has `currentSeries(conn, 1, kind)`, `listSeries`, `getSeries`, `getVault` (NAV, share price), `quoteBuy` / `quoteSell` / `quoteCostFor` (equal to what the program does, including re-centering), PDAs (`seriesPda`, `seriesAccounts`, `vaultPda`, `sharesMintPda`, `idlePda`, faucet PDAs), `TUSDC_MINT`, and both IDLs. Trades need the user's claim ATA to exist: add `createAssociatedTokenAccountIdempotentInstruction` before `buy` (see `backend/src/series-cli.ts`). Instruction accounts: `architecture.md` 3.3. Mirror table for lists: Supabase `series`.

### The humans

1. Create Vast.ai and RunPod accounts, rent an RTX 4090 for a small real job, make a read-only API key. Then run the two key tests in "Assumptions to verify" (A6, A8).
2. Start interviews and look for one pilot renter and one pilot GPU owner (`research.md` section 6).
3. **Register now (both AG and Wangsit, each with their own email)** at [https://app.dev3pack.xyz/hackathon/register](https://app.dev3pack.xyz/hackathon/register). Wait for acceptance (check spam), sign up at hack.dev3pack.xyz/auth/sign-up, then create one team in the dashboard and join it with the code (`hackathon.md` section 1). The exact submission hour will appear in the dashboard.

## Blockers and open questions


| Question                                                                                          | Owner  | Status                                                                                                                                                                                                                                                                       |
| ------------------------------------------------------------------------------------------------- | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Confirm the proposed decisions D-018 to D-039                                                     | both   | closed: all approved on 2026-11-17 (D-040), plus D-041 to D-045                                                                                                                                                                                                              |
| When the repo becomes public                                                                      | user   | done (D-046): public since 2026-11-27 14:50 WIB, after a clean history scan.                                                                                                                                           |
| When M0 starts                                                                                    | user   | open (D-047)                                                                                                                                                                                                                                                                 |
| Hackathon registration for AG and Wangsit (applications are reviewed)                             | user   | Wangsit applied on 2026-11-17, waiting for acceptance. AG has not applied yet. Needed before anything can be submitted.                                                                                                                                                      |
| Exact submission hour on 2026-11-29                                                               | user   | open. FAQ says the UTC hour will be confirmed in the dashboard. The official site and FAQ give no hour. One third-party list says 23:59 "anywhere on earth" (that is 2026-11-30 18:59 WIB). Not confirmed, so plan for the evening of 2026-11-29 WIB and ask the organizers. |
| Partner tracks: does one fit without changing the product?                                        | user   | open, not announced yet                                                                                                                                                                                                                                                      |
| Name: keep Clamp although `clamp.finance` is a live crypto accounting product with the same name? | user   | closed: keep it for the hackathon, no domain bought, hosted on a Vercel address (D-037)                                                                                                                                                                                      |
| X handle for the project                                                                          | user   | open (could not be checked without an X login)                                                                                                                                                                                                                               |
| Who runs reporters two and three                                                                  | both   | closed 2026-11-18 (D-054): team-run, reporter 2 on GitHub Actions, reporter 3 on Netlify.                                                                                                                                                                                    |
| Legal status of the product                                                                       | nobody | open, stated honestly, devnet only                                                                                                                                                                                                                                           |
| Pilot renter and pilot GPU owner                                                                  | user   | open                                                                                                                                                                                                                                                                         |


## Assumptions to verify

The docs rely on these. Write the result here and fix the docs if the answer is no.

### Closed without code (2026-11-17)


| #        | Assumption                                                               | Result                                                                                                                                                                                                                                            |
| -------- | ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A1 to A4 | Switchboard can carry our four sources                                   | **Dead.** Switchboard shut down on 2026-09-25. Replaced by our own reporters (D-036). These four assumptions no longer exist.                                                                                                                     |
| A7       | The GPU model of a rental can be found                                   | Yes for instances that still exist: the Vast.ai instances endpoint returns `gpu_name`, `num_gpus`, `dph_total`, `start_date`, `end_date`, `duration` (docs). For destroyed instances the user confirms the class in the app.                      |
| A9       | Nosana host earnings can be computed from job history                    | Yes, tested on live data: `GET https://api.nosana.com/api/jobs?node=<address>` filters by host, `?market=<address>` by market. Finished jobs (`state` 2) carry `timeStart`, `timeEnd` and `usdRewardPerHour`. Earnings = sum of hours times rate. |
| A10      | Supabase can call the tick every 15 minutes                              | Yes by the docs: Supabase Cron runs jobs from every second to once a year and can make HTTP requests. Plan limits are not stated on that page, so watch the first day. Fallback stays a scheduled GitHub Actions job.                             |
| A11      | The observation account can be created at full size                      | Yes by platform rule: a top-level `createAccount` may allocate up to 10 MB. Only growth inside a program call is limited to 10 KB per instruction. Size about 98 KB, rent about 0.69 SOL per class on devnet.                                     |
| A13      | The four price requests work as written in `architecture.md` section 3.6 | Yes, all four were run by hand and returned usable data.                                                                                                                                                                                          |
| A14      | Which client library the web app should use                              | `@anchor-lang/core` 1.2.2 depends on `@solana/web3.js` 1.x (D-038).                                                                                                                                                                               |


### Still open (need an account, a key or code)


| #   | Assumption                                                                                                                                            | Tested in                                                        | If it fails                                                                                                                   | Status                                                                                                                                                              |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A5  | Reporters on free schedulers report reliably every 15 minutes                                                                                         | M1                                                               | Longer interval. `MAX_GAP` already keeps the average honest.                                                                  | open                                                                                                                                                                |
| A6  | A scoped Vast.ai key with `billing_read` and `instance_read` can read `GET /api/v0/charges`                                                           | The humans, once the account exists: call it with the scoped key | Use invoices and earnings only (both are listed under `billing_read`)                                                         | **closed 2026-11-28 14:40 WIB**: a Vast.ai key with only Instances Read and Billing/Earning Read (Standard tab of the key dialog, no User, no Misc, no Write) reads `GET /api/v0/charges` and `GET /api/v1/instances`. Real test: 1x RTX 4090 rented for the test, `parseVastBill` gave class 1, 1 GPU, the hours and the GPU cost; the live proxy `POST /bill/vast` answered 200 with `no-store` and did not echo the key |
| A8  | A RunPod key with read-only rights can call `GET https://api.runpod.io/v2/billing/pods`                                                               | The humans, once the account exists                              | Cut RunPod bill reading (cut line 4)                                                                                          | **closed 2026-11-28 15:10 WIB**: a Runpod key with only Developer API Pods Read and Billing Read (GraphQL none, Serverless none, expires 2026-12-30) gets 200 from `GET /v2/billing/pods` and `GET /v2/pods`, from the laptop and through the live proxy (the key not echoed). The account has no usage, so both lists are empty: the rights are proven, a non-empty Runpod bill is not |
| A18 | A Vast.ai host key with `billing_read` reads `machine-earnings` and the API honours `last_days`, and `GET /api/v0/machines` returns `gpu_name`, `num_gpus` and `listed_gpu_cost` | A pilot owner, or anyone with a Vast.ai host account | The owner names the GPU and types the hours (already supported) | not testable: no Vast.ai host account in reach (decided 2026-11-28). The demo uses hours typed in by the owner, shown as typed in (M5 done-when) |
| A12 | Compute use of `create_series`, `buy` with re-centering, `settle_series` and `submit_report` stays within limits                                      | M1, M2                                                           | Split instructions                                                                                                            | open                                                                                                                                                                |
| A15 | The installed Anchor and Solana CLI versions work together                                                                                            | M0                                                               | Pin the pair the Anchor release notes name                                                                                    | open                                                                                                                                                                |
| A16 | A zkTLS proof of the Vast.ai request can be made and checked in the browser within the free plan                                                      | Stretch (D-039)                                                  | Drop the stretch goal                                                                                                         | open                                                                                                                                                                |
| A17 | A verifiable build works on this machine (Apple silicon, Docker), the on-chain hash on devnet matches it, and `verify-from-repo` works against devnet | M0                                                               | Build on a Linux machine or in CI. If explorers show no badge on devnet, the hash match and the README command are the proof. | **closed 2026-11-28 15:00 WIB**: `verify-from-repo` from a fresh clone of the public repo at `18c6ddd` built hash `6e926b1c...0d1f`, equal to the devnet program (output in the session log). On Colima it needs `--current-dir` from a folder under `$HOME` (`build-and-deploy.md` section 3) |


## Milestone checklist


| Milestone                        | Status                                                                                                                                                                                                                           |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| M0 Setup                         | Wangsit part done 2026-11-18 (toolchain, repo, programs, keypairs, verifiable build, Supabase). AG part done 2026-11-19 in code (scaffold `web/`, wallet, D-060 proposed), wallet connect not yet checked with a real extension. |
| M1 Index live                    | Wangsit part done 2026-11-18 (index on devnet, three reporters, quorum 2, every 15 minutes). AG part open (index pages).                                                                                                         |
| M2 Claim market                  | Wangsit part done 2026-11-19: the first daily series went from creation to settlement, sweep and redeem with real devnet transactions, all by the crank except the user trades. AG part open (faucet and market pages).          |
| M3 Bill Lock | Wangsit part **done 2026-11-28**: lock instructions, deploy, SDK, bill proxy and parser, and the done-when with a real Vast.ai bill (read with a read-only key, a lock sized from it opened and closed on devnet). AG part wired 2026-11-28 23:06 WIB (`open_lock` from the pages, bill read by key, locks in Positions), simulated on devnet, not yet signed from a real wallet. |
| M4 Vault complete | Wangsit part done 2026-11-27 (tests and devnet check, the program code was already there from M2). AG part open (vault page). |
| M5 Revenue Lock | Wangsit part done in code 2026-11-27 (earnings proxy and parser, tests with a fake provider). Not tried with a host account: no pilot owner yet, so the done-when uses hours typed in by the owner. AG part open (Revenue Lock page). |
| M6 Proof, SDK, auto-roll, Nosana | Wangsit part **done 2026-11-28**: code, deploy and the done-when (a lock rolled into the next series by the tick at 23:47 WIB). AG part done 2026-11-28 (proof page with `verifySettlement`, auto-roll switch, Nosana earnings). |
| M7 Submission | 2026-11-29: README with before and during, verify command and onchain proof; demo video (1:37, ElevenLabs voice, made with Remotion from real devnet captures); faucet claim sends through the devnet RPC (`a3600c3`). Form submission by the team. |


## Review notes

### Deep review of M3 to M6 (2026-11-27, during the hackathon)

Full suite: 111 Rust tests, 120 SDK tests, 47 backend tests, fmt and clippy clean. Spec 10 and 11 checked rule by rule against `lock_flow.rs`, `settle.rs` and the SDK: they match, after the fixes below. Code review (high) of `135047c..HEAD` for programs, SDK and backend, plus 5 minutes as an attacker.

| Finding | Severity | Fix |
|---|---|---|
| `roll_lock` switched auto-roll back on for an existing lock the owner had turned off | medium | It keeps that lock's flag; test. Deployed (hash `6e926b1c...`) |
| Dust auto-roll locks could drain the worker's SOL (about 0.0044 SOL of rent per roll, back only when the owner closes) | medium | The crank rolls payouts of at least 1 tUSDC and stops under 0.5 SOL (D-063) |
| Locks that keep failing could take all 10 roll slots of every tick | medium | Cheap checks before the cap, oldest lock first, at most 20 attempts and 10 rolls per tick |
| An RPC error in the roll step dropped the crank log and failed the tick | medium | The roll step has its own try/catch, earlier results are logged first |
| Nosana paging could count a job twice | medium | Jobs are counted once by address |
| Failed Nosana jobs were counted as earnings | low | Left out, reported as `failedJobs` and `failedHours` (payout rule not checked) |
| `lockSizeFromBill` could store 0 hours, so a small lock never rolled | low | At least 1 hour when there is a lock |
| CLI `lock-close` failed for a rolled lock (rent payer), `lock-open` stored the rest hours | low | Fixed |
| Any bug in the proxy answered 504 `provider_unreachable` | low | Network errors 504, bugs 500 `internal_error` |
| Someone can push the pool up to just under the roll price cap, let the crank roll, and sell back | low | Bounded by `ROLL_MAX_PREMIUM` (0.05 USDC per claim) minus two 1% fees: known issue |


### Code review of M4 and M5 (2026-11-27, high level)

| Finding | Severity | Fix |
|---|---|---|
| A timeout or network error of a best-effort call (Vast.ai instances and machines, Runpod pods) failed the whole request, so earnings or charges already read were lost | medium | Best-effort calls give `null` on any failure; required calls still fail. Tests for each |
| A raw earnings file was taken as 30 days and a raw bill file as window 0, so `hoursForRest` scaled the lock size wrongly | medium | Raw files need the window (bill) or the days (earnings) from the user; summaries carry `windowSecs` |
| A saved bill answer and a saved earnings answer both say `provider: "vast"`, so each file parser crashed on the other's file | medium | Each parser checks its own array field and throws the clear "unknown file" error |
| `last_days` is never checked against the real API | medium | Open: added to A18, checked with a real host key |
| The earnings class `rate` is the listed price, not the earned rate | low | Renamed `listedRate`, documented |
| `assignMachine` could not give hours, so an assigned machine never counted | low | Optional typed GPU-hours (`hoursSource: "typed"`) |
| A wrong key and a missing right gave the same error | low | 401 from the provider answers `bad_key` |
| `check-dashes` fails on the untracked `web/AGENTS.md` (generated by `next dev`, AG's area) | low | For AG: delete it or add it to `.gitignore` |


### Gap review before code (2026-11-17)


| Finding                                                                                                                                                                                                                                                | Severity | Fix                                                                                                                               |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------- | --------------------------------------------------------------------------------------------------------------------------------- |
| **Switchboard, the oracle the whole index design stood on, shut down on 2026-09-25.** Its Crossbar and docs hosts no longer resolve. The earlier check that "closed" the oracle question read the examples repo and the package types and missed this. | high     | Own reporters with a quorum, public raw files and on-chain hashes (D-036). Spec 6.2, architecture 3.5 and 3.6, plan M1 rewritten. |
| A live crypto product named Clamp exists at `clamp.finance` (accounting for finance teams). The earlier search said no crypto project had the name.                                                                                                    | medium   | Proposal to keep the name for the hackathon with a non-colliding domain (D-037). The user decides.                                |
| zkTLS for every report is not affordable: the free plan allows 100 fetches a month, we would need about 20,000.                                                                                                                                        | info     | zkTLS only as a daily spot check, as a stretch goal (D-039).                                                                      |
| New market facts seen in search results: GPU compute futures have launched on a second regulated exchange, and a regulated prediction market now offers GPU compute forward curves for hedging.                                                        | medium   | Added to `research.md` section 2 as "verify before the pitch". The pitch must explain why small renters still cannot use them.    |


### Docs review (2026-11-17)


| Finding                                                                                                                                                                    | Fix                                                                                            |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| The idea doc said the bill is read in the browser and the key never reaches our server. A check showed the Vast.ai and RunPod APIs block browser calls from other origins. | Bills go through a stateless proxy or an invoice file (D-030). The app must say this plainly.  |
| The idea said "median with capacity weighting" without a rule. Raw capacity as weight would let Vast.ai alone decide the RTX 4090 index.                                   | Capacity tiers 0, 1, 2 (D-020).                                                                |
| A plain pool would keep a stale price on devnet, because nobody arbitrages it.                                                                                             | Re-centering to the index-implied fair value once per index update (D-024).                    |
| A weekly series cannot settle before the deadline unless it starts by 2026-11-21.                                                                                          | Hard dates in the plan, and a labeled short (daily) series (D-023).                            |
| The pool price near expiry could be picked off when the outcome is almost known.                                                                                           | Trading closes at `close_ts`, and the pool pauses when fair value leaves `[P_MIN, 1 - P_MIN]`. |


### Deep review of M0 and M1 (2026-11-18)

Checked: `anchor build`, 52 Rust tests, 60 SDK tests, 13 backend tests, clippy with `-D warnings`, rustfmt, TypeScript typecheck, dash check, IDL copy in sync. Spec 6.1 to 6.4, 12 and 13 compared rule by rule with `submit_report`, `set_class`, `init_index`, `initialize`, the source rules and the faucet: all match. Attacker pass over the index, the archive, the cron routes and the keys.


| Finding                                                                                                                                                                                                                                                                                                                      | Severity | Fix                                                                                                                                             |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| With exactly two fresh reports, the median per source is their average, so one wrong reporter moves every source halfway to its own number (bounded by the sanity bounds and the 10% step limit per update, but it can drift over many updates). With the schedules at :00, :05 and :10, most updates form from two reports. | medium   | Fixed (D-055): an update waits for every registered reporter, at most `REPORT_WAIT` (600 s). Test: one liar among three cannot move the median. |
| A report can carry a price without a raw hash, which leaves no public evidence for that price.                                                                                                                                                                                                                               | medium   | Fixed (D-055): `MissingRawHash`.                                                                                                                |
| The record step reads only the last 100 transactions per class (about 8 hours at 12 a hour). After a longer backend outage, history between is missing in Supabase (it stays on-chain).                                                                                                                                      | low      | Known issue. A backfill command can be added if it happens.                                                                                     |
| The SDK carries only the `clamp` IDL; the web faucet page will need the `test_usdc` IDL.                                                                                                                                                                                                                                     | low      | Add with the M2 SDK work.                                                                                                                       |
| The env table in `architecture.md` did not list the reporter variables.                                                                                                                                                                                                                                                      | low      | Fixed: `REPORTER_KEYPAIR`, `ARCHIVE_URL`.                                                                                                       |
| The public reporter bundle did not say which source commit it was built from.                                                                                                                                                                                                                                                | low      | Fixed: `publish-reporter.sh` puts the source commit in the commit message.                                                                      |


### Deep review of M2, part 1 (2026-11-18)

Checked: `anchor build`, 89 Rust tests, 74 SDK tests, 23 backend tests, clippy, rustfmt, TypeScript typecheck, dash check. Spec 5, 7, 8, 9, 11 and 14 compared rule by rule with `create_series`, `mint_pairs`, `merge_pairs`, `seed_series`, `buy`, `sell`, `settle_series`, `redeem`, `sweep_series`, `deposit`, `withdraw` and the valuation code: all match (rounding directions, fee split, re-centering once per update, pause outside `P_MIN`, close one twenty-fourth of the period before expiry, NAV refused past expiry until settled). Settlement is the same for any caller at any time: the sums at expiry are extrapolated before the next update and interpolated after it with the same rule (previous price, gap capped at `MAX_GAP`). Live on devnet: the crank created and seeded the first daily and weekly series, and a buy and a sell worked. Part 2 (2026-11-19): the front-running simulation is below. The first daily series expired at 16:30:18 UTC; the crank waited for it and in the same tick settled it (16:30:26, average $0.3636, UP value 0.5), swept it into the vault, created and seeded the next daily series (no gap). test-user-1 redeemed 14.333063 UP for 7.166531 tUSDC (rounded down). After that the old series holds 0 UP, 0 DOWN and 1 micro-USDC of dust (invariant 2 holds); the vault NAV is 2,000.229 tUSDC with a share price of 1.000114 (trade fees). M2 done-when met.


| Finding                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Severity | Fix                                                                                                                                                                                                                                  |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Ticks run at :00, :15, :30 and :45, but a series expires a few seconds after the tick that created it a period earlier. It was settled and replaced only at the next tick: about 15 minutes each day without a live daily series, and every later series started 15 minutes later.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | low      | Fixed: the crank waits (at most 120 s, chain clock) for a series that expires right after the tick (`expiryWait`, 3 tests). The tick call timeout in pg\_cron went from 60 s to 280 s (migration `20261118170000_tick_timeout.sql`). |
| `series buy` and `series sell` in the CLI read the side and the amount one position too far.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | low      | Fixed (CLI only, the program was right).                                                                                                                                                                                             |
| Deposit and withdraw have no fee and use the index fair value, so someone who sees a provider price before the on-chain update can deposit just before an update that raises the NAV and withdraw after it.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | medium   | Known issue. The gain is bounded by the vault's net UP or DOWN position, the 10% step limit per update and the idle USDC available for withdrawal. Measure it with the trade front-running simulation.                               |
| Front-running simulation (`tests/test_frontrun.rs`, the program's pool math, devnet numbers: daily band of plus or minus 10%, allocation 200 USDC of a 2,000 USDC NAV, fee 1%). An attacker who knows the next index move buys before the update and sells after the re-centering. Best attack, 1 hour into the period: a 1% move wins 0.27 USDC, 2% wins 1.39, 5% wins 10.27, and a full 10% step wins 78 (3.9% of NAV). 12 hours in: 0.04, 0.30, 2.49, 11.29. 22 hours in: under 0.20. The vault never loses more than allocation times the move of the fair value, and a fair value move under 2% (the round trip fee) is never profitable (asserted). Deposit before and withdraw after an update takes at most half of the NAV change, which is the vault's net position times the move of v (for example 100 UP net and a 0.05 move: 5 USDC change, 2.50 gain). The RTX 4090 index has not moved yet (27 updates at $0.3636). | medium   | Bounded and measured. The early daily series is the sensitive case: a narrow band makes v move fast. Levers for the M2 recalibration: a wider daily band, a lower step limit for the class (now 10%), a smaller allocation.          |
| Anyone can create and seed a series of any enabled class and kind (spec 13), so the vault can also fund H100 or monthly series that the crank does not manage.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | low      | By design (each series is capped at 10% of NAV). Revisit if a class index gets too thin.                                                                                                                                             |
| Deposit and withdraw fail while an active series is past expiry and not settled.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | low      | Anyone can settle. The web app can put `settle_series` in front of the deposit or withdraw in the same transaction (note for AG).                                                                                                    |


## Known issues and limits

- **fixed 2026-12-08 (Helius devnet RPC)**, was high: every read and trade went through the public devnet RPC, which answers 429 under load and on shared hosting IPs (`/stats` on Vercel; 13 concurrent trades from one IP all failed). Fix: a dedicated RPC URL in both Vercel projects (Wangsit section).
- **medium** (2026-12-07): ladder liquidity and user mUSDC come only from the pm-AMM team's devnet faucet, which has a shared daily cap ("daily cap, try again in 9 h" seen at ~17:30 WIB). If it stays capped, no ladder and no trades. Mitigation: claim early each day; ask the pm-AMM team for a larger allowance for the worker.


| Issue                                                                                                                                                                                      | Severity | Note                                                                                                                                                                                                                                                       |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The oracle is our own reporters. On devnet they are run by the team.                                                                                                                       | high     | Stated openly. Quorum, public raw files and on-chain hashes make every report checkable. Mainnet needs outside reporters with a bond or zkTLS proofs. Expect this question from judges (`hackathon.md` section 9).                                         |
| No user validation yet. Nobody has confirmed they would lock.                                                                                                                              | high     | No interviews or pilots in the hackathon (decided 2026-11-28): stated in the README limits |
| Scope is large for two people in 12 days                                                                                                                                                   | high     | Cut lines in `development-plan.md`                                                                                                                                                                                                                         |
| The program is upgradeable and the admin sets the reporter list                                                                                                                            | medium   | Stated in the README. Mainnet needs a timelock or a frozen program.                                                                                                                                                                                        |
| The Vast.ai median is biased upward (cheap offers get rented first)                                                                                                                        | medium   | The index level is not any one user's price. The app shows the user's rate next to the index.                                                                                                                                                              |
| H100 supply is thin (6 Vast.ai offers on 2026-11-17)                                                                                                                                       | medium   | RTX 4090 is the primary class                                                                                                                                                                                                                              |
| RunPod and Nosana are posted prices that move rarely. The RTX 4090 index has been the Nosana price ($0.3636) since launch, so every RTX 4090 series settles at UP 0.5 | medium | Fixed weights, median. H100 daily series added to the crank (D-061) for a settlement that moves. Index rule checked again on 2026-11-26 |
| Vault deposits and withdrawals can be timed around index updates (no fee)                                                                                                                  | medium   | Deep review M2: the gain is at most the NAV change of one update (net position times the move of v).                                                                                                                                                       |
| Traders who see an API price before the on-chain update can trade ahead of it                                                                                                              | medium   | Simulated in the M2 deep review. Bands widened (D-059): early in a daily series a 6.5% index jump now pays an attacker about 2% of the series allocation (was 9.4%), a full 10% step about 5% (was 39%). Still a cost of the design: stated in the README. |
| The band half widths are set against front-running, not yet from a statistical history (D-059: 20%, 20%, 25%)                                                                              | low      | 30 hours of a flat index on 2026-11-19. Check the spec's calibration rule again at 7 days (2026-11-26).                                                                                                                                                    |
| The legal status is not resolved                                                                                                                                                           | medium   | Devnet and test tokens only                                                                                                                                                                                                                                |
| The provider key passes through our proxy                                                                                                                                                  | low      | Read-only scope, never stored, invoice file as the other way                                                                                                                                                                                               |
| The name is shared with another crypto product                                                                                                                                             | low      | D-037                                                                                                                                                                                                                                                      |
| A trader can push the new series' pool up to just under the `roll_lock` price cap before a roll and sell back after | low | The owner overpays at most `ROLL_MAX_PREMIUM` (0.05 USDC) per claim; the trader pays two 1% fees. Deep review M3 to M6 |
| Anyone can call the bill and earnings proxy with their own key, so heavy use could hit the providers' rate limits for our server | low | Stateless, no key stored; the invoice file path works without the proxy |
| The reporter 2 dispatch token expires on 2027-02-16                                                                                                                                        | low      | Renew it in Vault (`build-and-deploy.md`, reporters table)                                                                                                                                                                                                 |
| The raw archive is controlled by the team: files cannot be changed without breaking their on-chain hash, but they can be deleted                                                           | low      | Stated in the README. Anyone can mirror the bucket.                                                                                                                                                                                                        |
| Program upgrade and admin keys are a hot keypair on Wangsit's laptop                                                                                                                       | low      | Devnet only. Stated in the README.                                                                                                                                                                                                                         |
| The record step sees only the last 100 transactions per class                                                                                                                              | low      | Deep review M1                                                                                                                                                                                                                                             |
| The raw archive grows about 40 MB a day with three reporters (measured 2026-11-18); the Supabase free plan has 1 GB of storage. The database itself grows under 1 MB a day (500 MB limit). | low      | Fixed in the M2 deep review: the tick prunes raw files older than 20 days once a day (their hashes stay on-chain), so the archive stays near 800 MB. The first files go around 2026-12-08. State it in the README.                                         |


## Devnet deployments


| Thing                                                                                                                                                                                                                                    | Address                                                                                                                                                                                                                                                                                                                                                                                                    | Date       |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| Program `clamp` (deep review fix of `roll_lock`; verifiable build of commit `858bc57` (program source as of `1a16536`), hash `6e926b1c9137cda843318d967a68bd19fb5119c36f961c1d1af9410ef42e0d1f`, deployed 2026-11-27, tx `5XcAqZuZ...`, `get-program-hash` matches, upgrade authority = deployer) | `wXKbfiz8yqTgGksXC5ZpN77CzXgW77ttcqHxnpqMrhC` |
| Earlier `clamp` build (M6, commit `7c8915c`, hash `24dcd469...`) | same address, replaced |
| Earlier `clamp` build (M3 stage 1, commit `9308740`, hash `60cd6e61...`) | same address, replaced |
| Earlier `clamp` build (M2 stage 4, commit `6773a9a`, hash `a6caee73...`) | same address, replaced |
| Earlier `clamp` build (M2 stage 3, commit `368e918`, hash `b5ead3d9...`)                                                                                                                                                                 | same address, replaced                                                                                                                                                                                                                                                                                                                                                                                     | 2026-11-18 |
| Vault (`init_vault` 2026-11-18; first deposits: test user 2 and the deployer, 1,000 tUSDC each from the faucet)                                                                                                                          | `8bCLgMS6Uj2y43dzBzHMxSZwMbg3xYzjpbDwJJif95LS`                                                                                                                                                                                                                                                                                                                                                             | 2026-11-18 |
| Earlier `clamp` build (M1 index with D-055, commit `188da50`, hash `08b4d170...`)                                                                                                                                                        | same address, replaced                                                                                                                                                                                                                                                                                                                                                                                     | 2026-11-18 |
| Earlier `clamp` build (M1 index before D-055, commit `677f254`, hash `0e65886c...`)                                                                                                                                                      | same address, replaced                                                                                                                                                                                                                                                                                                                                                                                     | 2026-11-18 |
| Earlier `clamp` build (empty M0 program, commit `6f0c0ef`, hash `c950400b...`)                                                                                                                                                           | same address, replaced                                                                                                                                                                                                                                                                                                                                                                                     | 2026-11-18 |
| Web app (Vercel project `clamp-web`, root `web`, deploys on every push to `main`, first deploy 2026-11-28) | https://clampgpu.vercel.app |
| Program `test-usdc` (faucet, verifiable build of commit `efafcfe`, hash `446337791a2755bb8d288a5ce732b1c1255ead6299cb54c6f6c913430d263ed1`, upgrade authority = deployer)                                                                | `5QZihvTBjqZkmbX2gFcQjqnNBBq1AB3W8nRD2VeVUZLP`                                                                                                                                                                                                                                                                                                                                                             | 2026-11-18 |
| tUSDC mint (6 decimals, mint authority = faucet PDA `HcnHqG55R4QGgixq6m8hWgB6oERnvVX7qzUDuxdZsx7X` since 2026-11-18, no freeze authority)                                                                                                | `7Cy32ram7nmVKVzty5Bw1Px3t9Dp2cTjXC1PmbEJdt4L`                                                                                                                                                                                                                                                                                                                                                             | 2026-11-18 |
| Treasury (tUSDC token account of the deployer)                                                                                                                                                                                           | `Hjfg7Qysrx2NaidVmiLxgmCUT6o9mfnbG8tCsrrJkvif`                                                                                                                                                                                                                                                                                                                                                             | 2026-11-18 |
| Config                                                                                                                                                                                                                                   | `7yFBESGPYcdomHUBCwgE33im7fGYdu4GqPCzoDLqKZk2`                                                                                                                                                                                                                                                                                                                                                             | 2026-11-18 |
| Class 1 RTX 4090: ClassConfig, IndexState                                                                                                                                                                                                | `DNu7f1q7gH6Je7DzBszCDouadGYfZnTUhYxsAhU5stpa`, `AALSnfuAPegBmMthTWJ8KEXFEbz8LcgdfDbw997j3sTq`                                                                                                                                                                                                                                                                                                             | 2026-11-18 |
| Class 2 H100: ClassConfig, IndexState                                                                                                                                                                                                    | `2ADhvfNd62U51EKMmPWFYNVRWbHjjxxed2S1wth3HaSW`, `8ZAzFLdgjjnhQzb7rHUy3ELsVqyrLqNxtKSjtZv6uH62`                                                                                                                                                                                                                                                                                                             | 2026-11-18 |
| Reporters (slot order)                                                                                                                                                                                                                   | class 1 and 2: worker `FxgwWh2iMLftA5PNTKCoXyDv9BN6JbERg16Qj4f8r2Bn` (Vercel), reporter 2 `2Yohxm6Yiip4Cync4kZpkXzS3iQ6CmEHeBedbRndQ7YQ` (GitHub Actions `wngstnr-code/clamp-reporter`, scheduled), reporter 3 `6sCG9nh9Z3pSGYQ38UTaiDTPDyh3x8eP4RLiMccQqU7` (Netlify `clamp-reporter`, scheduled); `min_reporters = 2` since 2026-11-18 15:15 UTC (all three ran on schedule in the 15:00 to 15:10 round) | 2026-11-18 |
| First index updates                                                                                                                                                                                                                      | RTX 4090 $0.3636 (tx `5v9i2za1...`), H100$2.71 (tx `e9hoHr6S...`), both checked with `pnpm verify`: every source matches its public raw file                                                                                                                                                                                                                                                               | 2026-11-18 |


## Repository

Not a git repo yet. No remote yet. Decide in M0 when the repo becomes public (it must be public before the deadline).

## Session log

### 2026-12-08 10:00 WIB, W3 live: first ladder on devnet (Wangsit)

- Cause of every `ladder:create` failure since 2026-12-07: the create transaction had a 400k compute limit, but `initialize_market` uses about 117k CU and `deposit_liquidity` about 453k CU (measured by simulation). Limit raised to 1.4M (`LADDER_CREATE_CU`, the pm-AMM SDK's own value for deposits; no priority fee, so no extra cost).
- First ladder created from this laptop with the worker key: 5 markets for 2026-12-08 ($2.60 to $2.68, seeds 9890 to 4768 bps, 200 mUSDC each), e.g. `FZbt5qriciNh2Uukw1HZCMTfX9E6pwKxFfAm8RaZeBZZ`. The deployed tick still has the 400k limit until the fix is pushed; it skips today's day since all 5 markets exist, but tomorrow's ladder needs the push.
- Backend tests: 4 test files failed locally on Node 24.1 (`@pm-amm/sdk` imports `BN` by name from the CommonJS `@anchor-lang/core`). Fixed for tests with `backend/vitest.config.ts` (inline `@pm-amm/sdk`): 59 passed. The same error breaks `pnpm --filter @clamp/backend ladder` and `tick` under `tsx` on this laptop; the Vercel build bundles and is not affected. Workaround used: esbuild bundle of `src/cli.ts`.
- Web trade tested with the web's own `ladderSwap` from a script (wallet `test-user-1`, market $2.66): **with the web's 400k compute limit the buy fails** (`swap` alone used over 352k CU, plus the token account creates). With 1.4M both worked on devnet: buy 5 mUSDC for 6.94 YES (`4XoFvsv4A8WKoTpaJbcLD5U46TqHpfcxekPXbL1tYvwa4Vry6ZdFG8Z6jwT4JopNBDDLRMFyLxemR7V7r7rprcNb`), sell 3.47 YES for 2.41 mUSDC (`5ULvatF3XpMf5wAzCsdjNh4r2s1QpjtVP4sDHrm1pg9s4QbCsFUZZRu2Gg8NBF6my9JBun3bqvuERFhQVLfabP1L`). SDK quotes checked against them: 6.90 and 2.39, slightly under, so the 3% slippage margin holds. Fixed by Wangsit in AG's area (user's choice, deadline): `web/src/lib/pm-amm.ts` `send` now sets 1.4M. `test-user-1` (`H9n83SRkhNkdMGnbsiY2BLxjn5VhqpbRhqwdvPZu8p6a`) is a team wallet: add it to `TEAM_WALLETS`.
- `TEAM_WALLETS` set in Vercel production (deployer, reporters 2 and 3, test users 1 and 2): `/stats` shows `excludedWallets: 6`. The team's browser wallets are not in it yet. A redeploy of the same commit is skipped by the Ignored Build Step, and a CLI deploy uploads 260 MB: change env together with a backend commit.
- W4 tested on devnet with two 5 minute test markets of `test-user-1` (names not in the ladder format): **the pm-AMM refuses `withdraw_liquidity` after resolution** (`MarketAlreadyResolved`, 0x1770), so the W4 code would have failed every tick. Fixed: after `resolve_market` the worker calls `claim_lp_residuals` (pays the LP share as YES and NO), then `claim_winnings` (winning side to mUSDC, losing side burned). LP shares stay after the claim, so "done" is read from the LP checkpoints (`lpResidualsPending`, 3 tests). Test markets `EwQA4rcYrupRP5pL1CjpZH55Gcooe5s1dp4eXZzFVETe` and `8RufaxcqFgtFhSo2BKyKsE728T4DhNHf5YGX2UhJXbA1`: resolve, residuals and claim all passed, 1 mUSDC back. Spec 16, architecture and README updated.
- Review of AG's web code for A1 to A4 (`price-markets.tsx`, `market-forecast.tsx`, `ladder-positions.tsx`, `landing/traction.tsx`, `lib/pm-amm.ts`): matches spec 16 (strictly above, close one hour before expiry, claim burns the losing side). One risk found: quotes use the reserves of the last accrual, and on a quiet market they drift (measured 2.9% after about one hour on the $2.60 market, the web accepts 3%). Fix: every tick accrues each open ladder market (`accrue`, at most once per market per tick, not in its last minute).
- `send.accrue` and `send.resolveMarket` of the pm-AMM SDK set 400k CU, but that accrue used 553,610 CU (`PmkZC3d6BGxJXnUjctMFY13px6ynqvnXSGZi6RZebWxWQQm2QmgN1FdSAWxutycxrjUrUAVE1SNdwmxcQkQPiB1`), and resolving accrues too, so tonight's resolve would likely have failed. The worker now builds both instructions itself with the 1.4M limit.
- D-064 approved by Wangsit (2026-12-08).
- Browser trade tested from Wangsit's Phantom on the live site (Claude in Chrome, Wangsit approved in the wallet): faucet 1,000 mUSDC, buy 5 mUSDC Yes on $2.64 (`2FJvBpRhjT4Jz7fVYzc5XaXgS7HpRwJ3xzMwGkvnRKA8u4xDzPzLtyRbZzdr8ahS8S2xiuAqe2Mr9DmdJsHWo2Ss`), price moved 0.87 to 0.88. That swap used 707,908 CU, so the old 400k web limit failed every buy. Wangsit's wallet `HnQ9uT65N4yGURFQHEr4871LLMXLiXtAiUM8oEqTHout` added to `TEAM_WALLETS`. AG's browser wallet is not in it yet.
- Web fix (AG's area, Wangsit with the user's yes): the trade panel kept showing 0 mUSDC and "Not enough mUSDC" after a faucet claim until a reload; it now follows the wallet's mUSDC account.
- Local backend commands (`tick`, `ladder`, `series`, ...) now run through `backend/scripts/run.mjs`, which bundles the entry with esbuild first (the `BN` import that broke `tsx`). Same command names as before.
- Load test (team decision: 13 generated wallets, trades shown apart as test wallets, `backend/src/test-wallets.ts`; keys in `~/.config/solana/clamp/load/`, each funded with 0.05 SOL from the deployer and 20 mUSDC from `test-user-1`, never from the shared pm-AMM faucet): 13 concurrent buys through the web's `ladderSwap` from one laptop, **0 of 13 passed**, all from the public devnet RPC (429 on `getProgramAccounts`, then no blockhash); the sells likewise. A run with 2 s between wallets stopped on 429 too. The programs and the trade code were never the limit. At the same time `/stats` on Vercel answered 429 (shared hosting IPs). `/stats` now serves its last good answer with `stale: true` when the RPC refuses.
- **Next: a dedicated devnet RPC** (free tier of Helius, QuickNode or Alchemy), made by the user: `SOLANA_RPC_URL` in Vercel `clamp-backend`, `NEXT_PUBLIC_SOLANA_RPC_URL` in `clamp-web` (visible in the browser: restrict the key to the site's domain). Then redeploy both and run the 13 wallet test again.
- Dedicated RPC live (Helius devnet, set by Wangsit in both Vercel projects): `/health` shows `rpcHost: devnet.helius-rpc.com`, and the live `/markets` sends every request to Helius (checked in Chrome). Load test again through Helius, 13 wallets at once: **buy 12 of 13, sell 12 of 13**, about 2.6 to 3.4 s each, and no trade shown as failed that had landed. The one failure in each run was `SlippageExceeded` (several wallets on one market in the same second, price moved over 3%), the program's protection working. The first run on the public RPC had shown 0 of 13 on screen while 16 trades had landed (429 while confirming), which would have led users to buy twice. Fixed in the web (AG's area, user's yes): `send` now adds the on-chain error to its message and `plainTxError` maps pm-AMM 6005 and 6007 (also as 0x1775, 0x1777 from a preflight) to "The price moved before your trade landed. Nothing was spent. Try again."
- S2 drafted: README top rewritten in the ticket order (who it is for, what you can do, proof checkable on-chain, why Solana, why the pm-AMM), a new section "Built during the Solana Perps and Prediction Markets hackathon" (from 7 December), Helius in the tech stack, limits updated (few outside users, trustless resolver designed not built). Form text in `docs/submission-perps.md`. Numbers as of 8 December: 3,790 index updates since 18 November, 37 settled series (16 H100 daily). Needs AG's review (ticket #20).
- Idea strengthened for an AI judge (Dev3pack lesson: Noah AI scored the idea and product first): README "For judges" table mapping each criterion to its evidence, "The problem and why now" with sourced facts (Akash report, CME compute futures from 5 October 2026, 730 GPU-hours and a broker per contract), "The idea" with what makes it different and the fee model from the spec, roadmap with the price markets. Fixed a stale claim: the README said nothing existed for GPU hours, but regulated compute futures launched in October (for large buyers only). Same text in `docs/submission-perps.md`. Note: W3 named a `pm_markets` table, none was made: ladder markets are read on-chain by authority and name (README "Finding markets").
- Still open: W4 on the real ladder on Wed 9 Dec after the 00:16 settlement (needs the deployed tick).

### 2026-12-07 18:30 WIB, W5 and W6 (AG, in Wangsit's area)

- `/stats` from chain data, tested by unit tests and on 4 real pm-AMM swaps of other markets. The public devnet RPC answered 429 to batched `getParsedTransactions`, so the route reads transactions one by one and keeps them per signature.
- README technical sections and the video script. W7 assessed, not built (see the Wangsit section).

### 2026-12-07 18:00 WIB, W4 code (AG, in Wangsit's area)

- Resolve, withdraw and reclaim of settled ladder markets in the tick, unit tests only (backend 54 passed, typecheck passes). Assumption to test live: the pm-AMM accepts `withdraw_liquidity` after resolution (its docs say residual claims work after resolution; withdraw is not stated). If it refuses, the log shows `ladder:withdraw` failing every tick and the order must change to withdraw before resolve.

### 2026-12-07 17:40 WIB, W3 code (AG, in Wangsit's area)

- Ladder step in the worker tick, tested by unit tests only. The live run is blocked by the missing worker key on this laptop and by the pm-AMM faucet daily cap. Risk: the faucet cap is shared by every pm-AMM user, so liquidity and user mUSDC both depend on it (Known issues).

### 2026-12-07 17:10 WIB, A1 to A3 of the perps plan (AG)

- Web: ladder, trade panel, forecast and positions for the pm-AMM markets, following `clamp.pen` section 12 (Mint and Merge tabs of the shared trade panel left out, the design hides them too). "Check the proof" on a lost market links to the settled H100 series list, because a ladder market does not store its series address.
- SDK (Wangsit's area, small): `LADDER_AUTHORITY` (the worker key `FxgwWh2i...r2Bn`, as spec 16 says) and a re-export of `PROTOCOL_DAO`. Wangsit: if W3 uses another key as market authority, change `LADDER_AUTHORITY` with it.
- Checked: `/markets`, `/prices/h100` and `/positions` render with real chain reads (empty ladder), `next build` passes. A real trade from a browser wallet waits for the first ladder (W3).

### 2026-12-07 16:30 WIB, W1 and W2 of the perps plan (AG, in Wangsit's area)

- W1: calibration from Supabase (15 settled H100 daily series): settled average minus series center RMS $0.044 (1.65%), minus index at start RMS $0.086. Spec section 16 written, architecture and D-064 updated. D-064 still proposed.
- W2: SDK `pm-amm` module (ladder strikes, seed price, sigma by time left, resolution, names, implied forecast, devnet-only reader, quotes with the 2% fee). The sell quote follows the pm-AMM curve (`y - x = L u`), not the pm-AMM app's mirror shortcut. `pnpm test:sdk` 137 passed, build and typecheck pass, web typecheck passes, `/markets` renders.
- `pnpm add` in the SDK changed peer hashes in the lockfile and left the web's wallet adapter links broken until `pnpm install`. Run `pnpm install` after pulling.

### 2026-11-29 10:55 WIB, issue #6 items 1 to 6: fresh index, live balance, chart labels, phone layouts (AG)

- The Supabase reads in `web/src/lib/index-data.ts` use `cache: "no-store"` instead of `revalidate: 60`, so the first visit after a quiet hour no longer shows an index history hours old.
- Both catches call `unstable_rethrow`, so Next sees the dynamic fetch instead of the catch swallowing it and prerendering empty data. `/prices` is now rendered per request (was ISR 1 min), like `/prices/[class]`.
- Checked: `pnpm build` (no read errors in the log), `/prices/rtx-4090` in the dev server shows the newest update.
- Item 2: the navbar tUSDC chip subscribes with `onAccountChange` to the wallet's tUSDC account and re-reads the balance on every change, so it follows a lock, trade, vault deposit or faucet claim (also the first claim that creates the account). Checked: `tsc`, `pnpm build`, an `onAccountChange` subscription on public devnet delivers notifications (Clock sysvar, 31 in 8 s). Not tried with a real wallet transaction yet.
- Item 3: `step-chart.tsx` measures the time axis and keeps a round time only when it clears the start and "now" labels by 16 px; below 360 px the start and end labels shorten (`03:45`, `now`). Checked at 390 and 1440 px, day and week view: no overlap.
- Item 4: the four stat boxes of a lock card in Positions are one column of label and value rows below 640 px (smaller value font). Not seen in a browser: it needs a wallet with a lock.
- Item 5: Proof shows one block per row below 640 px (label and Match mark, then "Your browser" and "On-chain"), the table from 640 px. Checked at 390 px: no side scroll.
- Item 6: `/prices` shows one card per provider below 640 px (status and the price per class), the table from 640 px. Checked at 390 and 1440 px.
- Seen while checking: at 390 px the index chart plot is only about 125 px wide (price axis 56 px and value tags 92 px take the rest). Not in #6; left as is.

### 2026-11-29 10:35 WIB, M7: README, demo video, faucet fix (Wangsit)

- Faucet: the wallet only signs the claim and the app sends it through its own devnet RPC (`a3600c3`), so a wallet left on mainnet no longer hangs on "Waiting for your wallet". A failed send shows how to put the wallet on devnet.
- Review of AG's latest web work (`04b9bfe`): issue #4 and #5 items fixed and closed (index pages moved to `/prices`, landing back on `/`). Two small notes not filed yet: the Proof comparison table is cut at 390 px with no swipe hint, and the navbar tUSDC chip does not refresh after a lock.
- Demo video (not in git, `video/`): screen captures of the production build on the laptop with a devnet test wallet (`test-user-1`, key read from disk, never shown), ElevenLabs voice, Remotion. Real devnet actions made for it: three Bill Locks on RTX 4090 weekly seq 1 from the web app (about 5 tUSDC each, last tx `3tTLW6ss...`), 1 devnet SOL to test user 1 and 0.5 devnet SOL to Wangsit's Phantom from the deployer.
- Checks for the README: 111 Rust tests, 120 SDK tests, 47 backend tests pass; `verifySettlement` gives 18 of 18 settled series match (21 series, 3 open).
- README written (judge-facing: overview, problem, solution, diagrams, security, verify command, deployments, onchain proof, try it, before and during, limits, stack, setup). Banner in `docs/assets/clamp-banner.png`.

### 2026-11-29 02:05 WIB, issue #4 code items (AG)

- Provider tiles hide the letter badge below 640 px, so the name no longer runs under the check mark at 390 px.
- Phone nav wraps its links instead of a hidden side scroll, so Positions is always visible.
- `/lock` redirects to `/lock/bill`.
- `WalletProvider` gets one stable `wallets` array (was a new `[]` each render), the likely cause of the `MaxListenersExceededWarning`; not confirmed with a wallet extension.
- Checked: `tsc`, `pnpm build`, check-dashes, `/lock/bill` at 390 px in the browser. Still open in #4: the square logo PNG and the 3:1 banner for the submit form.

### 2026-11-29 01:49 WIB, positions, proof and faucet follow pen.dev (AG)

- Positions (9 · Positions): the page head carries "Worth now" on the right; each lock is a wide card with a status tag (Locked, Settling, Settled), Holds, Paid, Worth now and Ends, the auto-roll Switch, the outcome table (all, half or none of the held claims by where the average ends) and "Close the lock", which first opens a review (sell or redeem, price now, fee, "You receive, at least") before the transaction, or a warning when the lock cannot close yet. Claims table and vault row use the design type; Redeem is a pill button.
- Proof (10 · Proof): full-width result card, full-width comparison table, then the math beside the series card; the formula highlights its two results; a mismatch offers "Report on GitHub" prefilled with the series and the numbers.
- Faucet (11 · Faucet): 480 px side column, design type sizes, the white wallet chip, pill buttons, the yellow warning for "no SOL", and a single "Next claim in" line after a claim.
- Headers of the three pages are tighter like the other pages. Checked: `tsc`, check-dashes. Not tried in a browser.

### 2026-11-29 01:31 WIB, vault notes from issue #5 (AG)

- Vault previews round down like the program: withdraw 100 shares at 1.000256 shows 100.02 tUSDC (was 100.03), deposit 100 tUSDC shows 99.9744 shares; the withdraw button label too.
- "Where the money sits" at phone width: the small note hides below 640 px and the number columns narrow, so series names no longer wrap word by word.
- Checked: `tsc`, check-dashes, the rounding helper on sample values. Not tried in a browser.

### 2026-11-29 01:26 WIB, issue #5 fixed (AG)

- The index pages moved from `/index` to `/prices` (and `/prices/[class]`): a route named `index` wrote the same `index.html` as the home page in `next build`, so the live site showed the wrong page on `/` or `/index`. All 10 links updated, nav label stays "Index", `/index` and `/index/:class` redirect (308) to the new paths. `architecture.md` lists the new route.
- `/prices/9` (no such class) now answers a real 404: the overview page and its loading screen moved into the route group `prices/(overview)`, so the detail page no longer streams a 200 before `notFound()` (and no longer shows the overview skeleton).
- GitHub repo linked from the landing nav and the footer. Market table: the series column stays in view and a swipe hint shows on phones. Vault text: fees, index moves and settlement move the share price. Market buy starts at 10 tUSDC. Proof page shows the date on start and expiry.
- Checked on a local production build with curl: `/` landing, `/prices` index, both class pages 200, `/prices/9` 404, `/index` 308. `tsc`, check-dashes. Not checked on Vercel yet.

### 2026-11-29 01:17 WIB, vault follows pen.dev (AG)

- Vault deposit and withdraw panel follows pen.dev (8 · Vault): 480 px column, thin ring instead of a shadow, label and balance inside the grey amount box, the note inside the card, the yellow Warning of the design system for "free now" and "waiting for settlement", and the centred "No deposit yet" card with a "Make a deposit" button that focuses the amount. The panel keeps its earlier, smaller type (AG's call); the page type (stat values 26 px, table rows 17 px) follows pen.dev. Spacing is tighter like the lock and index pages.
- The hero's "Watch the demo" button stays white on hover (new `secondary-white` button variant).
- Checked: `tsc`, check-dashes. Not tried in a browser.

### 2026-11-29 00:56 WIB, index charts as step lines (AG)

- Index detail page: the bars became a step line (pen.dev "Index · Chart options", option B), `web/src/components/step-chart.tsx`. Over 24 hours each step is one accepted update; over 7 days each step is one hour, the time-weighted average of that hour as settlement counts it. It tags the current value on the right, draws the band of the open weekly series (else daily) as dotted lines, fades the area, breaks the line after 2 hours without an update, and shows a crosshair tooltip. `readOpenSeries` now also reads `lower` and `upper` from the Supabase `series` table.
- Index overview cards: a small step line with the same hover (option C, designed in pen.dev for this), `step-spark.tsx`. The old `Bars` chart and `bucket` helper are removed: their bars did not start at zero, which made small moves look large. The card button stays beside the text; the page is tighter like the lock pages; the card buttons turn blue on hover.
- App nav: back in the page flow (no hiding on scroll, AG's call); the links now share the space between the logo and the wallet so a connected wallet cannot overlap them; the tUSDC balance shows from 1280 px.
- Checked: `tsc`, `next build`, check-dashes. Not tried in a browser.

### 2026-11-29 00:04 WIB, input labels, one-screen connect step, wallet modal (AG)

- Inputs: every field has its label above the grey box (lock pages, Market trade panel, Vault). The two connect cards are selectable (radio mark, the other card dimmed) and share one height. The app nav hides on scroll down and comes back on scroll up.
- The connect step is tighter (header, progress, card padding, dropzone 200 px) so the title and both cards fit a 1440x900 screen. Every clickable control shows the pointer cursor (Tailwind 4 gives buttons the arrow).
- Wallet modal: designed in pen.dev (1 · Foundations, Design System v1, section "Wallet modal", three states) and built as `web/src/components/wallet-modal.tsx`. It fills the adapter's `WalletModalContext`, so the nav button and every "Connect wallet" button open it. It lists only the wallets found in the browser, with the logo each wallet provides; install links (Phantom, Solflare, Backpack, letter marks) show only when there is none.
- Checked: `tsc`, check-dashes. Not tried in a browser (AG's call for this stretch).

### 2026-11-28 23:47 WIB, M6 done-when met: a lock rolled on its own (Wangsit)

- RTX 4090 daily seq 9 expired at 23:45:31 WIB and settled by the crank at avg $0.3518, UP 0.449758. Seq 10 (`9aa33agCoPgUDLqJWh4qr7vShN2byfkudzPSDnW7pSUr`, band $0.2841 to $0.4261) was created and seeded in the same tick.
- The roll step rolled test user 1's auto-roll lock `8s8WQq8M...` (crank log `crank:roll`, tx `3RYNybARSUmdEe5mtxLwxvJaegUHy3UZUUPYsXTZLbDApKuw53pzxtyMPzeJ3Dfk2wYy3it6oEbQo5C6ZzvB4yHN`): 10.826215 UP redeemed for about 4.869 tUSDC, the new lock `8RcRiYPF9QRh8CT2nGRPRZWypkptdVHpZeRqLMs5GcQm` holds 0.568132 UP (4 hours x band width 0.142, D-063) for 0.273896 tUSDC, the rest went back to the owner, `hours` 4 and auto-roll on kept. **M6 done-when met.**


### 2026-11-28 late, web app live and repo About (Wangsit)

- Vercel project `clamp-web` created through the Vercel API (Next.js, root directory `web`, connected to the GitHub repo), the two public Supabase env vars added, the first production deploy built from GitHub `main`. Alias https://clampgpu.vercel.app. All pages answer 200 (`/proof` needs a series address).
- GitHub About: description, website https://clampgpu.vercel.app (was the backend URL) and topics.


### 2026-11-28 23:40 WIB, lock pages follow the pen.dev design (AG)

- Reference for the web app is the pen.dev design file (`clamp-design/clamp.pen`, boards 6 Bill Lock and 7 Revenue Lock). The lock pages were changed back to it: "Connect a provider" card (provider tiles with a mark, key field with Show, blue privacy note, primary button) next to an "Or drop a bill file" card with the large dropzone; review header with the provider and the read time; editable "GPU hours until the series ends"; right column 500 px; auto-roll as the design system Switch (also in Positions).
- Kept apart from the design, for product reasons (to bring into pen.dev later): bill files are JSON only (no CSV or PDF parser in the SDK); raw files ask for their first and last day; rentals without a GPU name count only when the user names the class; typed numbers stay as a fallback (an "Or type the numbers" section on Bill Lock, the second card on Revenue Lock); Revenue Lock reads Nosana (works) and shows Vast.ai host keys as coming later (A18); the progress bar replaces the step pills (AG's UX call, 2026-11-28).
- Edited hours size the lock through `lockSizeFromBill` as an equivalent bill, so claims = hours_rest * W / f and the stored full-period hours follow (checked: doubling the hours doubles the claims, 22 to 45 h per period).
- Checked at 1440 px and 375 px (no horizontal scroll), typed flow and Nosana flow to review. `tsc`, check-dashes. Earlier timestamps in this log were corrected to the commit times.

### 2026-11-28 23:15 WIB, proof check, Nosana earnings, bill files (AG)

- Proof page uses `verifySettlement` (same steps as `settle_series`, plus the start snapshot as a fourth check). Checked on the newest and the oldest settled devnet series: 4 of 4 match. `history_gone` and `not_settled` get a plain message.
- Revenue Lock reads Nosana host earnings from a node address (`getNosanaEarnings`, no key): checked with a real public node (RTX 4090, 68.9 GPU-hours in 30 days) through to the review step. Failed jobs and a cut-off history are shown as such.
- Found: `GET https://api.nosana.com/api/markets/` sends no `Access-Control-Allow-Origin` (the jobs list does), so the SDK comment "the API allows browser origins" holds only for jobs. The web app passes `fetchJson` and reads the markets list through its own route `web/src/app/api/nosana-markets/route.ts` (public data, cached 1 h). The SDK is unchanged; Wangsit may want to fix the comment.
- Bill Lock accepts a bill file (`parseBillFile`, in the browser only). A raw provider file asks for its first and last day; lines without a GPU name count only when the user ticks them. Checked with a non-JSON file (clear error) and a raw Vast.ai charges array.
- Checked: `tsc`, `next build`, check-dashes.

### 2026-11-28 23:06 WIB, lock pages use the lock instructions (AG, issue #3)

- `web/src/lib/market-tx.ts`: `openLock`, `closeLock` (rent payer from the lock), `withdrawLockClaims`, `setAutoRoll`, account lists as `backend/src/series-cli.ts`.
- Bill Lock and Revenue Lock call `open_lock` (claims go to the lock's escrow), sized with `lockSizeFromBill` (stored hours = a full period, D-063), `ref_rate` = the user's rate, an auto-roll checkbox. The "not live yet" notes are gone.
- Bill Lock reads the bill with a read-only Vast.ai or RunPod key through `POST /bill/{provider}` (`NEXT_PUBLIC_BACKEND_URL`, default the live backend), parsed with `parseVastBill` / `parseRunpodBill`. Ended instances without a GPU name count only when the user ticks "count them as 1x <class>". The key is cleared after a read. Typed numbers stay as the fallback. Revenue Lock stays typed (A18).
- Positions lists the wallet's locks (`getLocks`, `lockValueNow`) with close (sell 1% slippage, redeem exact), move claims to wallet, and the auto-roll switch. Lock value counts in "Worth now".
- Checked: `tsc`, `next build`, check-dashes; the four transactions simulated on devnet from the same code with an unsigned wallet: `open_lock`, `set_auto_roll`, `withdraw_lock_claims` OK, `close_lock` refused with `LockWaitsForSettlement` as expected (the UI disables close then). Bad key gives a clear error through the live proxy. No horizontal scroll at 375 px. Not done: a signed transaction from a real wallet, `verifySettlement` on the proof page, `parseBillFile`.

### 2026-11-28 15:35 WIB, M3 done-when met with a real bill (Wangsit)

- The Vast.ai instance was destroyed at 15:29 WIB (Instances (0), credit $4.54: the test cost about $0.46).
- After the destroy, Vast.ai no longer lists the instance, so the bill line had no GPU and was `unassigned`, as designed. The CLI got `--gpu "RTX 4090" --gpus 1` (the user names the GPU, `assignLine`). Most real bills come from destroyed instances, so the web app needs this step too (told AG in issue #3).
- `series lock-from-bill 1 1 1 0 --days 1 --gpu "RTX 4090" --gpus 1`: the final bill read with the read-only key gave 1.03 GPU-hours of RTX 4090, $0.426 GPU cost, rate $0.4136 per hour (index $0.3518). Sized for the RTX 4090 weekly seq 1: 1.048622 UP for 0.454818 tUSDC, 7 hours per period, `ref_rate` $0.4136 on-chain. Lock `HV9Tbpzf8ankUzsjepVx7f1HmYXrR5FSvm4sYYVzu4p2`, tx `2BWB2cWb...`.
- `series lock-close 1 1 1 0`: paid 0.445765 tUSDC (equal to the `lockValueNow` quote), tx `2Am8e9KP...`, the lock account is gone. **M3 done-when met.**


### 2026-11-28 15:10 WIB, A8 closed (Wangsit)

- Runpod key `clamp-readonly` (Developer API: Pods Read, Billing Read; nothing else; expires 2026-12-30) in `~/.config/solana/clamp/runpod-readonly.key` (mode 600, never printed). Both endpoints answer 200, the live proxy `POST /bill/runpod` too. No pod was rented, so the bill is empty.

### 2026-11-28 15:00 WIB, verify from a clean clone of the public repo (Wangsit)

Clone of `https://github.com/wngstnr-code/clamp` at `18c6ddded3eecf773d5d3074d68e3bd48b7062d5` in a fresh folder under `$HOME`, then `solana-verify verify-from-repo --current-dir -u devnet --program-id wXKbfiz8yqTgGksXC5ZpN77CzXgW77ttcqHxnpqMrhC https://github.com/wngstnr-code/clamp --commit-hash 18c6ddded3eecf773d5d3074d68e3bd48b7062d5 --library-name clamp -b solanafoundation/solana-verifiable-build:4.3.0`, the on-chain upload declined. Output:

```
Executable Program Hash from repo: 6e926b1c9137cda843318d967a68bd19fb5119c36f961c1d1af9410ef42e0d1f
On-chain Program Hash: 6e926b1c9137cda843318d967a68bd19fb5119c36f961c1d1af9410ef42e0d1f
Program hash matches ✅
```

Without `--current-dir` the tool clones into `/tmp`, which Colima does not mount, and the build fails with "chdir ... no such file or directory". Run this again on the final commit before submitting if the program changes.


### 2026-11-28 14:40 WIB, A6 closed with a real Vast.ai bill (Wangsit)

- Wangsit topped up $5 on Vast.ai by card (auto top-up got switched on by the card and could not be turned off in the UI: the card is removed after the demo), rented 1x RTX 4090 on demand (instance 62985105, Korea, about $0.455/h, started 14:29 WIB, destroy at about 15:29 WIB) and made a key `clamp-readonly` with only Instances Read and Billing/Earning Read, stored in `~/.config/solana/clamp/vast-readonly.key` (mode 600, never printed).
- `vastBill` from the laptop and the live proxy both read the charges and the instance: 1 line, RTX 4090 x 1, class 1. A6 closed.
- Next: after the destroy, size a lock from this bill and open and close it on devnet (M3 done-when).


### 2026-11-27 23:50 WIB, M6 done-when set up (Wangsit)

- RTX 4090 daily seq 8 settled at UP 0.437322 by the crank (the RTX 4090 index moves now). Seq 9 (`WPwjQfu4...`) created and seeded on time.
- Test user 1 opened an auto-roll lock in seq 9 with the CLI (`series lock-open 1 0 9 0 5 4 --auto`, new flag): lock `8s8WQq8MQ1LTxuhR4srVYL37p2ymxfNJs1GxrfWr3wHn`, 10.826215 UP for 5 tUSDC, 4 hours per period (tx `31A8u7Et...`).
- Expected: the tick after seq 9 expires (2026-11-28 16:45 UTC, 23:45 WIB) settles it, creates and seeds seq 10, then rolls this lock into seq 10 (M6 done-when). Check with `pnpm --filter @clamp/backend series locks` and the `crank:roll:` rows of `crank_runs`.


### 2026-11-27, M6 Wangsit part (Wangsit, during the hackathon)

- `roll_lock` (`lock_flow.rs`): redeems a settled auto-roll lock, buys `hours * W_new` claims of the same side in the current series of the same class and kind with at most the payout, paid straight from the old series' collateral, gives the rest to the owner, closes the old lock. Rules not set before are in D-063 (approved the same night): price cap `ROLL_MAX_PREMIUM` 0.05 USDC over fair value, adding to an existing lock, `NothingToRoll` for a payout or hours of 0, and `hours` stored per full period. About 101,000 CU. `execute_buy` takes the payer's signer seeds and the event user. `close_lock` closes an empty escrow before `close_ts` without a sale.
- 6 new LiteSVM tests (32 in `test_series.rs`): a roll by a stranger with the rent and USDC accounted, a short payout spent fully, adding to an existing lock, refusals (auto-roll off, not settled, other kind, wrong mint, wrong rent payer, 0 hours), a pool pushed above fair value refused then allowed after the price comes back, claims settled at 0.
- Crank: `planRolls` (pure, 4 tests, 47 backend tests) and the roll step after settle, create and seed, on fresh state.
- SDK: `verifySettlement` (5 tests): run against devnet, **14 of 14 settled series match**, the start snapshots too. `getNosanaEarnings` (4 tests), read live on a public node (94 finished jobs in 7 days, an RTX 3090 node, so unassigned). The Nosana API changed since 2026-11-17: `state` is now `COMPLETED`, pages are at most 50, and browsers may call it. `lockSizeFromBill`: the size straight from a bill, so a small bill in a daily series is no longer rounded to 0 hours. The earnings class field is `rate` with `hoursSource` (replaces `listedRate`). README for the SDK, its example run against devnet. 118 SDK tests.
- Deployed the same night: verifiable build of `7c8915c`, hash `24dcd469...97ff` matches on devnet. Then the backend push turns the roll step on.
- Next: the real tests in one batch (Vast.ai bill A6, Runpod A8, host earnings A18, a lock rolled on devnet by the tick), then M7.
- Deep review of M3 to M6 the same night: findings and fixes in "Review notes". The `roll_lock` fix is deployed (hash `6e926b1c...`).


### 2026-11-27, M5 Wangsit part: host earnings reader (Wangsit, during the hackathon)

- `POST /earnings/vast` in `backend/src/bill-proxy.ts` and the parser `packages/sdk/src/earnings.ts`, shapes from the Vast.ai API reference (show-earnings, show-machines, show-user) read on 2026-11-27. The earnings answer of Vast.ai also carries the host's name, email, address, tax data and balance: the proxy passes on `per_machine` only, and a test checks that none of it, nor the machine IP, leaves the proxy.
- Vast.ai gives earnings in dollars only. GPU-hours are estimated from the machine's listed price per GPU-hour and marked as an estimate; without a price the owner types the hours (allowed by the M5 done-when). The fields `gpu_name`, `num_gpus`, `listed_gpu_cost` are not in the published machines schema, so they are read only when present.
- Key scopes for an owner: `billing_read` (earnings), plus `user_read` to find the user id (or the owner types it), plus `machine_read` for the GPU of each machine. To check with a real host key (new assumption A18).
- 5 parser tests (102 in the SDK), 5 proxy tests (39 in the backend). Not deployed until pushed.
- Contract change for AG: new route and SDK functions (`architecture.md` section 5 and the SDK list).


### 2026-11-27, M4 Wangsit part: vault checks (Wangsit, during the hackathon)

- The vault instructions (`deposit`, `withdraw`, the allocation cap, the active series checks) were already in the program since M2. M4 added the missing tests, no program change, no redeploy.
- 5 new LiteSVM tests (26 in `test_series.rs`): two depositors through a series with trades and a lock, settle, sweep, both withdraw at the same price per share (1.000730 and 1.000731); withdrawals wait for idle USDC (`NotEnoughIdle`) until the sweep; the NAV refuses missing, swapped, wrong-index or repeated series accounts (`ActiveSeriesMismatch`); a donation attack after a 10 USDC first deposit costs the attacker about 999 USDC while the next depositor loses 0.33 of 500 USDC to rounding; dust deposits and empty withdrawals are refused.
- Devnet check of the done-when: the two depositors of the devnet vault (test user 2 and the deployer, deposits from 2026-11-18, before the hackathon) each withdrew 10 shares now and each got 10.001305 tUSDC (tx `2r6NGo1F...` and `4DU1HGF4...`), share price 1.00013 after the series and sweeps since then. CLI `series withdraw` added.
- Not covered by a test: `ActiveListFull` (8 active series need more classes than the test setup has). It is one `require!` in `seed_series`.
- Next: the M3 real bill test on 2026-11-28, then M5 (Vast.ai host earnings reader).


### 2026-11-27, M3 stage 1: lock instructions (Wangsit, during the hackathon)

- Started after the kickoff (22:00 WIB). `open_lock`, `close_lock`, `withdraw_lock_claims`, `set_auto_roll` in `instructions/lock_flow.rs`, account `Lock` in `state/lock.rs`, events `LockOpened`, `LockClosed`, `LockAutoRollSet`, errors `LockWaitsForSettlement`, `WrongLockSeries`.
- `buy` and `sell` now share `execute_buy` and `execute_sell` with the locks, so a lock trades with exactly the pool code of a plain trade (`buy` still 46,060 CU).
- 8 new LiteSVM tests (21 in `test_series.rs`): escrow equals a plain buy, adding to a lock, sell before close with rent back, wait then redeem after settlement, DOWN lock, withdraw, a donation to the escrow, owner-only auto-roll, failure paths (wrong mint, side, slippage, zero, unseeded, stranger, wrong rent payer, wrong series, closed). All tests pass, clippy and fmt clean. IDL synced to the SDK (contract change for AG: new instructions, account and events, `architecture.md` 3.3 and 3.7).
- Stage 2 (same day): verifiable build (hash `60cd6e61...dcdc`) deployed to devnet as an upgrade, `get-program-hash` matches, the program grew from 714 KB to 777 KB (about 0.5 SOL). Live series, vault and index read as before. Rebuilt from the commits: same hash.
- Stage 3 (same day): SDK `lock-reader.ts` with `getLocks`, `getLock`, `lockPda`, `escrowPda`, `hoursForRest`, `lockSize`, `lockValueNow`, `lockOutcomes`; 13 new tests (87 in the SDK), including Rina's and Budi's tables from spec 10.2. CLI `series lock-open`, `lock-close`, `locks`. First devnet lock: test user 1 opened 2 tUSDC of UP in the RTX 4090 daily series seq 8 (tx `8pzpmZcp...`, 4.495517 UP in the escrow), `getLocks` read it, `close_lock` sold it for 1.960199 tUSDC (tx `2mctk9wJ...`), exactly the `lockValueNow` quote, and the lock account is gone.
- For AG: the Bill Lock and positions pages can start on the deployed program with `packages/sdk` (build with `pnpm build:sdk`).
- Stage 4 (same day, code and tests only): bill proxy `POST /bill/vast` and `POST /bill/runpod` (`backend/src/bill-proxy.ts`, route contract in `architecture.md` section 5) and the parser `packages/sdk/src/bill.ts`. Shapes taken from the official API references on 2026-11-27. 10 parser tests (97 in the SDK) and 8 proxy tests (34 in the backend), with a fake provider: the key only in the bearer header, never in a URL, provider fields beyond the parser's are dropped, pages followed, a missing instance or pod right gives `null` instead of an error. Not deployed to Vercel yet. Not tried against the real APIs yet: A6 and A8 stay open, the real test with Wangsit's read-only Vast.ai key is planned for 2026-11-28.
- For AG: the Bill Lock page can call the proxy and `parseVastBill` / `parseBillFile` now; lines in `unassigned` need a GPU and count from the user (`assignLine`).
- Next: deploy the backend, then the real Vast.ai test (M3 done-when: a real bill read with a read-only key, a lock sized from it opened and closed on devnet).


### 2026-11-26, band check after 8 days (Wangsit)

- Daily average against the series center, per day: RTX 4090 0% until 2026-11-24, then -0.7% (Akash $0.36 to $0.35, and the Vast.ai weight changing with its capacity moves the median between Nosana and the middle of two prices: $0.3618, $0.3568). H100 within plus or minus 0.5% until 2026-11-24, then -1.6% (Akash $2.73 to $2.55).
- Largest single update jump: 2.7% (H100). H100 sources: Vast.ai $1.79 to $6.67 (thin supply, 5 failed fetches in 30 hours), Nosana $1.19 (H100 market without the variant, far below the others; the weighted median ignores it for now).
- Decision D-062 (approved by the user): keep 20%, 20%, 25%. Simulation table rerun (daily, 6.5% jump: 9.4% of allocation at 10%, 2.0% at 20%).

### 2026-11-26, first weekly settlement (Wangsit)

- Weekly seq 0 settled on 2026-11-25 16:30:28 UTC at average $0.3636, UP 0.5, swept, and weekly seq 1 was created and seeded in the same tick (band plus or minus 20%, expiry 2026-12-02). Vault NAV 2000.229, share price 1.000114.
- Bug: the crank waited only for the soonest expiry. The weekly expired at 16:30:20 and the RTX daily at 16:30:49, so the daily was settled one tick later (16:45) and every later RTX daily starts 15 minutes later. Fix: `expiryWait` waits for the last expiry within 120 s, with a test. Each new series also starts a few seconds after the previous expiry, so expiries creep by about 5 s a day; the 120 s window covers that for about three weeks.
- The record step failed 3 times in 17 hours with RPC 429 (public devnet RPC). The next tick catches up: no update is missing in `index_updates`.

### 2026-11-21, H100 daily series (Wangsit)

- Checks: daily seq 1 and seq 2 settled on their own (seq 2 is the first with plus or minus 20%), both at average $0.3636 and UP 0.5. Tick steps all ok for 24 hours, prune ran once.
- Why every RTX 4090 series settles at 0.5: over 3 days RunPod ($0.34), Akash ($0.36) and Nosana ($0.3636) had one price each, Vast.ai ($0.47 to $0.60, weight 2) sat above them, so the weighted median is always Nosana. 314 updates, all $0.3636.
- D-061: the crank also manages H100 daily (`MANAGED` in `backend/src/crank-plan.ts`). Backend tests 26 of 26 pass.

### 2026-11-19, band recalibration (Wangsit)

- The RTX 4090 index moves in jumps: RunPod $0.34 and Nosana $0.3636 never changed, Akash changed once ($0.34 to $0.36), Vast.ai moves ($0.47 to $0.60) but sits above the median. 122 updates, all $0.3636.
- New test `band_width_against_front_running` (best attack per half width for 1%, 6.5% and 10% jumps). Decision D-059: half widths 20%, 20%, 25%; spec 7.1 and the SDK class specs updated.
- Applied on devnet with the new admin script `set-half-widths` (class 1 and 2, reporters and quorum kept). The live daily and weekly series keep their bands; the daily series created on 2026-11-20 16:30 UTC is the first with plus or minus 20%.

### 2026-11-19, M0 web scaffold (AG)

- `web/`: Next.js 16 App Router, Tailwind 4 tokens in `globals.css`, wallet providers (Wallet Standard, autoConnect), header with devnet badge, home page with live SOL and tUSDC balances (`TUSDC_MINT` from `@clamp/sdk`). Root `.env` loaded by `next.config.ts`; `fs` aliased to an empty module for Anchor's browser build. `pnpm --filter web build` and `typecheck` pass, dash check passes, page renders with no console errors, wallet modal opens. `.gitignore`: `.claude/`, `next-env.d.ts`.

### 2026-11-18, SDK market readers (Wangsit)

- `packages/sdk/src/market-reader.ts`: series and vault readers, fair value and pool-for-trade mirrors of the program, quotes for buy, sell and an exact number of claims. 7 tests (74 SDK tests). Live check: vault NAV 2,000 tUSDC, share price 1.000000.

### 2026-11-18, M2 stage 5 (Wangsit)

- `backend/src/crank-plan.ts` (pure plan: settle, sweep, create, seed; managed RTX 4090 daily and weekly; at most 8 active series; no seed without a vault or idle USDC), `clamp-tx.ts` (shared senders for the crank and the CLI), `crank.ts` (crank step with one log row per action, seed right after create, mirror of every series account into `series`). The tick is now report, record, crank, mirror. Route `POST /cron/crank`, CLI `crank` and `mirror`. 7 plan tests (20 backend tests).
- Local run before the history reached 6 h: both creates refused with `NotEnoughHistory` and logged, mirror ok.

### 2026-11-18, M2 stage 4 (Wangsit)

- `Vault` account, `init_vault`, `deposit` and `withdraw` (NAV from the index with explicit rounding, remaining accounts checked against the active list), `seed_series` (10% of NAV, pairs minted into the series' vault accounts, re-centered at fair value), `buy` and `sell` (re-center once per index update, pause outside `P_MIN`, fee split to idle and treasury), `sweep_series`. Fair value and NAV in `instructions/valuation.rs`. D-057.
- 6 new LiteSVM tests (13 in `test_series.rs`): share pricing and the locked units, seeding at fair value 0.5, buy and sell with exact spec 8.3 output (18.908189 UP for 10 USDC on a 100/100 pool), fees 80/20, k never falls, no tUSDC created or lost over a full flow, refusals (slippage, side, unseeded, closed), re-centering after an index update and the pause near the bound, NAV refused past expiry until settled, settle then sweep then a full LP withdrawal. A buy costs about 46,000 compute units. 84 Rust tests in total.
- Attacker pass: first-depositor inflation, hiding a series from the NAV, moving the NAV through the pool, stale NAV after expiry, buy-sell round trips, admin access to funds: all covered by design or tests.

### 2026-11-18, M2 stage 3 (Wangsit)

- `Series` account (layout final), `create_series` (center from the index average of up to 72 h with at least 6 h counted, band from the class half width, two mints and three token accounts owned by the series PDA), `mint_pairs`, `merge_pairs`, `settle_series` (period average from the running sums, oldest observation when the ring no longer reaches back, start index when nothing is counted, coverage), `redeem`. D-056: series PDA by sequence number, two `ClassConfig` fields from reserved bytes.
- 7 LiteSVM tests on an index built from real report transactions: bands 10% and 15%, refusals (live series, bad kind, thin history, stale index), full collateral through mint and merge, another series' account refused, a full day settled with the exact expected average and up value, redeem of both sides pays back the pairs up to 1 unit of rounding, the next series after expiry, settlement after the oracle stops. `create_series` uses about 66,000 compute units.
- SDK: `test_usdc` IDL added, `seriesPda`, `seriesAccounts`, faucet PDAs, kinds, durations, sides, `TUSDC_MINT`.

### 2026-11-18, M2 stage 2 (Wangsit)

- `programs/clamp/src/math/pool.rs`: integer square roots, band value (settlement and fair value), projected average, price clamp and pause, re-centering, fee (rounded up) and fee split (protocol part rounded down), buy, sell (with a k check), cost for an exact number of claims (smallest input, fee included), lock size. `math/vault.rs`: series value with explicit rounding, NAV, deposit shares (first deposit 1 to 1, at least 10 USDC, 1,000 units locked), withdrawal amount, series allocation.
- Tests: the worked example of spec 10.2 (80 claims, about $40, the outcome table, net$200 inside the band), random trades keep k and collateral, exact-out is minimal, buy then sell never profits, deposit then withdraw never profits (10,000 random cases).
- SDK mirror `math/pool.ts` and `math/vault.ts`. Rust writes `packages/sdk/test/vectors/pool-vault.json` (12 functions, 200 cases each); a Rust test checks the file is current and the SDK test matches all 2,400 cases.

### 2026-11-18, D-055 (Wangsit)

- The user approved both review fixes. Spec 6.2 and 6.4 updated (`REPORT_WAIT` 600 s), `submit_report` waits for every registered reporter up to `REPORT_WAIT` and refuses a price without a raw hash (`MissingRawHash`, appended at the end of the error enum so earlier codes stay). 4 new tests (17 index tests). SDK IDL synced, `REPORT_WAIT` added. Verifiable redeploy: commit `188da50`, hash `08b4d170...`.

### 2026-11-18, quorum 2 and M2 stage 1 (Wangsit)

- All three reporters ran in the 15:00 to 15:10 UTC round; `set-reporters 2` raised the quorum of both classes to 2.
- `test-usdc` faucet: `claim` mints 1,000 tUSDC per wallet per 24 hours through the PDA `["mint_authority"]`, ATA created on the fly, only 6-decimal mints controlled by the PDA. 4 LiteSVM tests with the real SPL Token and ATA programs. Verifiable build deployed (the CLI reported an RPC error at the end, but the on-chain hash matched and no buffer was left). `setup:devnet` moved the tUSDC mint authority to the faucet PDA. Devnet claim by test user 1: 1,000 tUSDC; a second claim failed with `CooldownActive`.

### 2026-11-18, M1 stage 6 part 2 (Wangsit)

- Public repo `wngstnr-code/clamp-reporter` created with the user's approval (workflow, bundled reporter, README, MIT), filled from `scripts/reporter-repo/` by `scripts/publish-reporter.sh`. Reporter 3 deployed to Netlify (`clamp-reporter`, Free legacy plan) by `scripts/deploy-reporter-netlify.sh`; first scheduled run 11:40 UTC, verified.
- GitHub never started the scheduled workflow (no run in 3 hours, also after re-pushing it). Plan B: pg_cron job `clamp-reporter-2` calls the workflow dispatch API with a narrow token from Vault. First tries got 401 (the stored token was wrong); the user replaced it after a direct 204 test. 14:50 UTC: dispatch 204, run succeeded, report on-chain.
- Known issue (low): the dispatch token expires on 2027-02-16 and must be renewed for the index to keep three reporters.

### 2026-11-18, M1 stage 6 part 1 (Wangsit)

- D-054: all reporters team-run on three platforms; public texts say "run by the Clamp team" without naming people.
- `POST /archive` (signed by a registered reporter key, content-addressed, 5 MB limit, 5 minute timestamp window), `HttpArchiver`, standalone reporter (`src/reporter.ts`, bundled to `dist/reporter.mjs` with esbuild, 2.1 MB), `set-reporters` script. 13 backend tests.
- Reporter 2 and 3 keys created in `~/.config/solana/clamp/` with 0.5 SOL each, registered for both classes (quorum 1). Reporter 2 ran once from a laptop: archive upload accepted, both classes updated, `pnpm verify` matched every source, the record step of reporter 1 stored its rows.

### 2026-11-18, M1 backend live (Wangsit)

- Vercel project `clamp-backend` created by Claude with the user's approval (root `backend/`, Node 24, Hono, Git repo connected). The user set `WORKER_KEYPAIR`, `CRON_SECRET` and `SUPABASE_SERVICE_ROLE_KEY` from a terminal (values read from files, never shown). `CRON_SECRET` is kept in `~/.config/solana/clamp/cron-secret.txt`.
- Two runtime fixes: pinned `rpc-websockets` 9.3.10 (9.3.9 `require()`s the ESM-only uuid 14, rejected by the Vercel runtime), and `export default app` in `src/app.ts` (Vercel's chosen entry).
- pg_cron job `clamp-tick` every 15 minutes (migration, secret read from Supabase Vault). The 10:45 UTC run was refused (401) because the Vault entry was created 25 s later; the 11:00 UTC run succeeded: RTX 4090 $0.3636, H100$2.69.

### 2026-11-18, M1 stage 5 (Wangsit)

- Verifiable build of the M1 program (commit `677f254`, hash `0e65886c...`), upgraded on devnet (program grew from 54 KB to 354 KB), on-chain hash equals the local hash.
- `pnpm setup:devnet` (`backend/src/setup-devnet.ts`, idempotent, devnet only): tUSDC mint, treasury, `initialize`, `set_class` for RTX 4090 and H100 (reporter = worker, quorum 1), Observations accounts plus `init_index`. Observations rent is 0.417 SOL per class (less than estimated).
- First tick from a laptop: RTX 4090 $0.3636, H100$2.71. Supabase holds 8 source rows, 2 index updates and the crank log. `pnpm verify <signature>` matched every source of both reports against the public raw files. The SDK reads the index from devnet.
- Fixed: the record step counted setup transactions (no events) as new.

### 2026-11-18, M1 stage 4 (Wangsit)

- `backend/` (Hono, Node 24): `fetch-sources.ts` (each distinct request once, 15 s timeout, rules applied), `store.ts` (content-addressed raw upload, idempotent upserts, crank log), `events.ts` (event rows), `chain.ts` (`submit_report`), `tick.ts` (report and record steps), `app.ts` (routes with Bearer `CRON_SECRET`), `cli.ts` (tick, report, record, dry-run).
- SDK: `BN` (from bn.js) and `KeypairWallet` exported, because Node loads `@anchor-lang/core` as CommonJS without those named exports.
- `pnpm dry-run` on live data: RTX 4090 Vast.ai $0.50 (55 offers), RunPod$0.34, Akash $0.34 (0 available), Nosana$0.3636; H100 $2.40,$2.69, $2.73 (13 available),$1.19. 8 backend tests pass.

### 2026-11-18, M1 stage 3 (Wangsit)

- Saved the real answers of all four price APIs (`packages/sdk/test/fixtures/2026-11-18/`). Nosana now lists H100 markets. The user chose H100 = SXM plus Nosana (D-053).
- `packages/sdk`: constants, PDA helpers, typed program client, the index math mirrored from Rust, source rules and class specs, `getIndex`, `getObservations`, `getTwap`, `verifyReport` (content-addressed raw files, D-053). 60 Vitest tests: shared vectors, rules on real data (RTX 4090 $0.3636, H100$2.69, values checked separately in Python), broken answers, account decoders against Anchor's coder, and `verifyReport` with honest, wrong-price, missing, tampered and not-reported slots.
- Rust reads the same vectors (`tests/test_vectors.rs`, 6 tests): program and SDK compute the same numbers.

### 2026-11-18, M1 stage 2 (Wangsit)

- Program: `Config`, `ClassConfig`, `IndexState`, `Observations` and the instructions `initialize`, `set_class`, `init_index`, `submit_report` with the events `ReportSubmitted` and `IndexUpdated`, following spec 6.2 and 6.3.
- Contract changes (D-051, D-052, `architecture.md` 3.1 to 3.3 and 3.7 updated): Observations is a keypair account bound in `IndexState.observations` with 40-byte entries; `IndexState.reports[i].reporter` added; `initialize` only by the upgrade authority and without the Vault; sources fixed per class. **AG: the IDL and the event fields for the index pages are now real (`target/idl/clamp.json`).**
- 14 LiteSVM tests, each failure path checked against its exact error: upgrade authority only, params ranges, admin only, sources locked, ring size and owner and binding (including another class's valid ring), unregistered reporter, unused slots, disabled class, weighted median, interval, step limit both ways, quorum of 2 with a median per source, stale reports, used reports, too few sources or weight, out-of-bounds prices, a replaced reporter, the max gap, and a ring wrap after 2,050 updates. An update costs about 15,000 compute units.

### 2026-11-18, M1 stage 1 (Wangsit)

- Pure math in `programs/clamp/src/math/`: median and weighted median with capacity tiers, combining reporters per source with sanity bounds and quorum, step limit (bounds round inward), running sums, sums at a time, period average, coverage, and a binary search in the observation ring. 25 unit tests, including a randomized check of the weighted median against an expanded plain median and a check of the ring search against a linear scan for every ring state. Clippy clean with `-D warnings`.
- Spec 6.2 now states the rounding of the two middle values and of the step limit bounds.

### 2026-11-18, M0 steps 1 to 7 (Wangsit)

- Step 7: the user chose to start reporter 3 as a team-run job on a third platform (D-050). `.env` filled by the user and checked (the format `NAME =value` was normalized to `NAME=value`).
- Step 6: the user created the Supabase project `clamp` (Singapore, automatic API grants off, automatic RLS on) and logged the CLI in. Supabase CLI 3.2.0 added as a root dev dependency. First migration: `source_ticks`, `index_updates`, `series`, `crank_runs` with RLS (public read, service role write), check constraints, unique keys, and the public `raw` bucket. Verified with the anon key (read 200, write 401) and read-only SQL. Migrations live in `supabase/` at the root, not `backend/supabase/` as first planned.
- Step 5: Docker runs through Colima (Rosetta). `solana-verify build` failed with its default image (3.0.1, Cargo too old) and worked with `-b solanafoundation/solana-verifiable-build:4.3.0`. Deployed the empty `clamp` to devnet; the on-chain hash equals the local hash (`c950400b...`). Balances after funding and the deploy: deployer about 15.7 SOL, worker about 2 SOL, test users 1 SOL each. The Solana CLI default keypair is now the deployer.
- Step 4: created the deployer, worker and two test user keypairs (public addresses in `build-and-deploy.md`). All have 0 SOL until the user funds them.
- Step 3: Cargo workspace, `Anchor.toml` (Anchor 1.2.2, Solana 4.4.1, pnpm, devnet), empty `clamp` and `test-usdc` programs with fixed program ids, one LiteSVM test per program (the program loads under its id). `anchor build`, `cargo test` and `cargo fmt --check` pass. LiteSVM stays on 0.15.0 through the template lock file (newer needs rustc 1.98.1). The Solana CLI was pointing to mainnet and now points to devnet.
- Step 2: `git init` on `main`, `.gitignore` (secrets and build output only), `.env.example`, pnpm workspace, `rust-toolchain.toml` (1.96.0), `.nvmrc`. `CLAUDE.md` is now tracked (D-049). Three commits pushed to the private repo `wngstnr-code/clamp`. `Anchor.toml` and the Cargo workspace move to step 3, together with the programs.
- The user gave the go for M0 and asked to work stage by stage, reporting after each stage.
- Installed Agave 4.4.1, AVM and Anchor 1.2.2, solana-verify 0.5.2. Versions and commands are in `build-and-deploy.md` section 1.
- Docker is installed but was not running. It must run for the verifiable build (step 5).
- Timing decided (D-048): M0 to M2 before the hackathon, M3 to M7 during it.

### 2026-11-17, decisions (Wangsit)

- The user approved all 28 listed decisions (D-018 to D-039 and the plan points), with these changes: the deployed program must be verified (D-041), the repo-public date stays open (D-046), M0 waits for the user's go (D-047).
- Answered the question on reporters: they are automatic scheduled jobs, never manual (D-042).
- Removed the "proposed" marks from the spec and updated the architecture, plan, deploy guide, hackathon notes and `CLAUDE.md`.
- Updated the idea document `Clamp - Ide Final.pdf` (oracle, bill reading, short series, verified program).

### 2026-11-17, gap review (Wangsit)

- Checked every open question and assumption that needs no code. Results are in "Assumptions to verify" and "Review notes" above.
- Largest finding: Switchboard is gone. Replaced the oracle design with our own reporters (D-036) in the spec, the architecture, the plan and `CLAUDE.md`.
- Other results: Nosana earnings are computable (tested live), the four price requests work, the web client packages are settled, the observation account size is fine, a name collision exists, the submission hour is still not official.
- Not done, on purpose: no install, no `git init`, no accounts created. Those start M0.

### 2026-11-17, docs (Wangsit)

- Wrote `CLAUDE.md` in the style of the earlier project, with a team section (AG frontend, Wangsit programs and backend). Copied `scripts/check-dashes.mjs`.
- Wrote the docs: `product-spec.md`, `architecture.md`, `development-plan.md`, `decisions.md`, `hackathon.md`, `research.md`, `build-and-deploy.md`, this file.
- Design choices made at this stage are logged as proposed (D-018 to D-035).

### 2026-11-16 to 2026-11-17 (Wangsit)

- Researched the hackathon, the market and past winners. Looked at about 300 winning projects from other ecosystems.
- Chose the idea, the name and the final product form. The full idea document is `Clamp - Ide Final.pdf` (Indonesian, 11 pages, kept outside the repo).
- Checked four price sources live and the billing APIs.