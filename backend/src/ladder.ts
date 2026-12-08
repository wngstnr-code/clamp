// Price market ladder (spec 16, W3): for the open H100 daily series, create the five pm-AMM markets that
// are still missing and seed each with mUSDC liquidity. Devnet only (pmAmmClient checks the genesis hash).

import {
  CLASS_H100,
  getIndex,
  impliedForecast,
  KIND_DAILY,
  KeypairWallet,
  LADDER_LIQUIDITY_MUSDC,
  ladderMarketName,
  ladderSigma,
  ladderStrikes,
  listLadderMarkets,
  listSeries,
  MUSDC_FAUCET_URL,
  MUSDC_MINT,
  type LadderMarket,
  pmAmmClient,
  resolutionFor,
  seedPriceBps,
  seriesProjectedAvg,
  type SeriesView,
} from "@clamp/sdk";
import { getAssociatedTokenAddressSync } from "@solana/spl-token";
import { ComputeBudgetProgram, type Connection, type Keypair } from "@solana/web3.js";

import { DRIP_BUFFER_MUSDC, DRIP_RESERVE_MUSDC } from "./drip.js";
import type { Store } from "./store.js";
import type { StepResult } from "./tick.js";

/** No new ladder market with less trading time than this left: it would barely trade. */
export const LADDER_MIN_TRADING_SECS = 3_600;
/** No accrue in the last minute of a market: the transaction could land after its end. */
export const LADDER_ACCRUE_MARGIN_SECS = 60;
/**
 * Compute limit of the worker's pm-AMM transactions, the Solana maximum. The pm-AMM SDK's own `send.accrue` and
 * `send.resolveMarket` use 400k, but an accrue after an hour without trades used more (devnet, 2026-12-08), and
 * resolving accrues too.
 */
export const LADDER_CREATE_CU = 1_400_000;
const LIQUIDITY_RAW = BigInt(LADDER_LIQUIDITY_MUSDC) * 1_000_000n;

export interface LadderMarketPlan {
  strike: bigint;
  name: string;
  seedBps: number;
}

/**
 * The markets to create for a series at `now`: every ladder strike without a market yet. The seed uses
 * the projected average `base` and the sigma left until expiry (spec 16).
 */
export function planLadder(s: Pick<SeriesView, "center" | "startTs" | "closeTs" | "expiryTs">, base: bigint, existing: bigint[], now: number): LadderMarketPlan[] {
  if (s.closeTs - now < LADDER_MIN_TRADING_SECS) return [];
  const sigma = ladderSigma(s.center, s.expiryTs - now, s.expiryTs - s.startTs);
  return ladderStrikes(s.center)
    .filter((k) => !existing.includes(k))
    .map((k) => ({ strike: k, name: ladderMarketName(s.expiryTs, k), seedBps: seedPriceBps(base, k, sigma) }));
}

/**
 * The ladder markets to wind down at `now` (W4): trading ended and the series of their day is settled. Each
 * gets the side its settled average gives (spec 16); resolved ones stay listed until the worker's liquidity
 * and tokens are out, which `resolveStep` checks on-chain.
 */
export function planResolve(markets: LadderMarket[], settledAvg: Map<string, bigint>, now: number): { m: LadderMarket; side: "yes" | "no"; avg: bigint }[] {
  return markets.flatMap((m) => {
    const avg = settledAvg.get(m.date);
    return now >= m.endTs && avg !== undefined ? [{ m, side: resolutionFor(avg, m.strike), avg }] : [];
  });
}

/**
 * The ladder's last forecast of each day about to be resolved (W9): the implied expected average from the YES
 * prices at the last accrual, next to the settled average. Only days with no market resolved yet: resolving
 * accrues the reserves past the end, so the pm-AMM keeps no forecast after that.
 */
export function finalForecasts(todo: { m: LadderMarket; avg: bigint }[]): { date: string; expected: bigint; avg: bigint; markets: number }[] {
  const days = new Map<string, { m: LadderMarket; avg: bigint }[]>();
  for (const t of todo) days.set(t.m.date, [...(days.get(t.m.date) ?? []), t]);
  return [...days].flatMap(([date, ts]) => {
    if (ts.some((t) => t.m.resolved)) return [];
    const { expected } = impliedForecast(ts.map((t) => ({ strike: t.m.strike, pYes: t.m.priceYes })));
    return expected === null ? [] : [{ date, expected, avg: ts[0]!.avg, markets: ts.length }];
  });
}

type Bnish ={ eq(other: Bnish): boolean; isZero(): boolean };

/**
 * True while an LP position still has YES or NO to collect from `claim_lp_residuals`: its checkpoints are
 * behind the market's cumulative per-share amounts, or it holds excess. False once claimed.
 */
export function lpResidualsPending(
  market: { cumYesPerShare: Bnish; cumNoPerShare: Bnish },
  lp: { shares: Bnish; yesPerShareCheckpoint: Bnish; noPerShareCheckpoint: Bnish; excessYes: Bnish; excessNo: Bnish },
): boolean {
  if (lp.shares.isZero()) return !lp.excessYes.isZero() || !lp.excessNo.isZero();
  return (
    !market.cumYesPerShare.eq(lp.yesPerShareCheckpoint) ||
    !market.cumNoPerShare.eq(lp.noPerShareCheckpoint) ||
    !lp.excessYes.isZero() ||
    !lp.excessNo.isZero()
  );
}

