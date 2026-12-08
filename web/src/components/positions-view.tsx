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
import { useAnchorWallet, useConnection, useWallet } from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";
import { TOKEN_PROGRAM_ID } from "@solana/spl-token";
import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { dayMonth, hhmm, when } from "@/lib/index-data";
import { usd4 } from "@/lib/live-index";
import { amount2, KIND_NAMES, micro, p4, poolPrices, ppm, seriesName } from "@/lib/market";
import { closeLock, redeemAll, setAutoRoll, withdrawLockClaims } from "@/lib/market-tx";
import { Button } from "./button";
import { Icon } from "./icon";
import { LadderPositions } from "./ladder-positions";
import { Switch } from "./switch";

type Holding = { s: SeriesView; side: 0 | 1; amount: bigint; each: number | null };
type LockRow = { l: LockView; s: SeriesView; value: LockValueNow | null };
type Data = { holdings: Holding[]; locks: LockRow[]; vault: VaultView | null; shares: bigint; indexTs: number };

const lockWorth = (v: LockValueNow | null) => (v && "usdc" in v ? micro(v.usdc) : 0);
const at = (ts: number) => `${dayMonth(ts)}, ${hhmm(ts)} UTC`;

// The pill buttons of the design system, for actions that are buttons rather than links.
const pill = "group flex h-12 w-fit items-center gap-3 rounded-full py-1.5 pr-1.5 pl-[22px] text-[15px] font-medium transition-colors";
const circle = "grid size-9 shrink-0 place-items-center rounded-full";

function Section({ title, note, children }: { title: string; note: string; children: React.ReactNode }) {
  return (
    <section className="mt-8 flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-2 px-2">
        <h2 className="text-[26px] font-extrabold">{title}</h2>
        <span className="text-sm text-ink-2">{note}</span>
      </div>
      {children}
    </section>
  );
}

/** The yellow Warning of the design system. */
function Warning({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div role="status" className="flex gap-4 rounded-[24px] bg-[#fdf3d7] p-5 text-[#5c4300]">
      <Icon name="triangle-alert" className="size-[22px] shrink-0 text-[#8a6400]" />
      <div className="flex flex-col gap-1.5">
        <p className="text-base font-extrabold">{title}</p>
        <p className="text-sm">{children}</p>
      </div>
    </div>
  );
}

/** Page head (9 · Positions): title on the left, what the wallet is worth on the right. */
function Header({ worth, indexTs, now }: { worth?: number; indexTs?: number; now: number }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-6 px-2 pt-6 pb-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-[44px] leading-[1.05] font-extrabold tracking-[-1.5px] md:text-[56px]">Positions</h1>
        <p className="text-base leading-normal text-ink-2">
          Everything this wallet holds, valued at the {indexTs ? when(indexTs, now) : "latest"} index.
        </p>
      </div>
      {worth !== undefined && (
        <div className="flex flex-col items-end gap-1">
          <span className="text-sm text-ink-2">Worth now</span>
          <span className="font-mono text-[32px] leading-none md:text-[40px]">{amount2(worth)} tUSDC</span>
        </div>
      )}
    </header>
  );
}

/** Shapes of the page (head, a lock card, the claims table) while the first reads come in. No numbers are guessed. */
function Skeleton() {
  return (
    <div aria-busy className="animate-pulse">
      <div className="flex flex-wrap items-end justify-between gap-6 px-2 pt-6 pb-6">
        <div className="flex flex-col gap-3">
          <div className="h-14 w-64 rounded-2xl bg-line" />
          <div className="h-5 w-80 max-w-full rounded-full bg-line" />
        </div>
        <div className="flex flex-col items-end gap-2">
          <div className="h-4 w-20 rounded-full bg-line" />
          <div className="h-10 w-52 rounded-2xl bg-line" />
        </div>
      </div>
      {[0, 1].map((i) => (
        <section key={i} className="mt-8 flex flex-col gap-4">
          <div className="mx-2 h-8 w-40 rounded-xl bg-line" />
          <div className="flex flex-col gap-4 rounded-[36px] bg-surface p-6 md:p-7">
            <div className="h-7 w-72 max-w-full rounded-xl bg-surface-2" />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {[0, 1, 2, 3].map((j) => (
                <div key={j} className="h-[76px] rounded-[20px] bg-surface-2" />
              ))}
            </div>
          </div>
        </section>
      ))}
    </div>
  );
}

