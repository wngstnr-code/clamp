"use client";

import { type Settlement, type SeriesView, verifySettlement } from "@clamp/sdk";
import { useConnection } from "@solana/wallet-adapter-react";
import { PublicKey } from "@solana/web3.js";
import { useEffect, useState } from "react";
import { Icon } from "./icon";

type Result =
  | { kind: "loading" }
  | { kind: "error"; text: string }
  | { kind: "done"; s: SeriesView; r: Settlement; startMatches: boolean | null };

const PPM = 1_000_000n;
const usd6 = (v: bigint) => `$${(Number(v) / 1e6).toFixed(6)}`;
const v6 = (v: bigint) => (Number(v) / 1e6).toFixed(6);
const pct = (ppm: number) => `${(ppm / 1e4).toFixed(ppm % 10_000 === 0 ? 0 : 2)}%`;
const day = (ts: number) =>
  new Date(ts * 1000).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "UTC" });

/**
 * Recomputes the settlement of a series in the browser from the index observations on Solana with
 * the SDK's `verifySettlement` (spec 11, the same steps as `settle_series`, start snapshot included)
 * and compares it with what the program stored. Nothing is sent anywhere.
 */
export function ProofCheck({ address, aside }: { address: string; aside: React.ReactNode }) {
  const { connection } = useConnection();
  const [r, setR] = useState<Result>({ kind: "loading" });

  useEffect(() => {
    let live = true;
    verifySettlement(connection, new PublicKey(address))
      .then((c) => {
        if (!live) return;
        if (c.status === "not_settled") return setR({ kind: "error", text: "This series is not settled yet." });
        if (c.status === "history_gone" || !c.recomputed)
          return setR({
            kind: "error",
            text: "The index history stored on Solana no longer reaches back to this series, so the browser cannot recompute it.",
          });
        setR({ kind: "done", s: c.series, r: c.recomputed, startMatches: c.startMatches });
      })
      .catch((e) => {
        if (live) setR({ kind: "error", text: /not found/.test(String(e)) ? "This series does not exist." : String(e instanceof Error ? e.message : e) });
      });
    return () => {
      live = false;
    };
  }, [connection, address]);

  // The series card sits beside the math (10 · Proof); while there is no math it sits beside the message.
  const row = (left: React.ReactNode) => (
    <div className="mt-5 grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[minmax(0,1fr)_460px]">
      {left}
      {aside}
    </div>
  );

  if (r.kind === "loading")
    return row(
      <section className="flex items-center gap-6 rounded-[36px] bg-surface p-6 md:p-8">
        <span className="grid size-16 shrink-0 animate-spin place-items-center rounded-full bg-ink-2 text-white [animation-duration:2s]">
          <Icon name="refresh-cw" className="size-7" />
        </span>
        <div className="flex flex-col gap-1">
          <p className="text-xl font-extrabold">Reading the period from Solana</p>
          <p className="text-sm text-ink-2">Your browser is loading every update of the period and adding them up. Nothing is sent anywhere.</p>
        </div>
      </section>,
    );
  if (r.kind === "error") return row(<p className="rounded-[36px] bg-surface p-6 text-ink-2 md:p-8">{r.text}</p>);

  const { s, startMatches } = r;
  const { avg, upValue: up, coveragePpm } = r.r;
  const rows: (readonly [string, string, string, boolean])[] = [
    ["Average index of the period", usd6(avg), usd6(s.avg), avg === s.avg],
    ["UP value per claim", v6(up), v6(s.upValue), up === s.upValue],
    ["Coverage", pct(coveragePpm), pct(s.coveragePpm), coveragePpm === s.coveragePpm],
  ];
  // null: the start time is older than the stored history, so it cannot be checked (not a mismatch)
  if (startMatches !== null) rows.push(["Index sums at the start", startMatches ? "same" : "different", "stored", startMatches]);
  const ok = rows.every((x) => x[3]);

  // A mismatch is reported as a GitHub issue, prefilled with the series and the numbers (all public chain data).
  const body = rows.map(([k, mine, chain]) => `${k}: browser ${mine}, on-chain ${chain}`).join("\n");
  const report = `https://github.com/wngstnr-code/clamp/issues/new?title=${encodeURIComponent(`Proof mismatch on ${address}`)}&body=${encodeURIComponent(body)}`;
  // The two result lines of the formula are highlighted, as in the design.
  const lines: [string, boolean][] = [
    ["average = time-weighted mean of every accepted update", false],
    [`          from ${day(s.startTs)} to ${day(s.expiryTs)} UTC`, false],
    [`        = ${usd6(avg)}`, true],
    ["", false],
    [`UP      = floor((${v6(avg)} - ${v6(s.lower)}) x 1,000,000`, false],
    [`                / (${v6(s.upper)} - ${v6(s.lower)}))`, false],
    [`        = ${up.toLocaleString("en-US")} micro-USDC = ${v6(up)}`, true],
    [`DOWN    = 1 - UP = ${v6(PPM - up)}`, false],
  ];

  return (
    <>
      <section className="flex flex-col gap-5 rounded-[40px] bg-surface p-6 sm:flex-row sm:items-center sm:gap-8 md:p-8">
        <span className={`grid size-16 shrink-0 place-items-center rounded-full text-white md:size-[88px] ${ok ? "bg-up" : "bg-down"}`}>
          <Icon name={ok ? "check" : "triangle-alert"} className="size-8 md:size-11" />
        </span>
        <div className="flex flex-1 flex-col gap-1.5">
          <h2 className="text-[26px] font-extrabold md:text-[34px]">{ok ? "Same answer as the chain" : "The numbers do not match"}</h2>
          <p className="text-base text-ink-2">
            {ok
              ? `All ${rows.length} checks match the settled series to the last micro-USDC.`
              : "Your browser and the chain disagree on this series. That should never happen. Please report it with the details below."}
          </p>
        </div>
        {!ok && (
          <a
            href={report}
            target="_blank"
            rel="noreferrer"
            className="group flex h-12 w-fit shrink-0 items-center gap-3 rounded-full bg-ink py-1.5 pr-1.5 pl-[22px] text-[15px] font-medium text-white transition-colors hover:bg-brand"
          >
            Report on GitHub
            <span className="grid size-9 place-items-center rounded-full bg-white text-ink">
              <Icon name="arrow-up-right" className="size-[17px]" />
            </span>
          </a>
        )}
      </section>

      {/* Phones: one block per row, so both values and the match mark stay in view without a side scroll. */}
      <section className="mt-5 rounded-[36px] bg-surface px-6 py-2 sm:hidden">
        {rows.map(([k, mine, chain, same]) => (
          <div key={k} className="flex flex-col gap-2 border-b border-line py-4 last:border-0">
            <div className="flex items-center justify-between gap-3">
              <span className="text-[17px] font-semibold">{k}</span>
              <span className={`inline-flex shrink-0 items-center gap-1.5 text-sm font-bold ${same ? "text-up" : "text-down"}`}>
                <Icon name={same ? "check" : "triangle-alert"} className="size-4" />
                {same ? "Match" : "Differs"}
              </span>
            </div>
            {(
              [
                ["Your browser", mine],
                ["On-chain", chain],
              ] as const
            ).map(([label, v]) => (
              <div key={label} className="flex items-baseline justify-between gap-3">
                <span className="shrink-0 text-[13px] text-ink-2">{label}</span>
                <span className="min-w-0 text-right font-mono text-[15px] break-all">{v}</span>
              </div>
            ))}
          </div>
        ))}
      </section>

      <section className="mt-5 hidden overflow-x-auto rounded-[36px] bg-surface px-6 py-2 sm:block md:px-8">
        <table className="w-full min-w-[680px] text-left">
          <thead>
            <tr className="border-b border-line text-sm text-ink-2">
              <th className="px-1 py-4 font-semibold" />
              <th className="w-[260px] px-1 py-4 font-semibold">Your browser</th>
              <th className="w-[260px] px-1 py-4 font-semibold">On-chain</th>
              <th className="w-[120px] px-1 py-4" />
            </tr>
          </thead>
          <tbody>
            {rows.map(([k, mine, chain, same]) => (
              <tr key={k} className="border-b border-line last:border-0">
                <td className="px-1 py-4 text-[17px] font-semibold">{k}</td>
                <td className="px-1 py-4 font-mono text-[17px]">{mine}</td>
                <td className="px-1 py-4 font-mono text-[17px]">{chain}</td>
                <td className={`px-1 py-4 text-right text-sm font-bold ${same ? "text-up" : "text-down"}`}>
                  <span className="inline-flex items-center gap-1.5">
                    <Icon name={same ? "check" : "triangle-alert"} className="size-4" />
                    {same ? "Match" : "Differs"}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {row(
        <section className="flex flex-col gap-4 rounded-[36px] bg-surface p-6 md:p-8">
          <h2 className="text-[22px] font-extrabold">The math, with this series&apos; numbers</h2>
          <pre className="overflow-x-auto rounded-[22px] bg-night p-6 font-mono text-[15px] leading-[1.7] text-[#e6e8ee]">
            {lines.map(([l, hi], i) => (
              <span key={i} className={`block ${hi ? "text-[#9fb0ff]" : ""}`}>
                {l || " "}
              </span>
            ))}
          </pre>
          <p className="text-sm text-ink-2">
            Gaps longer than two hours without an update are not counted, so a dead oracle cannot fill the period with an old
            price.
          </p>
        </section>,
      )}
    </>
  );
}