async function musdcBalance(connection: Connection, owner: Keypair): Promise<bigint> {
  const ata = getAssociatedTokenAddressSync(MUSDC_MINT, owner.publicKey);
  return connection.getTokenAccountBalance(ata, "confirmed").then((b) => BigInt(b.value.amount), () => 0n);
}

/** One faucet claim for the worker (1,000 mUSDC, at most once an hour). Returns a short result text. */
export async function claimFaucet(worker: Keypair): Promise<string> {
  const res = await fetch(MUSDC_FAUCET_URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ wallet: worker.publicKey.toBase58() }),
  });
  const body = (await res.json().catch(() => ({}))) as { signature?: string; error?: string };
  if (!res.ok || !body.signature) throw new Error(`faucet ${res.status}: ${body.error ?? "no signature"}`);
  return body.signature;
}

/** Step: create the missing ladder markets of the open H100 daily series. Each market is logged on its own. */
export async function ladderStep(connection: Connection, worker: Keypair, store: Store | null): Promise<StepResult[]> {
  const results: StepResult[] = [];
  const log = async (r: StepResult) => {
    results.push(r);
    if (store) await store.logRun(`ladder:${r.action}`, r.ok, r.detail || null, r.signature ?? null);
  };
  try {
    const now = Math.floor(Date.now() / 1000);
    const all = await listSeries(connection, { classId: CLASS_H100, kind: KIND_DAILY });
    const markets = await listLadderMarkets(connection, worker.publicKey);
    // First wind down settled days: the mUSDC that comes back seeds the next ladder.
    // A failed read here must not stop today's ladder from being created.
    await resolveStep(connection, worker, all, markets, now, log).catch((e) => log({ action: "resolve", ok: false, detail: (e as Error).message.slice(0, 300) }));

    // Accrue every open ladder market: the pm-AMM only updates reserves on a transaction, and the web quotes
    // from the stored reserves, so a quiet market would quote stale prices as its liquidity shrinks.
    const open = markets.filter((m) => !m.resolved && now < m.endTs - LADDER_ACCRUE_MARGIN_SECS);
    if (open.length > 0) {
      const client = await pmAmmClient(connection, new KeypairWallet(worker));
      let accrued = 0;
      for (const m of open) {
        try {
          await client.sendIxs([ComputeBudgetProgram.setComputeUnitLimit({ units: LADDER_CREATE_CU }), await client.ix.accrue({ market: m.address })]);
          accrued++;
        } catch (e) {
          await log({ action: `accrue:${m.date}:${m.strike}`, ok: false, detail: (e as Error).message.slice(0, 300) });
        }
      }
      if (accrued > 0) await log({ action: "accrue", ok: true, detail: `${accrued} open ladder markets` });
    }

    // After the resolve step (which brings the seed back) and before the next ladder: a failed top-up never stops it.
    await topUpStep(connection, worker, store, log).catch(() => undefined);

    const series = all.filter((s) => !s.settled && s.startTs <= now && now < s.closeTs).sort((a, b) => a.closeTs - b.closeTs)[0];
    const index = await getIndex(connection, CLASS_H100);
    if (!series || !index) return results;

    const date = new Date(series.expiryTs * 1000).toISOString().slice(0, 10);
    const existing = markets.filter((m) => m.date === date).map((m) => m.strike);
    const plan = planLadder(series, seriesProjectedAvg(series, index, now), existing, now);
    if (plan.length === 0) return results;

    let balance = await musdcBalance(connection, worker);
    if (balance < LIQUIDITY_RAW * BigInt(plan.length)) {
      try {
        await log({ action: "faucet", ok: true, detail: "", signature: await claimFaucet(worker) });
        balance = await musdcBalance(connection, worker);
      } catch (e) {
        await log({ action: "faucet", ok: false, detail: (e as Error).message.slice(0, 300) });
      }
    }

    const client = await pmAmmClient(connection, new KeypairWallet(worker));
    for (const p of plan) {
      const action = `create:${date}:${p.strike}`;
      if (balance < LIQUIDITY_RAW) {
        await log({ action, ok: false, detail: "not enough mUSDC for the seed liquidity, next tick" });
        break;
      }
      try {
        const marketId = Math.floor(Math.random() * 2 ** 48);
        const market = client.marketPda(marketId);
        const ixs = [
          // Measured on devnet 2026-12-08: init about 117k CU, deposit about 453k CU. The pm-AMM SDK
          // itself uses the 1.4M maximum for deposits; with no priority fee the limit costs nothing.
          ComputeBudgetProgram.setComputeUnitLimit({ units: LADDER_CREATE_CU }),
          await client.ix.initializeMarket({
            authority: worker.publicKey,
            marketId,
            // Trading ends with the series' own trading (spec 16).
            endTs: series.closeTs,
            name: p.name,
            initialPriceBps: p.seedBps,
            collateralMint: MUSDC_MINT,
          }),
          await client.ix.depositLiquidity({ signer: worker.publicKey, market, amount: LIQUIDITY_RAW, collateralMint: MUSDC_MINT }),
        ];
        const signature = await client.sendIxs(ixs);
        balance -= LIQUIDITY_RAW;
        await log({ action, ok: true, detail: `${p.name}, seed ${p.seedBps} bps, ${market.toBase58()}`, signature });
      } catch (e) {
        await log({ action, ok: false, detail: (e as Error).message.slice(0, 300) });
      }
    }
  } catch (e) {
    await log({ action: "plan", ok: false, detail: (e as Error).message.slice(0, 300) });
  }
  return results;
}

