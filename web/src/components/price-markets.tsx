"use client";

import { impliedForecast, LADDER_AUTHORITY, type LadderMarket, listLadderMarkets, MUSDC_MINT, quoteLadderBuy, quoteLadderSell } from "@clamp/sdk";
import { getAssociatedTokenAddressSync } from "@solana/spl-token";
import { useAnchorWallet, useConnection } from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";
import { useCallback, useEffect, useState } from "react";
import { amount2, micro } from "@/lib/market";
import { claimLadder, ladderBalances, ladderSwap, plainTxError } from "@/lib/pm-amm";
import { Icon } from "./icon";
import { MusdcFaucet } from "./musdc-faucet";

type Side = "yes" | "no";
type Balances = { musdc: bigint; yes: bigint; no: bigint };

const usd2 = (v: bigint) => `$${micro(v).toFixed(2)}`;
const short = (a: string) => `${a.slice(0, 4)}...${a.slice(-4)}`;
const parseRaw = (t: string) => (/^\d+(\.\d{0,6})?$/.test(t.trim()) ? BigInt(Math.round(Number(t) * 1e6)) : null);

/** The worker's ladder markets of one series day, re-read every 20 s. `undefined` while loading, null when unreadable. */
export function useLadder(date: string | null) {
  const { connection } = useConnection();
  const [markets, setMarkets] = useState<LadderMarket[] | null | undefined>(undefined);
  const refresh = useCallback(async () => {
    if (!date) return setMarkets([]);
    try {
      setMarkets((await listLadderMarkets(connection, LADDER_AUTHORITY)).filter((m) => m.date === date));
    } catch {
      setMarkets((m) => m ?? null);
    }
  }, [connection, date]);
  useEffect(() => {
    refresh();
    const id = setInterval(refresh, 20_000);
    return () => clearInterval(id);
  }, [refresh]);
  return { markets, refresh };
}

type Stat = [string, string, string];

/**
 * 12 · Price markets, Markets · H100 ladder: the "Market expects" stat, the ladder and the trade panel.
 * `children` are the cards under the ladder.
 */
