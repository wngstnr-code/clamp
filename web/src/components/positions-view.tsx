"use client";

import {
  getIndex,
  getLocks,
  getVault,
  type IndexView,
  listSeries,
  lockValueNow,
  type LockValueNow,
  type LockView,
  type SeriesView,
  sharesMintPda,
  type VaultView,
} from "@clamp/sdk";
import { useAnchorWallet, useConnection } from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";
import { TOKEN_PROGRAM_ID } from "@solana/spl-token";
import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { when } from "@/lib/index-data";
import { amount2, micro, p4, poolPrices, ppm, seriesName } from "@/lib/market";
import { closeLock, redeemAll, setAutoRoll, withdrawLockClaims } from "@/lib/market-tx";
import { Button } from "./button";
import { Icon } from "./icon";

type Holding = { s: SeriesView; side: 0 | 1; amount: bigint; each: number | null };
type LockRow = { l: LockView; s: SeriesView; value: LockValueNow | null };
type Data = { holdings: Holding[]; locks: LockRow[]; vault: VaultView | null; shares: bigint; indexTs: number };

const lockWorth = (v: LockValueNow | null) => (v && "usdc" in v ? micro(v.usdc) : 0);

function Section({ title, note, children }: { title: string; note: string; children: React.ReactNode }) {
  return (
    <section className="mt-10 flex flex-col gap-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2 px-2">
        <h2 className="text-[24px] font-extrabold">{title}</h2>
        <span className="text-sm text-ink-2">{note}</span>
      </div>
      {children}
    </section>
  );
}