/**
 * Keeps mUSDC for the test drip (W8) above the ladder's seed reserve: one faucet claim at most an hour, only
 * below reserve plus buffer. The faucet's shared daily cap is what the drip is for, so the worker fills up
 * while the faucet still pays out.
 */
async function topUpStep(connection: Connection, worker: Keypair, store: Store | null, log: (r: StepResult) => Promise<void>): Promise<void> {
  if ((await musdcBalance(connection, worker)) >= BigInt(DRIP_RESERVE_MUSDC + DRIP_BUFFER_MUSDC) * 1_000_000n) return;
  const last = store ? await store.lastSuccess("ladder:faucet") : null;
  if (last && Date.now() - Date.parse(last) < 3_600_000) return;
  try {
    await log({ action: "faucet", ok: true, detail: "drip reserve", signature: await claimFaucet(worker) });
  } catch (e) {
    await log({ action: "faucet", ok: false, detail: `drip reserve: ${(e as Error).message.slice(0, 280)}` });
  }
}

/**
 * Step part (W4): resolve each ladder market of a settled day with the side its settled average gives, then
 * withdraw the worker's liquidity and redeem the worker's tokens, so the seed mUSDC comes back. Every part is
 * skipped when already done, so a failed part is simply retried on the next tick.
 */
async function resolveStep(
  connection: Connection,
  worker: Keypair,
  series: SeriesView[],
  markets: LadderMarket[],
  now: number,
  log: (r: StepResult) => Promise<void>,
): Promise<void> {
  const settled = new Map(series.filter((s) => s.settled).map((s) => [new Date(s.expiryTs * 1000).toISOString().slice(0, 10), s.avg]));
  const todo = planResolve(markets, settled, now);
  if (todo.length === 0) return;
  // Logged before the first resolve of the day; a retry after a failed resolve logs it again, readers take the latest.
  for (const f of finalForecasts(todo))
    await log({ action: `forecast:${f.date}`, ok: true, detail: `expected ${f.expected}, settled ${f.avg}, ${f.markets} markets` });
  const client = await pmAmmClient(connection, new KeypairWallet(worker));
  const sideTokens = async (m: LadderMarket) => {
    let total = 0n;
    for (const mint of [m.yesMint, m.noMint])
      total += await connection.getTokenAccountBalance(getAssociatedTokenAddressSync(mint, worker.publicKey), "confirmed").then(
        (b) => BigInt(b.value.amount),
        () => 0n,
      );
    return total;
  };
  for (const { m, side, avg } of todo) {
    const tag = `${m.date}:${m.strike}`;
    const run = async (action: string, detail: string, send: () => Promise<string>) => {
      try {
        await log({ action: `${action}:${tag}`, ok: true, detail, signature: await send() });
        return true;
      } catch (e) {
        await log({ action: `${action}:${tag}`, ok: false, detail: (e as Error).message.slice(0, 300) });
        return false;
      }
    };
    if (!m.resolved && !(await run("resolve", `${side.toUpperCase()}, settled average ${avg} vs strike ${m.strike}, ${m.address.toBase58()}`, async () =>
          client.sendIxs([
            ComputeBudgetProgram.setComputeUnitLimit({ units: LADDER_CREATE_CU }),
            await client.ix.resolveMarket({ signer: worker.publicKey, market: m.address, side }),
          ]),
      )))
      continue;
    // After resolution the pm-AMM refuses withdraw_liquidity (MarketAlreadyResolved, tested on devnet 2026-12-08):
    // the LP takes its share as YES and NO through claim_lp_residuals, then claim_winnings pays the winning side
    // in mUSDC and burns the losing side. LP shares stay, so "done" is read from the checkpoints, not the shares.
    // ponytail: two reads per past market per tick, fine for a few dozen markets; skip old days if it grows.
    const [lp, market] = await Promise.all([client.fetchLpPosition(m.address, worker.publicKey), client.fetchMarket(m.address)]);
    if (lp && market && lpResidualsPending(market, lp)) {
      if (!(await run("residuals", "worker LP share paid out as YES and NO", () => client.send.claimLpResiduals(m.address)))) continue;
    }
    if ((await sideTokens(m)) > 0n) await run("reclaim", "worker YES and NO redeemed for mUSDC", () => client.send.claimWinnings(m.address));
  }
}
