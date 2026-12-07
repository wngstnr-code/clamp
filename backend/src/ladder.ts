// Price market ladder (spec 16, W3): for the open H100 daily series, create the five pm-AMM markets that
// are still missing and seed each with mUSDC liquidity. Devnet only (pmAmmClient checks the genesis hash).

import {
  CLASS_H100,
  getIndex,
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
  pmAmmClient,
  seedPriceBps,
  seriesProjectedAvg,
  type SeriesView,
} from "@clamp/sdk";
import { getAssociatedTokenAddressSync } from "@solana/spl-token";
import { ComputeBudgetProgram, type Connection, type Keypair } from "@solana/web3.js";

import type { Store } from "./store.js";
import type { StepResult } from "./tick.js";

/** No new ladder market with less trading time than this left: it would barely trade. */
export const LADDER_MIN_TRADING_SECS = 3_600;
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

async function musdcBalance(connection: Connection, owner: Keypair): Promise<bigint> {
  const ata = getAssociatedTokenAddressSync(MUSDC_MINT, owner.publicKey);
  return connection.getTokenAccountBalance(ata, "confirmed").then((b) => BigInt(b.value.amount), () => 0n);
}

/** One faucet claim for the worker (1,000 mUSDC, at most once an hour). Returns a short result text. */
async function claimFaucet(worker: Keypair): Promise<string> {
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
    const series = (await listSeries(connection, { classId: CLASS_H100, kind: KIND_DAILY }))
      .filter((s) => !s.settled && s.startTs <= now && now < s.closeTs)
      .sort((a, b) => a.closeTs - b.closeTs)[0];
    const index = await getIndex(connection, CLASS_H100);
    if (!series || !index) return results;

    const date = new Date(series.expiryTs * 1000).toISOString().slice(0, 10);
    const existing = (await listLadderMarkets(connection, worker.publicKey)).filter((m) => m.date === date).map((m) => m.strike);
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
          ComputeBudgetProgram.setComputeUnitLimit({ units: 400_000 }),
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