export function PriceMarkets({ date, stats, avgNote, children }: { date: string | null; stats: Stat[]; avgNote: string | null; children: React.ReactNode }) {
  const { markets, refresh } = useLadder(date);
  const [pick, setPick] = useState<{ address: string; side: Side } | null>(null);
  // Highest strike on top, like the design.
  const rows = markets ? [...markets].reverse() : [];
  const selected = rows.find((m) => m.address.toBase58() === pick?.address) ?? rows[Math.floor(rows.length / 2)] ?? null;
  const expected = markets?.length ? impliedForecast(markets.map((m) => ({ strike: m.strike, pYes: m.priceYes }))).expected : null;

  return (
    <>
      <dl className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="flex flex-col gap-1.5 rounded-[28px] bg-ink p-6">
          <dt className="text-sm text-white/70">Market expects</dt>
          <dd className="font-mono text-[26px] text-white">{expected !== null ? `$${micro(expected).toFixed(3)}` : markets === undefined ? "reading..." : "none yet"}</dd>
          <dd className="text-[13px] text-white/50">{expected !== null ? "Average the prices below imply" : "Shows once the markets are live"}</dd>
        </div>
        {stats.map(([k, v, s]) => (
          <div key={k} className="flex flex-col gap-1.5 rounded-[28px] bg-surface p-6">
            <dt className="text-sm text-ink-2">{k}</dt>
            <dd className="font-mono text-[26px]">{v}</dd>
            <dd className="text-[13px] text-muted">{s}</dd>
          </div>
        ))}
      </dl>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_460px]">
        <div className="flex flex-col gap-6">
          <section className="flex flex-col gap-6 rounded-[36px] bg-surface p-6 md:p-9">
            <div className="flex flex-col gap-2">
              <h2 className="text-[22px] font-extrabold">Where the market thinks the average ends</h2>
              {rows.length > 0 && <p className="text-[15px] text-ink-2">The bar is the chance of Yes, from the Yes price. Pick a row to trade it.</p>}
            </div>
            {markets === undefined ? (
              <div className="h-[360px] animate-pulse rounded-[24px] bg-surface-2" />
            ) : markets === null ? (
              <p className="rounded-[24px] bg-surface-2 p-6 text-[15px] text-ink-2">The markets cannot be read from Solana right now. Try again in a minute.</p>
            ) : rows.length === 0 ? (
              <div className="flex flex-col items-start gap-3 rounded-[24px] bg-surface-2 p-6">
                <span className="grid size-12 place-items-center rounded-full bg-brand-soft text-brand">
                  <Icon name="calendar-clock" className="size-[22px]" />
                </span>
                <p className="text-lg font-extrabold">No markets open yet</p>
                <p className="max-w-[560px] text-[15px] leading-normal text-ink-2">
                  Five Yes or No markets open together with an H100 daily series, each one at a different price around the band&apos;s
                  center. They show up here as soon as they are live on devnet.
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <div className="hidden grid-cols-[150px_minmax(0,1fr)_96px_96px] gap-5 px-5 text-[13px] text-muted md:grid">
                  <span>Average ends above</span>
                  <span>Chance of Yes</span>
                  <span>Yes</span>
                  <span>No</span>
                </div>
                {rows.map((m) => {
                  const on = m === selected;
                  const pct = Math.round(m.priceYes * 100);
                  const choose = (side: Side) => setPick({ address: m.address.toBase58(), side });
                  return (
                    <div
                      key={m.address.toBase58()}
                      role="radio"
                      aria-checked={on}
                      tabIndex={0}
                      onClick={() => choose(pick?.side ?? "yes")}
                      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && choose(pick?.side ?? "yes")}
                      className={`grid cursor-pointer grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-4 gap-y-3 rounded-[20px] bg-surface px-5 py-4 ring-1 md:grid-cols-[150px_minmax(0,1fr)_96px_96px] md:gap-5 ${on ? "ring-2 ring-ink" : "ring-line hover:ring-ink-2"}`}
                    >
                      <span className="font-mono text-[22px]">{usd2(m.strike)}</span>
                      <span className="order-last col-span-3 flex items-center gap-3 md:order-none md:col-span-1">
                        <span className="h-3 flex-1 overflow-hidden rounded-full bg-surface-2">
                          <span className="block h-full rounded-full bg-brand" style={{ width: `${pct}%` }} />
                        </span>
                        <span className="w-11 text-right font-mono">{pct}%</span>
                      </span>
                      {(["yes", "no"] as const).map((side) => (
                        <button
                          key={side}
                          onClick={(e) => {
                            e.stopPropagation();
                            choose(side);
                          }}
                          className={`flex items-center justify-center gap-1.5 rounded-full px-3 py-2.5 text-sm font-semibold transition-colors ${side === "yes" ? "bg-[#e3f5ec] text-up hover:bg-up hover:text-white" : "bg-[#fce7e3] text-down hover:bg-down hover:text-white"}`}
                        >
                          {side === "yes" ? "Yes" : "No"}
                          <span className="font-mono">{(side === "yes" ? m.priceYes : 1 - m.priceYes).toFixed(2)}</span>
                        </button>
                      ))}
                    </div>
                  );
                })}
                <p className="mt-2 flex items-start gap-2 text-sm text-muted">
                  <Icon name="info" className="mt-0.5 size-4 shrink-0" />
                  {avgNote ? `${avgNote} ` : ""}Each market resolves Yes only when the settled average is strictly above its price.
                </p>
              </div>
            )}
          </section>
          {children}
        </div>

        <aside className="flex flex-col gap-4">
          {selected ? (
            <LadderPanel key={selected.address.toBase58()} m={selected} side={pick?.side ?? "yes"} onSide={(side) => setPick({ address: selected.address.toBase58(), side })} onDone={refresh} />
          ) : (
            <section className="flex flex-col gap-3 rounded-[36px] bg-surface p-6 ring-1 ring-line">
              <h2 className="text-xl font-extrabold">Trading opens with the first markets</h2>
              <p className="text-[15px] leading-normal text-ink-2">
                Trades run on the pm-AMM program on Solana devnet and are paid in test mUSDC, not tUSDC. Get some below so you are ready.
              </p>
            </section>
          )}
          <MusdcFaucet />
        </aside>
      </div>
    </>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-4 text-sm">
      <span className="text-ink-2">{k}</span>
      <span className="font-mono">{v}</span>
    </div>
  );
}

