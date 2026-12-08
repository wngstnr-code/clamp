// Traction stats (W5): trades on the price market ladder, read from chain data only. A transaction counts as a
// trade when the pm-AMM DAO's mUSDC grows in it (only `swap` pays that fee). Team wallets never count.

import { LADDER_AUTHORITY, listLadderMarkets, MUSDC_MINT, PROTOCOL_DAO } from "@clamp/sdk";
import type { Connection, ParsedTransactionWithMeta, TokenBalance } from "@solana/web3.js";

export interface Trade {
  signature: string;
  trader: string;
  ts: number;
  /** mUSDC the trader paid (buy) or received (sell), raw units. */
  volume: bigint;
  /** 2% fee: DAO share plus the market creator's share, raw units. */
  fee: bigint;
}

export interface Stats {
  markets: number;
  /** Ladder markets already resolved from a settled series. */
  marketsResolved: number;
  trades: number;
  wallets: number;
  volumeMusdc: number;
  feesMusdc: number;
  firstTradeAt: string | null;
  lastTradeAt: string | null;
  excludedWallets: number;
  /** The team's own load test wallets (`test-wallets.ts`), shown apart and never counted as users above. */
  testWallets: number;
  testTrades: number;
  testVolumeMusdc: number;
  updatedAt: string;
}

/** mUSDC change per owner in one transaction. */
function musdcDeltas(tx: ParsedTransactionWithMeta): Map<string, bigint> {
  const d = new Map<string, bigint>();
  const mint = MUSDC_MINT.toBase58();
  const add = (list: TokenBalance[] | null | undefined, sign: bigint) => {
    for (const b of list ?? []) if (b.mint === mint && b.owner) d.set(b.owner, (d.get(b.owner) ?? 0n) + sign * BigInt(b.uiTokenAmount.amount));
  };
  add(tx.meta?.preTokenBalances, -1n);
  add(tx.meta?.postTokenBalances, 1n);
  return d;
}

/** The trade in a transaction on a ladder market, or null when it is no swap or it failed. */
export function tradeFromTx(signature: string, tx: ParsedTransactionWithMeta | null, creator: string): Trade | null {
  if (!tx?.meta || tx.meta.err) return null;
  const d = musdcDeltas(tx);
  const dao = d.get(PROTOCOL_DAO.toBase58()) ?? 0n;
  if (dao <= 0n) return null;
  const trader = tx.transaction.message.accountKeys[0]!.pubkey.toBase58();
  const own = d.get(trader) ?? 0n;
  const creatorFee = trader === creator ? 0n : (d.get(creator) ?? 0n);
  return { signature, trader, ts: tx.blockTime ?? 0, volume: own < 0n ? -own : own, fee: dao + (creatorFee > 0n ? creatorFee : 0n) };
}

/** Totals over the trades of outside wallets, and apart from them the team's load test wallets. */
export function summarize(trades: Trade[], markets: { total: number; resolved: number }, team: Set<string>, test: ReadonlySet<string> = new Set()): Stats {
  const outside = trades.filter((t) => !team.has(t.trader) && !test.has(t.trader));
  const tests = trades.filter((t) => test.has(t.trader) && !team.has(t.trader));
  const ts = outside.map((t) => t.ts).filter((t) => t > 0);
  const iso = (t: number) => new Date(t * 1000).toISOString();
  const sum = (f: (t: Trade) => bigint, list = outside) => Number(list.reduce((a, t) => a + f(t), 0n)) / 1e6;
  return {
    markets: markets.total,
    marketsResolved: markets.resolved,
    trades: outside.length,
    wallets: new Set(outside.map((t) => t.trader)).size,
    volumeMusdc: sum((t) => t.volume),
    feesMusdc: sum((t) => t.fee),
    firstTradeAt: ts.length ? iso(Math.min(...ts)) : null,
    lastTradeAt: ts.length ? iso(Math.max(...ts)) : null,
    excludedWallets: team.size,
    testWallets: new Set(tests.map((t) => t.trader)).size,
    testTrades: tests.length,
    testVolumeMusdc: sum((t) => t.volume, tests),
    updatedAt: new Date().toISOString(),
  };
}

/** Parsed signatures of this instance: a transaction never changes, so each is fetched once. */
const seen = new Map<string, Trade | null>();

/** Every trade on the worker's ladder markets. Fetched one by one: the public devnet RPC rate limits batches. */
export async function ladderTrades(connection: Connection): Promise<{ markets: { total: number; resolved: number }; trades: Trade[] }> {
  const markets = await listLadderMarkets(connection, LADDER_AUTHORITY);
  const creator = LADDER_AUTHORITY.toBase58();
  const trades: Trade[] = [];
  for (const m of markets) {
    // ponytail: last 1,000 transactions per market; page with `before` if one market ever gets more.
    for (const s of await connection.getSignaturesForAddress(m.address, { limit: 1000 })) {
      if (s.err) continue;
      if (!seen.has(s.signature)) {
        const tx = await connection.getParsedTransaction(s.signature, { maxSupportedTransactionVersion: 0 });
        if (!tx) continue; // not served yet: try again next time
        seen.set(s.signature, tradeFromTx(s.signature, tx, creator));
      }
      const t = seen.get(s.signature);
      if (t) trades.push(t);
    }
  }
  return { markets: { total: markets.length, resolved: markets.filter((m) => m.resolved).length }, trades };
}

/**
 * Team wallets from `TEAM_WALLETS` (comma separated public keys), plus the worker. The list must hold every
 * wallet the team trades or tests with: deployer, reporters 2 and 3, the test users and the team's browser wallets.
 */
export function teamWallets(env: string | undefined): Set<string> {
  return new Set([LADDER_AUTHORITY.toBase58(), ...(env ?? "").split(",").map((s) => s.trim()).filter(Boolean)]);
}
