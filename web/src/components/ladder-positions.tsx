"use client";

import { CLASS_H100, KIND_DAILY, LADDER_AUTHORITY, type LadderMarket, listLadderMarkets, listSeries } from "@clamp/sdk";
import { useAnchorWallet, useConnection } from "@solana/wallet-adapter-react";
import { TOKEN_PROGRAM_ID } from "@solana/spl-token";
import { useCallback, useEffect, useRef, useState } from "react";
import { amount2, micro } from "@/lib/market";
import { claimLadder, type LadderClaim, ladderClaims, plainTxError } from "@/lib/pm-amm";
import { Button } from "./button";
import { Icon, type IconName } from "./icon";

/** The settled H100 daily series a resolved market was decided by: its proof page and average. */
type Proof = { series: string; avg: bigint };
type Row = { m: LadderMarket; side: "yes" | "no"; amount: bigint; proof?: Proof };

const usd2 = (v: bigint) => `$${micro(v).toFixed(2)}`;
const usd4 = (v: bigint) => `$${micro(v).toFixed(4)}`;
const day = (date: string) =>
  date === new Date().toISOString().slice(0, 10) ? "today" : new Date(`${date}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const hhmm = (ts: number) => new Date(ts * 1000).toISOString().slice(11, 16);

/**
 * Positions · With price markets: the wallet's Yes and No shares in the ladder markets, with the result and
 * the claim once a market is resolved. Renders nothing for a wallet without shares; `onCount` tells the page.
 */
export function LadderPositions({ onCount }: { onCount: (n: number) => void }) {
  const { connection } = useConnection();
  const wallet = useAnchorWallet();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [claims, setClaims] = useState<LadderClaim[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ sig?: string; error?: string } | null>(null);
  const failures = useRef(0);

  const refresh = useCallback(async () => {
    if (!wallet) {
      setClaims([]);
      return setRows([]);
    }
    try {
      const [markets, accounts] = await Promise.all([
        listLadderMarkets(connection, LADDER_AUTHORITY),
        connection.getParsedTokenAccountsByOwner(wallet.publicKey, { programId: TOKEN_PROGRAM_ID }),
      ]);
      // Past claims are extra: a failed read leaves the list as it was and never hides the shares.
      ladderClaims(connection, wallet.publicKey, markets).then(setClaims, () => {});
      const balance = new Map<string, bigint>();
      for (const a of accounts.value) {
        const info = a.account.data.parsed.info as { mint: string; tokenAmount: { amount: string } };
        balance.set(info.mint, (balance.get(info.mint) ?? 0n) + BigInt(info.tokenAmount.amount));
      }
      const out: Row[] = [];
      for (const m of markets)
        for (const side of ["yes", "no"] as const) {
          const amount = balance.get((side === "yes" ? m.yesMint : m.noMint).toBase58()) ?? 0n;
          if (amount > 0n) out.push({ m, side, amount });
        }
      // A resolved market was decided by the settled H100 daily series of its day (the worker matches by expiry date).
      if (out.some((r) => r.m.resolved)) {
        const proofs = new Map<string, Proof>();
        for (const s of await listSeries(connection, { classId: CLASS_H100, kind: KIND_DAILY }).catch(() => []))
          if (s.settled) proofs.set(new Date(s.expiryTs * 1000).toISOString().slice(0, 10), { series: s.address.toBase58(), avg: s.avg });
        for (const r of out) if (r.m.resolved) r.proof = proofs.get(r.m.date);
      }
      // Open first, newest day first.
      out.sort((a, b) => Number(a.m.resolved) - Number(b.m.resolved) || b.m.date.localeCompare(a.m.date));
      failures.current = 0;
      setRows(out);
    } catch {
      // A failed read is "not known yet", not "no shares": devnet RPC often refuses the market scan on a busy
      // page load, and reporting 0 then flashed the empty page. Retry a few times before giving up.
      // ponytail: fixed 3 tries 1.5 s apart, back off if the RPC needs longer.
      if (failures.current++ < 3) setTimeout(refresh, 1500);
      else setRows((r) => r ?? []);
    }
  }, [connection, wallet]);

  useEffect(() => {
    refresh();
  }, [refresh]);
  // Claims count too: after the last claim the page must not swap to its empty state (that would drop the message).
  // Silent until the first read: the page mounts a second copy when it leaves its empty state, and a 0 from that
  // copy while it loads would swap the page back to empty, in a loop (the page blinked between the two).
  useEffect(() => {
    if (rows !== null) onCount(rows.length + claims.length + (msg ? 1 : 0));
  }, [rows, claims, msg, onCount]);

  // A claim burns the winning shares, so the claimed row drops out: keep the section while its message or past claims show.
  if (!rows?.length && !msg && claims.length === 0) return null;
  const now = Date.now() / 1000;

  const claim = async (r: Row) => {
    if (!wallet) return;
    setBusy(r.m.address.toBase58());
    setMsg(null);
    try {
      setMsg({ sig: await claimLadder(connection, wallet, r.m) });
      await refresh();
    } catch (e) {
      setMsg({ error: plainTxError(e) });
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="mt-8 flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-2 px-2">
        <h2 className="text-[26px] font-extrabold">Price markets</h2>
        <span className="text-sm text-ink-2">Yes and No on the pm-AMM, paid in test mUSDC</span>
      </div>
      {msg &&
        (msg.error ? (
          <p className="rounded-[14px] bg-[#fbe7e3] px-4 py-3 text-sm text-down">{msg.error}</p>
        ) : (
          <a
            href={`https://explorer.solana.com/tx/${msg.sig}?cluster=devnet`}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-2 rounded-[14px] bg-[#dff3ea] px-4 py-3 text-sm font-semibold text-up"
          >
            <Icon name="check" className="size-4" />
            Winnings claimed. See the transaction
          </a>
        ))}
      {!!rows?.length && (
      <div className="overflow-x-auto rounded-[36px] bg-surface px-6 py-3 md:px-8">
        <table className="w-full min-w-[860px] text-left">
          <thead>
            <tr className="border-b border-line text-[13px] text-muted">
              <th className="px-1 py-[18px] font-normal">Market</th>
              <th className="px-1 py-[18px] font-normal">Side</th>
              <th className="px-1 py-[18px] font-normal">Holds</th>
              <th className="px-1 py-[18px] font-normal">Result</th>
              <th className="w-[230px] px-1 py-[18px]" />
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const key = `${r.m.address.toBase58()}-${r.side}`;
              const each = r.side === "yes" ? r.m.priceYes : 1 - r.m.priceYes;
              const won = r.m.resolved && r.m.winner === r.side;
              const strike = usd2(r.m.strike);
              const tag: [string, IconName, string] = !r.m.resolved
                ? now < r.m.endTs
                  ? ["Trading", "clock", "bg-surface-2 text-ink-2"]
                  : ["Waiting for settlement", "hourglass", "bg-surface-2 text-ink-2"]
                : won
                  ? ["Won", "check", "bg-[#e3f5ec] text-up"]
                  : ["Lost", "x", "bg-[#fce7e3] text-down"];
              const sub = !r.m.resolved
                ? now < r.m.endTs
                  ? `Worth ${amount2(micro(r.amount) * each)} mUSDC now, closes ${hhmm(r.m.endTs)} UTC`
                  : "Trading closed, resolves after the series settles"
                : r.proof
                  ? `Settled average ${usd4(r.proof.avg)}, ${r.m.winner === "yes" ? "above" : "not above"} ${strike}`
                  : `Settled average ${r.m.winner === "yes" ? "above" : "not above"} ${strike}`;
              const proofHref = r.proof ? `/proof/${r.proof.series}` : "/market?view=settled&class=2";
              return (
                <tr key={key} className="border-b border-line last:border-0">
                  <td className="px-1 py-[18px]">
                    <span className="flex flex-col gap-1">
                      <span className="text-base font-bold">Average ends above {strike}?</span>
                      <span className="text-[13px] text-muted">H100, {day(r.m.date)}</span>
                    </span>
                  </td>
                  <td className={`px-1 py-[18px] text-[15px] font-semibold ${r.side === "yes" ? "text-up" : "text-down"}`}>{r.side === "yes" ? "Yes" : "No"}</td>
                  <td className="px-1 py-[18px] font-mono text-[15px]">{amount2(micro(r.amount))}</td>
                  <td className="px-1 py-[18px]">
                    <span className="flex flex-col items-start gap-1.5">
                      <span className={`flex items-center gap-2 rounded-full px-3.5 py-2 text-sm font-semibold ${tag[2]}`}>
                        <Icon name={tag[1]} className="size-3.5" />
                        {tag[0]}
                      </span>
                      <span className="text-[13px] text-muted">{sub}</span>
                    </span>
                  </td>
                  <td className="px-1 py-[18px]">
                    <div className="flex items-center justify-end gap-4">
                      {won && (
                        <a href={proofHref} className="text-sm font-semibold text-ink-2 underline-offset-4 hover:text-brand hover:underline">
                          Proof
                        </a>
                      )}
                      {won ? (
                        <button
                          onClick={() => claim(r)}
                          disabled={busy !== null}
                          className="group flex h-12 w-fit items-center gap-3 rounded-full bg-ink py-1.5 pr-1.5 pl-[22px] text-[15px] font-medium text-white transition-colors enabled:hover:bg-brand disabled:opacity-60"
                        >
                          {busy === r.m.address.toBase58() ? "Waiting..." : `Claim ${amount2(micro(r.amount))} mUSDC`}
                          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-white text-ink">
                            <Icon name="arrow-up-right" className="size-[17px]" />
                          </span>
                        </button>
                      ) : r.m.resolved ? (
                        <Button href={proofHref} variant="secondary">
                          Check the proof
                        </Button>
                      ) : (
                        <Button href="/markets" variant="secondary">
                          {now < r.m.endTs ? "Sell" : "Open"}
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
      {claims.length > 0 && (
        <div className="overflow-x-auto rounded-[36px] bg-surface px-6 py-3 md:px-8">
          <table className="w-full min-w-[860px] text-left">
            <thead>
              <tr className="border-b border-line text-[13px] text-muted">
                <th className="px-1 py-[18px] font-normal">Claimed</th>
                <th className="px-1 py-[18px] font-normal">Paid</th>
                <th className="px-1 py-[18px] font-normal">When</th>
                <th className="w-[230px] px-1 py-[18px]" />
              </tr>
            </thead>
            <tbody>
              {claims.map((c) => (
                <tr key={c.sig} className="border-b border-line last:border-0">
                  <td className="px-1 py-[18px]">
                    <span className="flex flex-col gap-1">
                      <span className="text-base font-bold">Average ends above {usd2(c.m.strike)}?</span>
                      <span className="text-[13px] text-muted">
                        H100, {day(c.m.date)}, {c.m.winner === "yes" ? "Yes" : "No"} won
                      </span>
                    </span>
                  </td>
                  <td className="px-1 py-[18px] font-mono text-[15px] text-up">+{amount2(micro(c.musdc))} mUSDC</td>
                  <td className="px-1 py-[18px] text-[15px] text-ink-2">{c.ts ? `${new Date(c.ts * 1000).toISOString().slice(0, 16).replace("T", " ")} UTC` : ""}</td>
                  <td className="px-1 py-[18px]">
                    <div className="flex justify-end">
                      <a
                        href={`https://explorer.solana.com/tx/${c.sig}?cluster=devnet`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-sm font-semibold text-ink-2 underline-offset-4 hover:text-brand hover:underline"
                      >
                        Transaction
                      </a>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