/** Buy or sell one side of the selected market, or claim it once resolved. */
function LadderPanel({ m, side, onSide, onDone }: { m: LadderMarket; side: Side; onSide: (s: Side) => void; onDone: () => Promise<void> }) {
  const { connection } = useConnection();
  const wallet = useAnchorWallet();
  const { setVisible } = useWalletModal();
  const [buy, setBuy] = useState(true);
  const [text, setText] = useState("10");
  const [bal, setBal] = useState<Balances | null>(null);
  const [busy, setBusy] = useState(false);
  const [sig, setSig] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const readBal = useCallback(async () => {
    setBal(wallet ? await ladderBalances(connection, m, wallet.publicKey) : null);
  }, [connection, m, wallet]);
  useEffect(() => {
    readBal();
    if (!wallet) return;
    // Re-read when mUSDC arrives, for example from the faucet card next to this panel.
    const sub = connection.onAccountChange(getAssociatedTokenAddressSync(MUSDC_MINT, wallet.publicKey), () => void readBal(), { commitment: "confirmed" });
    return () => void connection.removeAccountChangeListener(sub);
  }, [connection, readBal, wallet]);

  const run = async (fn: () => Promise<string>) => {
    setBusy(true);
    setSig(null);
    setError(null);
    try {
      setSig(await fn());
      await Promise.all([readBal(), onDone()]);
    } catch (e) {
      setError(plainTxError(e));
    } finally {
      setBusy(false);
    }
  };

  const label = side === "yes" ? "Yes" : "No";
  const strike = usd2(m.strike);
  const closed = Date.now() / 1000 >= m.endTs;
  const amount = parseRaw(text);
  const have = !bal ? null : buy ? bal.musdc : side === "yes" ? bal.yes : bal.no;
  const lacking = have !== null && amount !== null && amount > have;
  const quote = amount && amount > 0n ? (buy ? quoteLadderBuy : quoteLadderSell)(m, side, Number(amount)) : null;
  const fee = amount ? (buy ? Number(amount) : (quote?.output ?? 0) / 0.98) * 0.02 : 0;

  const header = (
    <div className="flex flex-col gap-1">
      <h2 className="text-2xl font-extrabold">Average ends above {strike}?</h2>
      <a
        href={`https://explorer.solana.com/address/${m.address.toBase58()}?cluster=devnet`}
        target="_blank"
        rel="noreferrer"
        className="flex w-fit items-center gap-1.5 text-sm text-ink-2 hover:text-ink"
      >
        Market {short(m.address.toBase58())} on the pm-AMM
        <Icon name="arrow-up-right" className="size-3.5" />
      </a>
    </div>
  );
  const result = error ? (
    <p className="rounded-[14px] bg-[#fbe7e3] px-4 py-3 text-sm text-down">{error}</p>
  ) : sig ? (
    <a
      href={`https://explorer.solana.com/tx/${sig}?cluster=devnet`}
      target="_blank"
      rel="noreferrer"
      className="flex items-center gap-2 rounded-[14px] bg-[#dff3ea] px-4 py-3 text-sm font-semibold text-up hover:underline"
    >
      <Icon name="check" className="size-4" />
      Done. See the transaction
      <Icon name="external-link" className="ml-auto size-4" />
    </a>
  ) : null;

  if (m.resolved) {
    const won = m.winner === "yes" ? bal?.yes : m.winner === "no" ? bal?.no : 0n;
    return (
      <div className="flex flex-col gap-4">
        {header}
        <section className="flex flex-col gap-4 rounded-[36px] bg-surface p-6 ring-1 ring-line">
          <p className="text-lg font-extrabold">Resolved: {m.winner === "yes" ? "Yes" : m.winner === "no" ? "No" : "no winner"}</p>
          <p className="text-sm text-ink-2">
            The settled H100 average was {m.winner === "yes" ? "above" : "not above"} {strike}. Each {m.winner === "yes" ? "Yes" : "No"} pays 1 mUSDC.
          </p>
          {bal && <Row k="You can claim" v={`${amount2(micro(won ?? 0n))} mUSDC`} />}
          {!wallet ? (
            <button onClick={() => setVisible(true)} className="h-12 rounded-full bg-ink font-semibold text-white hover:bg-brand">
              Connect wallet
            </button>
          ) : (
            <button
              disabled={busy || !won}
              onClick={() => run(() => claimLadder(connection, wallet, m))}
              className="h-12 rounded-full bg-brand font-semibold text-white enabled:hover:bg-brand-deep disabled:bg-line disabled:text-muted"
            >
              {busy ? "Waiting for your wallet..." : won ? "Claim winnings" : "Nothing to claim"}
            </button>
          )}
          {result}
        </section>
      </div>
    );
  }

  const submit = () => {
    if (!wallet || !amount || !quote?.output) return;
    // The estimate uses the reserves of the last accrual; accept up to 3% less.
    run(() => ladderSwap(connection, wallet, m, buy, side, amount, (BigInt(quote.output) * 97n) / 100n));
  };

  return (
    <div className="flex flex-col gap-4">
      {header}
      <section className="flex flex-col gap-4 rounded-[36px] bg-surface p-6 ring-1 ring-line">
        <div role="tablist" className="grid grid-cols-2 gap-1 rounded-full bg-surface-2 p-1">
          {[true, false].map((b) => (
            <button
              key={String(b)}
              role="tab"
              aria-selected={b === buy}
              onClick={() => {
                setBuy(b);
                setSig(null);
                setError(null);
              }}
              className={`rounded-full py-2.5 font-semibold ${b === buy ? "bg-ink text-white" : "text-ink-2 hover:text-ink"}`}
            >
              {b ? "Buy" : "Sell"}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3">
          {(["yes", "no"] as const).map((sd) => {
            const on = sd === side;
            return (
              <button
                key={sd}
                onClick={() => onSide(sd)}
                aria-pressed={on}
                className={`flex flex-col gap-1.5 rounded-[22px] p-[18px] text-left ring-1 ${on ? (sd === "yes" ? "bg-[#e3f5ec] ring-up" : "bg-[#fce7e3] ring-down") : "ring-line hover:ring-ink-2"}`}
              >
                <span className={`font-bold ${sd === "yes" ? "text-up" : "text-down"}`}>{sd === "yes" ? "Yes" : "No"}</span>
                <span className="text-[13px] text-ink-2">{sd === "yes" ? "Pays if it ends above" : "Pays if it does not"}</span>
                <span className="mt-1 font-mono text-[22px]">{(sd === "yes" ? m.priceYes : 1 - m.priceYes).toFixed(4)}</span>
              </button>
            );
          })}
        </div>
        <label className="flex flex-col gap-2.5">
          <span className="flex justify-between gap-3 text-sm">
            <span className="text-ink-2">{buy ? "You pay" : "You sell"}</span>
            {have !== null && (
              <span className="text-muted">
                Balance {amount2(micro(have))}
                {buy ? "" : ` ${label}`}
              </span>
            )}
          </span>
          <span className={`flex items-center gap-3 rounded-[24px] bg-surface-2 px-5 py-4 ring-1 focus-within:ring-2 focus-within:ring-ink ${lacking ? "ring-down" : "ring-transparent"}`}>
            <input
              inputMode="decimal"
              value={text}
              onChange={(e) => setText(e.target.value)}
              aria-label="Amount"
              className="w-full min-w-0 bg-transparent font-mono text-[32px] outline-none"
            />
            <span className="shrink-0 rounded-full bg-surface px-3 py-1 font-mono text-sm">{buy ? "mUSDC" : label}</span>
          </span>
        </label>
        <div className="flex flex-col gap-2">
          {!amount ? (
            <p className="text-sm text-ink-2">Enter an amount, up to 6 decimals.</p>
          ) : closed ? (
            <p className="text-sm text-ink-2">Trading closed one hour before the series ends. The market resolves after settlement.</p>
          ) : buy ? (
            <>
              <Row k="You receive" v={`about ${amount2(micro(BigInt(quote?.output ?? 0)))} ${label}`} />
              <Row k="Fee, 2%" v={`${amount2(fee / 1e6)} mUSDC`} />
              <Row k={`Paid out if ${label}`} v={`${amount2(micro(BigInt(quote?.output ?? 0)))} mUSDC`} />
            </>
          ) : (
            <>
              <Row k="You receive" v={`about ${amount2(micro(BigInt(quote?.output ?? 0)))} mUSDC`} />
              <Row k="Fee, 2%" v={`${amount2(fee / 1e6)} mUSDC`} />
            </>
          )}
        </div>
        {!wallet ? (
          <button onClick={() => setVisible(true)} className="h-[54px] rounded-full bg-ink font-semibold text-white hover:bg-brand">
            Connect wallet
          </button>
        ) : (
          <button
            onClick={submit}
            disabled={busy || closed || !amount || lacking || !quote?.output}
            className="h-[54px] rounded-full bg-brand font-semibold text-white enabled:hover:bg-brand-deep disabled:bg-line disabled:text-muted"
          >
            {busy
              ? "Waiting for your wallet..."
              : closed
                ? "Trading closed"
                : lacking
                  ? buy
                    ? "Not enough mUSDC"
                    : `Not enough ${label}`
                  : `${buy ? "Buy" : "Sell"} ${label}`}
          </button>
        )}
        {result}
      </section>
      <p className="px-2 text-[13px] text-muted">Prices come from the pm-AMM. They move with every trade and as the day runs out.</p>
    </div>
  );
}