/** Everything the connected wallet holds: locks, claims per series, vault shares. */
export function PositionsView() {
  const { connection } = useConnection();
  const wallet = useAnchorWallet();
  const { setVisible } = useWalletModal();
  const [data, setData] = useState<Data | null | "error">(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ sig?: string; done?: string; error?: string } | null>(null);

  const refresh = useCallback(async () => {
    if (!wallet) return setData(null);
    try {
      const now = Math.floor(Date.now() / 1000);
      const [series, accounts, vault, rawLocks] = await Promise.all([
        listSeries(connection),
        connection.getParsedTokenAccountsByOwner(wallet.publicKey, { programId: TOKEN_PROGRAM_ID }),
        getVault(connection, now),
        getLocks(connection, wallet.publicKey),
      ]);
      const balance = new Map<string, bigint>();
      for (const a of accounts.value) {
        const info = a.account.data.parsed.info as { mint: string; tokenAmount: { amount: string } };
        balance.set(info.mint, (balance.get(info.mint) ?? 0n) + BigInt(info.tokenAmount.amount));
      }
      const indexes = new Map<number, IndexView | null>();
      for (const id of new Set(series.map((s) => s.classId))) indexes.set(id, await getIndex(connection, id));
      const holdings: Holding[] = [];
      for (const s of series) {
        const index = indexes.get(s.classId) ?? null;
        // Settled: what redeem pays. Open: the pool price a sale would start from.
        const prices = s.settled
          ? { up: ppm(s.upValue), down: 1 - ppm(s.upValue) }
          : index && s.seeded
            ? poolPrices(s, index, now)
            : null;
        for (const side of [0, 1] as const) {
          const amount = balance.get((side === 0 ? s.upMint : s.downMint).toBase58()) ?? 0n;
          if (amount > 0n) holdings.push({ s, side, amount, each: prices ? (side === 0 ? prices.up : prices.down) : null });
        }
      }
      holdings.sort((a, b) => Number(a.s.settled) - Number(b.s.settled) || a.s.closeTs - b.s.closeTs);
      // A lock's value mirrors close_lock: sell before close, redeem after settlement (spec 10.4).
      const byAddress = new Map(series.map((s) => [s.address.toBase58(), s]));
      const locks: LockRow[] = [];
      for (const l of rawLocks) {
        const s = byAddress.get(l.series.toBase58());
        if (!s) continue;
        const index = indexes.get(s.classId) ?? null;
        locks.push({ l, s, value: index ? lockValueNow(l, s, index, now) : null });
      }
      const indexTs = Math.max(0, ...[...indexes.values()].map((i) => i?.lastTs ?? 0));
      setData({ holdings, locks, vault, shares: balance.get(sharesMintPda().toBase58()) ?? 0n, indexTs });
    } catch {
      setData("error");
    }
  }, [connection, wallet]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  if (!wallet)
    return (
      <section className="mt-10 flex flex-col items-center gap-4 rounded-[36px] bg-surface px-6 py-16 text-center">
        <Image src="/landing/clam-renter.jpg" alt="" width={96} height={96} className="size-24 rounded-full object-cover" />
        <h2 className="text-[28px] font-extrabold">Connect a wallet to see your positions</h2>
        <p className="max-w-[440px] text-ink-2">Claims, locks and vault shares of the connected wallet show up here.</p>
        <button onClick={() => setVisible(true)} className="h-12 rounded-full bg-ink px-6 font-semibold text-white">
          Connect wallet
        </button>
      </section>
    );
  if (data === null) return <div className="mt-10 h-[420px] animate-pulse rounded-[36px] bg-surface" />;
  if (data === "error")
    return <p className="mt-10 rounded-[32px] bg-surface p-8 text-ink-2">Your positions cannot be read from Solana right now.</p>;

  const now = Math.floor(Date.now() / 1000);
  const claimsWorth = data.holdings.reduce((a, h) => a + (h.each === null ? 0 : micro(h.amount) * h.each), 0);
  const shareValue = data.vault?.sharePrice != null ? micro(data.shares) * micro(data.vault.sharePrice) : null;
  const locksWorth = data.locks.reduce((a, r) => a + lockWorth(r.value), 0);
  const worth = claimsWorth + locksWorth + (shareValue ?? 0);
  const empty = data.holdings.length === 0 && data.locks.length === 0 && data.shares === 0n;

  // One wallet action at a time: `key` marks the busy button, `done` is the success line.
  const act = async (key: string, done: string, failed: string, send: () => Promise<string>) => {
    setBusy(key);
    setMsg(null);
    try {
      const sig = await send();
      setMsg({ sig, done });
      await refresh();
    } catch (e) {
      const m = e instanceof Error ? e.message : String(e);
      setMsg({ error: /reject|denied|cancel/i.test(m) ? "You cancelled the transaction in your wallet." : `${failed}: ${m.slice(0, 160)}` });
    } finally {
      setBusy(null);
    }
  };

  const redeem = (h: Holding) =>
    act(`${h.s.address.toBase58()}-${h.side}`, "Redeemed", "Redeem failed", () =>
      redeemAll(connection, wallet, h.s, h.side === 0 ? h.amount : 0n, h.side === 1 ? h.amount : 0n),
    );

  // A sale accepts 1% less if the pool moved; a redeem pays exactly the settled value.
  const close = (r: LockRow) =>
    act(`close-${r.l.address.toBase58()}`, "Lock closed", "Close failed", () => {
      const usdc = r.value && "usdc" in r.value ? r.value.usdc : 0n;
      return closeLock(connection, wallet, r.s, r.l, r.value?.how === "sell" ? (usdc * 99n) / 100n : usdc);
    });

  if (empty)
    return (
      <section className="mt-10 flex flex-col items-center gap-4 rounded-[36px] bg-surface px-6 py-16 text-center">
        <Image src="/landing/clam-renter.jpg" alt="" width={96} height={96} className="size-24 rounded-full object-cover" />
        <h2 className="text-[32px] font-extrabold">No positions yet</h2>
        <p className="max-w-[440px] text-ink-2">
          Lock your GPU bill or revenue, buy a side in the Market, or fund the vault. Everything you hold shows up here.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Button href="/lock/bill">Lock my bill</Button>
          <Button href="/market" variant="secondary">
            Browse the Market
          </Button>
        </div>
      </section>
    );

  return (
    <>
      <div className="flex flex-col gap-1 rounded-[32px] bg-surface p-6 md:p-8">
        <span className="text-[13px] text-ink-2">Worth now</span>
        <span className="font-mono text-[32px] md:text-[40px]">{amount2(worth)} tUSDC</span>
        {data.indexTs > 0 && <span className="text-[13px] text-muted">Valued at the {when(data.indexTs, now)} index</span>}
      </div>

      {msg && (
        <div className="mt-6">
          {msg.error ? (
            <p className="rounded-[14px] bg-[#fbe7e3] px-4 py-3 text-sm text-down">{msg.error}</p>
          ) : (
            <a
              href={`https://explorer.solana.com/tx/${msg.sig}?cluster=devnet`}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-2 rounded-[14px] bg-[#dff3ea] px-4 py-3 text-sm font-semibold text-up"
            >
              <Icon name="check" className="size-4" />
              {msg.done}. See the transaction
            </a>
          )}
        </div>
      )}

      <Section title="Locks" note="Claims held for you inside a lock">
        {data.locks.length === 0 ? (
          <p className="rounded-[32px] bg-surface p-6 text-sm text-ink-2 md:p-8">
            No open locks. <Link href="/lock/bill" className="font-semibold text-ink underline">Lock your bill</Link> or{" "}
            <Link href="/lock/revenue" className="font-semibold text-ink underline">your revenue</Link>.
          </p>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {data.locks.map((r) => {
              const id = r.l.address.toBase58();
              const v = r.value;
              const bill = r.l.side === 0;
              const status = r.s.settled
                ? `Settled, average $${micro(r.s.avg).toFixed(4)}`
                : now >= r.s.closeTs
                  ? `Closed, settles ${when(r.s.expiryTs, now)}`
                  : `Open, closes ${when(r.s.closeTs, now)}`;
              const value =
                v === null
                  ? "n/a"
                  : v.how === "waits_for_settlement"
                    ? "Waits for settlement"
                    : v.how === "blocked"
                      ? `Pool cannot buy now (${v.blocked})`
                      : `${amount2(micro(v.usdc))} tUSDC`;
              const canClose = v !== null && (v.how === "sell" || v.how === "redeem");
              return (
                <article key={id} className="flex flex-col gap-4 rounded-[32px] bg-surface p-6 md:p-7">
                  <div className="flex items-start justify-between gap-3">
                    <span className="flex flex-col gap-0.5">
                      <span className="font-bold">
                        {bill ? "Bill Lock" : "Revenue Lock"}, {seriesName(r.s)}
                      </span>
                      <span className="text-[13px] text-ink-2">{status}</span>
                    </span>
                    <span className={`rounded-full px-3 py-1 text-[13px] font-bold ${bill ? "bg-[#dff3ea] text-up" : "bg-[#fbe7e3] text-down"}`}>
                      {bill ? "UP" : "DOWN"}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    {(
                      [
                        ["Claims held", amount2(micro(r.l.escrowAmount))],
                        ["Paid", `${amount2(micro(r.l.paid))} tUSDC`],
                        ["GPU-hours per period", `${r.l.hours}`],
                        [bill ? "Your rate" : "Your earnings", r.l.refRate > 0n ? `$${micro(r.l.refRate).toFixed(4)} /hr` : "n/a"],
                      ] as const
                    ).map(([k, val]) => (
                      <span key={k} className="flex flex-col gap-0.5">
                        <span className="text-[13px] text-ink-2">{k}</span>
                        <span className="font-mono">{val}</span>
                      </span>
                    ))}
                  </div>
                  <div className="flex flex-col gap-1 rounded-[18px] bg-surface-2 p-4">
                    <span className="text-[13px] text-ink-2">{v?.how === "redeem" ? "Redeem pays" : "Close pays now"}</span>
                    <span className="font-mono text-xl">{value}</span>
                  </div>
                  <label className="flex items-center gap-2.5 text-sm">
                    <input
                      type="checkbox"
                      checked={r.l.autoRoll}
                      disabled={busy !== null}
                      onChange={(e) => act(`roll-${id}`, `Auto-roll turned ${e.target.checked ? "on" : "off"}`, "Auto-roll change failed", () => setAutoRoll(connection, wallet, r.l, e.target.checked))}
                      className="size-4 accent-ink"
                    />
                    {busy === `roll-${id}` ? "Waiting for your wallet..." : "Roll into the next series after settlement"}
                  </label>
                  <div className="flex flex-wrap gap-3">
                    <button
                      onClick={() => close(r)}
                      disabled={busy !== null || !canClose}
                      className="h-11 rounded-full bg-ink px-5 text-sm font-semibold text-white disabled:bg-line disabled:text-muted"
                    >
                      {busy === `close-${id}` ? "Waiting..." : v?.how === "redeem" ? "Close and redeem" : "Close and sell"}
                    </button>
                    <button
                      onClick={() => act(`out-${id}`, "Claims moved to your wallet", "Withdraw failed", () => withdrawLockClaims(connection, wallet, r.s, r.l))}
                      disabled={busy !== null}
                      className="h-11 rounded-full bg-surface px-5 text-sm font-semibold ring-1 ring-line disabled:opacity-60"
                    >
                      {busy === `out-${id}` ? "Waiting..." : "Move claims to wallet"}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </Section>

      <Section title="Claims in your wallet" note="Bought or minted, not inside a lock">
        {data.holdings.length === 0 ? (
          <p className="rounded-[32px] bg-surface p-6 text-sm text-ink-2 md:p-8">No claims in this wallet.</p>
        ) : (
          <div className="overflow-x-auto rounded-[32px] bg-surface px-6 py-3 md:px-8">
            <table className="w-full min-w-[760px] text-left">
              <thead>
                <tr className="border-b border-line text-sm text-ink-2">
                  <th className="px-1 py-4 font-semibold">Series</th>
                  <th className="px-1 py-4 font-semibold">Side</th>
                  <th className="px-1 py-4 font-semibold">Amount</th>
                  <th className="px-1 py-4 font-semibold">Value each</th>
                  <th className="px-1 py-4 font-semibold">Worth</th>
                  <th className="w-44 px-1 py-4" />
                </tr>
              </thead>
              <tbody>
                {data.holdings.map((h) => {
                  const key = `${h.s.address.toBase58()}-${h.side}`;
                  const worthRow = h.each === null ? null : micro(h.amount) * h.each;
                  return (
                    <tr key={key} className="border-b border-line last:border-0">
                      <td className="px-1 py-4">
                        <span className="flex flex-col gap-0.5">
                          <span className="font-bold">{seriesName(h.s)}</span>
                          <span className="text-[13px] text-ink-2">
                            {h.s.settled
                              ? `Settled, average $${micro(h.s.avg).toFixed(4)}`
                              : now >= h.s.closeTs
                                ? `Closed, settles ${when(h.s.expiryTs, now)}`
                                : `Open, closes ${when(h.s.closeTs, now)}`}
                          </span>
                        </span>
                      </td>
                      <td className={`px-1 py-4 font-bold ${h.side === 0 ? "text-up" : "text-down"}`}>{h.side === 0 ? "UP" : "DOWN"}</td>
                      <td className="px-1 py-4 font-mono">{amount2(micro(h.amount))}</td>
                      <td className="px-1 py-4 font-mono">{h.each === null ? "n/a" : p4(h.each)}</td>
                      <td className="px-1 py-4 font-mono">{worthRow === null ? "n/a" : `${amount2(worthRow)} tUSDC`}</td>
                      <td className="px-1 py-3 text-right">
                        {h.s.settled ? (
                          <button
                            onClick={() => redeem(h)}
                            disabled={busy !== null}
                            className="h-11 rounded-full bg-ink px-5 text-sm font-semibold text-white disabled:opacity-60"
                          >
                            {busy === key ? "Waiting..." : `Redeem ${worthRow === null ? "" : amount2(worthRow)}`}
                          </button>
                        ) : (
                          <Button href={`/market/${h.s.address.toBase58()}`} variant="secondary">
                            Trade
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Section>

      <Section title="Vault" note="Your share of the vault">
        <div className="flex flex-wrap items-center gap-6 rounded-[32px] bg-surface p-6 md:p-8">
          {(
            [
              ["Shares", amount2(micro(data.shares))],
              ["Share price", data.vault?.sharePrice != null ? micro(data.vault.sharePrice).toFixed(6) : "n/a"],
              ["Worth now", shareValue === null ? "n/a" : `${amount2(shareValue)} tUSDC`],
              [
                "Free to withdraw",
                shareValue === null || !data.vault ? "n/a" : `${amount2(Math.min(shareValue, micro(data.vault.idle)))} tUSDC`,
              ],
            ] as const
          ).map(([k, v]) => (
            <div key={k} className="flex min-w-[150px] flex-1 flex-col gap-1">
              <span className="text-[13px] text-ink-2">{k}</span>
              <span className="font-mono text-lg">{v}</span>
            </div>
          ))}
          <Button href="/vault" variant="secondary">
            Open the vault
          </Button>
        </div>
      </Section>
    </>
  );
}