/** Everything the connected wallet holds: locks, claims per series, vault shares. */
export function PositionsView() {
  const { connection } = useConnection();
  const wallet = useAnchorWallet();
  // The wallet picked last time, restored from local storage: auto-connect is still running while it is set and
  // nothing is connected (a failed auto-connect clears it). Read only after mount, the server cannot know it.
  const { wallet: picked } = useWallet();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const { setVisible } = useWalletModal();
  const [data, setData] = useState<Data | null | "error">(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ sig?: string; done?: string; error?: string } | null>(null);
  // The lock whose "Close the lock" step is open (the review before the transaction).
  const [closing, setClosing] = useState<string | null>(null);
  // Shares in the pm-AMM price markets, counted by LadderPositions; null until its first read.
  const [pmCount, setPmCount] = useState<number | null>(null);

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

  const now = Math.floor(Date.now() / 1000);

  if (!wallet && (!mounted || picked)) return <Skeleton />;
  if (!wallet)
    return (
      <>
        <Header now={now} />
        <section className="flex flex-col items-center gap-4 rounded-[36px] bg-surface px-6 py-14 text-center">
          <Image src="/landing/clam-renter.jpg" alt="" width={96} height={96} className="size-24 rounded-full object-cover" />
          <h2 className="text-[28px] font-extrabold">Connect a wallet to see your positions</h2>
          <p className="max-w-[440px] text-ink-2">Claims, locks and vault shares of the connected wallet show up here.</p>
          <button onClick={() => setVisible(true)} className={`${pill} bg-ink text-white hover:bg-brand`}>
            Connect wallet
            <span className={`${circle} bg-white text-ink`}>
              <Icon name="arrow-up-right" className="size-[17px]" />
            </span>
          </button>
        </section>
      </>
    );
  if (data === null) return <Skeleton />;
  if (data === "error")
    return (
      <>
        <Header now={now} />
        <p className="rounded-[32px] bg-surface p-8 text-ink-2">Your positions cannot be read from Solana right now.</p>
      </>
    );

  const claimsWorth = data.holdings.reduce((a, h) => a + (h.each === null ? 0 : micro(h.amount) * h.each), 0);
  const shareValue = data.vault?.sharePrice != null ? micro(data.shares) * micro(data.vault.sharePrice) : null;
  const locksWorth = data.locks.reduce((a, r) => a + lockWorth(r.value), 0);
  const worth = claimsWorth + locksWorth + (shareValue ?? 0);
  // Nothing outside the price markets, and none in them either (or not read yet: then the page waits, not "empty").
  const empty = data.holdings.length === 0 && data.locks.length === 0 && data.shares === 0n && !pmCount;

  // One wallet action at a time: `key` marks the busy button, `done` is the success line.
  const act = async (key: string, done: string, failed: string, send: () => Promise<string>) => {
    setBusy(key);
    setMsg(null);
    try {
      const sig = await send();
      setMsg({ sig, done });
      setClosing(null);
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
  const minOut = (r: LockRow) => {
    const usdc = r.value && "usdc" in r.value ? r.value.usdc : 0n;
    return r.value?.how === "sell" ? (usdc * 99n) / 100n : usdc;
  };
  const close = (r: LockRow) =>
    act(`close-${r.l.address.toBase58()}`, "Lock closed", "Close failed", () => closeLock(connection, wallet, r.s, r.l, minOut(r)));

  if (empty)
    return (
      <>
        {/* Until the price market shares are read the page is not known to be empty: keep the skeleton. */}
        {pmCount === null ? <Skeleton /> : <Header worth={0} indexTs={data.indexTs} now={now} />}
        {/* Reads the price market shares; renders nothing while there are none. Same place in both cases, so it never remounts. */}
        <LadderPositions onCount={setPmCount} />
        {pmCount !== null && (
          <section className="flex flex-col items-center gap-4 rounded-[36px] bg-surface px-6 py-14 text-center">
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
        )}
      </>
    );

  return (
    <>
      <Header worth={worth} indexTs={data.indexTs} now={now} />

      {msg && (
        <div className="mb-2">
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
          <p className="rounded-[32px] bg-surface p-6 text-sm text-ink-2 md:p-7">
            No open locks. <Link href="/lock/bill" className="font-semibold text-ink underline">Lock your bill</Link> or{" "}
            <Link href="/lock/revenue" className="font-semibold text-ink underline">your revenue</Link>.
          </p>
        ) : (
          data.locks.map((r) => {
            const id = r.l.address.toBase58();
            const v = r.value;
            const bill = r.l.side === 0;
            const side = bill ? "UP" : "DOWN";
            const kind = KIND_NAMES[r.s.kind]?.toLowerCase() ?? "next";
            const held = micro(r.l.escrowAmount);
            const tag = r.s.settled
              ? { label: "Settled", icon: "check" as const, cls: "bg-surface-2 text-ink-2" }
              : now >= r.s.closeTs
                ? { label: "Settling", icon: "clock" as const, cls: "bg-[#fdf3d7] text-[#8a6400]" }
                : { label: "Locked", icon: "lock" as const, cls: "bg-[#e3f5ec] text-up" };
            const worthNow =
              v === null
                ? "n/a"
                : v.how === "waits_for_settlement"
                  ? "after settlement"
                  : v.how === "blocked"
                    ? "pool busy"
                    : `${amount2(micro(v.usdc))} tUSDC`;
            // What the claims pay at the end of the period (spec 10.2): all, half or none of the held claims.
            const [hiPays, loPays] = bill ? [held, 0] : [0, held];
            const outcomes = [
              [`Average ends at ${usd4(micro(r.s.upper))} or above`, hiPays],
              ["Average ends mid band", held / 2],
              [`Average ends at ${usd4(micro(r.s.lower))} or below`, loPays],
            ] as const;
            const open = closing === id;
            const canClose = v !== null && (v.how === "sell" || v.how === "redeem");
            return (
              <article key={id} className="flex flex-col gap-6 rounded-[36px] bg-surface p-6 md:p-7 lg:flex-row lg:gap-8">
                <div className="flex min-w-0 flex-1 flex-col gap-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <h3 className="text-[22px] font-extrabold">
                      {bill ? "Bill Lock" : "Revenue Lock"}, {seriesName(r.s)}
                    </h3>
                    <span className={`flex items-center gap-2 rounded-full px-3.5 py-2 text-sm font-semibold ${tag.cls}`}>
                      <Icon name={tag.icon} className="size-3.5" />
                      {tag.label}
                    </span>
                  </div>
                  {/* Phones: one row per stat, label left and value right, so the values are not cut. */}
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 sm:gap-3 xl:grid-cols-4">
                    {(
                      [
                        ["Holds", `${amount2(held)} ${side}`],
                        ["Paid", `${amount2(micro(r.l.paid))} tUSDC`],
                        ["Worth now", worthNow],
                        ["Ends", at(r.s.expiryTs)],
                      ] as const
                    ).map(([k, val]) => (
                      <div
                        key={k}
                        className="flex min-w-0 items-baseline justify-between gap-3 rounded-[20px] bg-surface-2 px-4 py-3 sm:flex-col sm:items-start sm:justify-start sm:gap-1 sm:p-4"
                      >
                        <span className="shrink-0 text-[13px] text-ink-2">{k}</span>
                        {/* Wraps inside the pill: a narrow column (four stats next to the actions) cannot fit "8 Dec, 17:16 UTC" on one line. */}
                        <span className="max-w-full font-mono text-base break-words sm:text-[19px]">{val}</span>
                      </div>
                    ))}
                  </div>
                  <Switch
                    on={r.l.autoRoll}
                    disabled={busy !== null}
                    onChange={(on) =>
                      act(`roll-${id}`, `Auto-roll turned ${on ? "on" : "off"}`, "Auto-roll change failed", () => setAutoRoll(connection, wallet, r.l, on))
                    }
                    label={busy === `roll-${id}` ? "Waiting for your wallet..." : `Roll into the next ${kind} series`}
                  />
                </div>

                <div className="flex w-full flex-col gap-3 lg:w-[440px] lg:shrink-0">
                  {open && !canClose ? (
                    <>
                      <Warning title="This lock can't close right now">
                        {v?.how === "blocked"
                          ? "The pool cannot take this sale right now. Try again in a moment, or move the claims to your wallet."
                          : "Trading stopped at the series close and settlement has not run yet. Once it settles, closing redeems the claims at their final value."}
                      </Warning>
                      <button onClick={() => setClosing(null)} className="h-12 w-fit px-2 text-[15px] font-medium hover:text-ink-2">
                        Back
                      </button>
                    </>
                  ) : open && v && "usdc" in v ? (
                    // The review before the transaction (9 · Positions, Closing a lock early).
                    <div className="flex flex-col gap-4 rounded-[24px] bg-surface-2 p-5">
                      <div className="flex flex-col gap-1">
                        <p className="text-lg font-extrabold">Close your {bill ? "bill" : "revenue"} lock</p>
                        <p className="text-sm text-ink-2">
                          {v.how === "sell"
                            ? "Before the series closes, Clamp sells the claims back to the pool and pays you."
                            : "The series has settled, so Clamp redeems the claims at their final value and pays you."}
                        </p>
                      </div>
                      {(
                        [
                          [v.how === "sell" ? "Sell" : "Redeem", `${amount2(held)} ${side}`],
                          ["Price now", held > 0 ? `about ${(micro(v.usdc) / held).toFixed(2)}` : "n/a"],
                          [v.how === "sell" ? `Fee, ${Number(r.s.tradeFeeBps) / 100}%` : "Fee", v.how === "sell" ? `${amount2(micro(v.fee))} tUSDC` : "none"],
                        ] as const
                      ).map(([k, val]) => (
                        <div key={k} className="flex justify-between gap-4 text-[15px]">
                          <span className="text-ink-2">{k}</span>
                          <span className="font-mono">{val}</span>
                        </div>
                      ))}
                      <div className="flex flex-col gap-1 rounded-[18px] bg-surface p-4">
                        <span className="text-[13px] text-ink-2">You receive{v.how === "sell" ? ", at least" : ""}</span>
                        <span className="font-mono text-[28px]">{amount2(micro(minOut(r)))} tUSDC</span>
                      </div>
                      <button
                        onClick={() => close(r)}
                        disabled={busy !== null}
                        className="h-12 rounded-full bg-ink font-semibold text-white transition-colors enabled:hover:bg-brand disabled:bg-[#c9cdd6] disabled:text-ink-2"
                      >
                        {busy === `close-${id}` ? "Waiting for your wallet..." : `Close and receive ${amount2(micro(minOut(r)))} tUSDC`}
                      </button>
                      <button onClick={() => setClosing(null)} className="h-10 text-[15px] font-medium hover:text-ink-2">
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-col rounded-[24px] bg-surface-2 px-5 py-1">
                      {outcomes.map(([k, val]) => (
                        <div key={k} className="flex justify-between gap-4 border-b border-line py-3.5 text-[15px] last:border-0">
                          <span className="text-ink-2">{k}</span>
                          <span className="font-mono">{amount2(val)} tUSDC</span>
                        </div>
                      ))}
                    </div>
                  )}
                  {!open && (
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        onClick={() => setClosing(id)}
                        disabled={busy !== null || v === null}
                        className={`${pill} bg-ink text-white enabled:hover:bg-brand disabled:opacity-60`}
                      >
                        Close the lock
                        <span className={`${circle} bg-white text-ink`}>
                          <Icon name="arrow-up-right" className="size-[17px]" />
                        </span>
                      </button>
                      <button
                        onClick={() =>
                          act(`out-${id}`, "Claims moved to your wallet", "Withdraw failed", () => withdrawLockClaims(connection, wallet, r.s, r.l))
                        }
                        disabled={busy !== null}
                        className="h-12 px-2 text-[15px] font-medium hover:text-ink-2 disabled:opacity-60"
                      >
                        {busy === `out-${id}` ? "Waiting for your wallet..." : "Move claims to wallet"}
                      </button>
                    </div>
                  )}
                </div>
              </article>
            );
          })
        )}
      </Section>

      <Section title="Claims in your wallet" note="Bought or minted, not inside a lock">
        {data.holdings.length === 0 ? (
          <p className="rounded-[32px] bg-surface p-6 text-sm text-ink-2 md:p-7">No claims in this wallet.</p>
        ) : (
          <div className="overflow-x-auto rounded-[36px] bg-surface px-6 py-2 md:px-7">
            <table className="w-full min-w-[820px] text-left">
              <thead>
                <tr className="border-b border-line text-sm text-ink-2">
                  <th className="px-1 py-4 font-semibold">Series</th>
                  <th className="w-[110px] px-1 py-4 font-semibold">Side</th>
                  <th className="w-[150px] px-1 py-4 font-semibold">Amount</th>
                  <th className="w-[150px] px-1 py-4 font-semibold">Value each</th>
                  <th className="w-[170px] px-1 py-4 font-semibold">Worth</th>
                  <th className="w-[200px] px-1 py-4" />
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
                          <span className="text-[17px] font-bold">{seriesName(h.s)}</span>
                          <span className="text-[13px] text-ink-2">
                            {h.s.settled
                              ? `Settled, average $${micro(h.s.avg).toFixed(4)}`
                              : now >= h.s.closeTs
                                ? `Closed, settles ${when(h.s.expiryTs, now)}`
                                : `Open, closes ${when(h.s.closeTs, now)}`}
                          </span>
                        </span>
                      </td>
                      <td className={`px-1 py-4 text-base font-bold ${h.side === 0 ? "text-up" : "text-down"}`}>{h.side === 0 ? "UP" : "DOWN"}</td>
                      <td className="px-1 py-4 font-mono text-base">{amount2(micro(h.amount))}</td>
                      <td className="px-1 py-4 font-mono text-base">{h.each === null ? "n/a" : p4(h.each)}</td>
                      <td className="px-1 py-4 font-mono text-base">{worthRow === null ? "n/a" : `${amount2(worthRow)} tUSDC`}</td>
                      <td className="px-1 py-3">
                        <div className="flex justify-end">
                          {h.s.settled ? (
                            <button
                              onClick={() => redeem(h)}
                              disabled={busy !== null}
                              className={`${pill} bg-ink text-white enabled:hover:bg-brand disabled:opacity-60`}
                            >
                              {busy === key ? "Waiting..." : `Redeem ${worthRow === null ? "" : amount2(worthRow)}`}
                              <span className={`${circle} bg-white text-ink`}>
                                <Icon name="arrow-up-right" className="size-[17px]" />
                              </span>
                            </button>
                          ) : (
                            <Button href={`/market/${h.s.address.toBase58()}`} variant="secondary">
                              Trade
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Section>

      <LadderPositions onCount={setPmCount} />

      <Section title="Vault" note="Your share of the vault">
        <div className="flex flex-wrap items-center gap-6 rounded-[36px] bg-surface p-6 md:p-7">
          {(
            [
              ["Shares", micro(data.shares).toFixed(4)],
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
              <span className="font-mono text-xl">{v}</span>
            </div>
          ))}
          <Button href="/vault">
            Open the vault
          </Button>
        </div>
      </Section>
    </>
  );
}
