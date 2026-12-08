import { LADDER_AUTHORITY, MUSDC_MINT, PROTOCOL_DAO } from "@clamp/sdk";
import { Keypair, type ParsedTransactionWithMeta } from "@solana/web3.js";
import { describe, expect, it } from "vitest";

import { summarize, teamWallets, tradeFromTx, type Trade } from "../src/stats.js";

const creator = LADDER_AUTHORITY.toBase58();
const alice = Keypair.generate().publicKey;
const bal = (owner: string, amount: bigint) => ({ accountIndex: 0, mint: MUSDC_MINT.toBase58(), owner, uiTokenAmount: { amount: amount.toString(), decimals: 6, uiAmount: null } });

/** A parsed transaction where each owner's mUSDC moves by the given delta. */
function tx(signer: string, deltas: [string, bigint][], err: unknown = null) {
  return {
    blockTime: 1_800_000_000,
    meta: { err, preTokenBalances: deltas.map(([o]) => bal(o, 1_000_000_000n)), postTokenBalances: deltas.map(([o, d]) => bal(o, 1_000_000_000n + d)) },
    transaction: { message: { accountKeys: [{ pubkey: { toBase58: () => signer } }] } },
  } as unknown as ParsedTransactionWithMeta;
}

describe("trade from a transaction", () => {
  it("reads a buy: volume is what the trader paid, the fee is the DAO and creator shares", () => {
    const t = tradeFromTx("s", tx(alice.toBase58(), [[alice.toBase58(), -10_000_000n], [PROTOCOL_DAO.toBase58(), 100_000n], [creator, 100_000n]]), creator);
    expect(t).toMatchObject({ trader: alice.toBase58(), volume: 10_000_000n, fee: 200_000n });
  });

  it("reads a sell: volume is what the trader received", () => {
    const t = tradeFromTx("s", tx(alice.toBase58(), [[alice.toBase58(), 9_800_000n], [PROTOCOL_DAO.toBase58(), 100_000n], [creator, 100_000n]]), creator);
    expect(t?.volume).toBe(9_800_000n);
  });

  it("ignores transactions without a DAO fee (create, deposit, claim) and failed ones", () => {
    expect(tradeFromTx("s", tx(alice.toBase58(), [[alice.toBase58(), 5_000_000n]]), creator)).toBeNull();
    expect(tradeFromTx("s", tx(alice.toBase58(), [[alice.toBase58(), -1n], [PROTOCOL_DAO.toBase58(), 1n]], { custom: 1 }), creator)).toBeNull();
    expect(tradeFromTx("s", null, creator)).toBeNull();
  });
});

describe("stats summary", () => {
  const t = (trader: string, volume: bigint): Trade => ({ signature: trader, trader, ts: 1_800_000_000, volume, fee: volume / 50n });

  it("counts outside wallets only, the worker and TEAM_WALLETS never", () => {
    const team = teamWallets(" teamA , teamB");
    expect(team.has(creator)).toBe(true);
    const s = summarize([t("x", 10_000_000n), t("x", 5_000_000n), t("y", 1_000_000n), t("teamA", 99_000_000n), t(creator, 1n)], { total: 5, resolved: 2 }, team);
    expect(s).toMatchObject({ markets: 5, marketsResolved: 2, trades: 3, wallets: 2, volumeMusdc: 16, feesMusdc: 0.32, excludedWallets: 3 });
  });

  it("reports the team's load test wallets apart, never as users", () => {
    const team = teamWallets("teamA");
    const test = new Set(["load1", "load2", "teamA"]);
    const s = summarize([t("x", 10_000_000n), t("load1", 4_000_000n), t("load1", 2_000_000n), t("load2", 1_000_000n), t("teamA", 9_000_000n)], { total: 5, resolved: 0 }, team, test);
    expect(s).toMatchObject({ trades: 1, wallets: 1, volumeMusdc: 10, testWallets: 2, testTrades: 3, testVolumeMusdc: 7 });
  });

  it("answers zeros, not invented numbers, when nobody traded", () => {
    expect(summarize([], { total: 0, resolved: 0 }, teamWallets(undefined))).toMatchObject({ trades: 0, wallets: 0, volumeMusdc: 0, firstTradeAt: null, testWallets: 0, testTrades: 0 });
  });
});
