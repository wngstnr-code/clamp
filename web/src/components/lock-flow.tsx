"use client";

import {
  assignLine,
  BILL_WINDOW_SECS,
  type BillSummary,
  getIndex,
  getNosanaEarnings,
  type IndexView,
  listSeries,
  lockSizeFromBill,
  NOSANA_API,
  type NosanaEarnings,
  parseBillFile,
  parseRunpodBill,
  parseVastBill,
  quoteCostFor,
  type SeriesView,
  SIDE_DOWN,
  SIDE_UP,
  summarizeBill,
  TUSDC_MINT,
} from "@clamp/sdk";
import type { PublicKey } from "@solana/web3.js";
import { useAnchorWallet, useConnection } from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";
import { getAssociatedTokenAddressSync } from "@solana/spl-token";
import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { usd4 } from "@/lib/live-index";
import { amount2, CLASS_NAMES, KIND_NAMES, micro, timeLeft } from "@/lib/market";
import { openLock } from "@/lib/market-tx";
import { Button } from "./button";
import { Icon } from "./icon";
import { Switch } from "./switch";

type Side = "bill" | "revenue";
type Step = "connect" | "review" | "locked";
/** What sizes the lock: GPU-hours and USD over a window, typed in or read from the provider. */
type Bill = { classId: number; hours: number; spent: number; windowSecs: number; from: keyof typeof SOURCE_LABEL; at: number | null };
type Done = { sig: string; lock: PublicKey; claims: number; paid: number; s: SeriesView; hours: number; rate: number; autoRoll: boolean };
type Provider = "vast" | "runpod";

const DAY = 86400;
/** Where the numbers came from: the provider in the review header, or a note for typed and file input. */
const SOURCE_LABEL: Record<"typed" | "vast" | "runpod" | "file" | "nosana", { name: string; mark: string | null; note: string }> = {
  typed: { name: "", mark: null, note: "Typed in by you." },
  vast: { name: "Vast.ai", mark: "V", note: "" },
  runpod: { name: "RunPod", mark: "R", note: "" },
  file: { name: "", mark: null, note: "Read in your browser from your file." },
  nosana: { name: "Nosana", mark: "N", note: "" },
};
const BACKEND = process.env.NEXT_PUBLIC_BACKEND_URL ?? "https://clamp-backend.vercel.app";
/** The index name of each class, used when the user names the GPU of a line the provider did not describe. */
const GPU_NAME: Record<number, string> = { 1: "RTX 4090", 2: "H100 SXM" };

const PROXY_ERRORS: Record<string, string> = {
  missing_key: "Paste a key first.",
  bad_key: "The provider refused this key. Check that it is a read-only key with billing read.",
  provider_error: "The provider answered with an error. Try again in a minute.",
  provider_unreachable: "The provider did not answer in time. Try again in a minute.",
};

/** Nosana answers: jobs straight from the browser, the markets list through our route (it sends no CORS header). */
async function nosanaJson(url: string): Promise<unknown> {
  const res = await fetch(url.startsWith(`${NOSANA_API}/markets`) ? "/api/nosana-markets" : url, { headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error(`Nosana API ${res.status}`);
  return res.json();
}

/** Reads the bill of the last 30 days through the stateless bill proxy (architecture 5.2). The key is never stored. */
async function readBill(provider: Provider, key: string): Promise<BillSummary> {
  const r = await fetch(`${BACKEND}/bill/${provider}`, { method: "POST", headers: { "X-Provider-Key": key }, cache: "no-store" });
  const body = await r.json().catch(() => null);
  if (!r.ok) throw new Error(PROXY_ERRORS[body?.error] ?? `The bill proxy failed (${r.status}).`);
  return provider === "vast" ? parseVastBill(body) : parseRunpodBill(body);
}

function Steps({ step }: { step: Step }) {
  const all: [Step, string][] = [
    ["connect", "Connect"],
    ["review", "Review"],
    ["locked", "Lock"],
  ];
  const at = all.findIndex(([k]) => k === step);
  // A progress bar, not buttons: thin segments that fill up, plain labels under them.
  return (
    <ol className="grid grid-cols-3 gap-2" aria-label="Progress">
      {all.map(([k, label], i) => (
        <li key={k} aria-current={i === at ? "step" : undefined} className="flex flex-col gap-2">
          <span className={`h-1.5 rounded-full ${i <= at ? "bg-brand" : "bg-line"}`} aria-hidden />
          <span className={`flex items-center gap-1.5 text-[13px] ${i === at ? "font-bold text-ink" : i < at ? "text-ink-2" : "text-muted"}`}>
            {i < at && <Icon name="check" className="size-3.5 text-brand" />}
            {label}
          </span>
        </li>
      ))}
    </ol>
  );
}

/** Title of a connect card with a radio mark, the same check as the provider tiles. */
function CardTitle({ on, onPick, children }: { on: boolean; onPick: () => void; children: string }) {
  return (
    <div className="flex items-center gap-3">
      <button
        type="button"
        role="radio"
        aria-checked={on}
        aria-label={children}
        onClick={onPick}
        className={`grid size-6 shrink-0 place-items-center rounded-full ${on ? "bg-ink text-white" : "ring-2 ring-line ring-inset"}`}
      >
        {on && <Icon name="check" className="size-3.5" />}
      </button>
      <h2 className="text-2xl font-extrabold">{children}</h2>
    </div>
  );
}

/**
 * Bill Lock (UP) and Revenue Lock (DOWN), spec 10. The user reads a bill with a read-only key or types
 * the numbers of the last 30 days; `lockSizeFromBill` sizes the lock and `open_lock` buys the claims
 * into the lock's escrow.
 */
export function LockFlow({ side }: { side: Side }) {
  const bill = side === "bill";
  const sideId = bill ? SIDE_UP : SIDE_DOWN;
  const sideName = bill ? "UP" : "DOWN";
  const { connection } = useConnection();
  const wallet = useAnchorWallet();
  const { setVisible } = useWalletModal();

  const [step, setStep] = useState<Step>("connect");
  const [form, setForm] = useState({ classId: 1, hours: "", spent: "" });
  const [entered, setEntered] = useState<Bill | null>(null);
  const [market, setMarket] = useState<{ series: SeriesView[]; index: Map<number, IndexView | null> } | null | "error">(null);
  const [pick, setPick] = useState<string | null>(null);
  const [autoRoll, setAutoRoll] = useState(false);
  const [provider, setProvider] = useState<Provider>("vast");
  const [key, setKey] = useState("");
  const [read, setRead] = useState<BillSummary | null>(null);
  const [named, setNamed] = useState(false);
  const [reading, setReading] = useState(false);
  const [readError, setReadError] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [showKey, setShowKey] = useState(false);
  const [unnamedAs, setUnnamedAs] = useState(1);
  const [restText, setRestText] = useState("");
  const [fromFile, setFromFile] = useState(false);
  // Which of the two connect cards the user is using: one way in is enough.
  const [path, setPath] = useState<"connect" | "other">("connect");
  const [dragging, setDragging] = useState(false);
  // a raw provider file carries no window: the user names the days it covers
  const [rawFile, setRawFile] = useState<string | null>(null);
  const [fileDays, setFileDays] = useState({ from: "", to: "" });
  const [node, setNode] = useState("");
  const [nosana, setNosana] = useState<NosanaEarnings | null>(null);
  const [ticks, setTicks] = useState([false, false, false, false]);
  const [usdc, setUsdc] = useState<bigint | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<Done | null>(null);

  const load = useCallback(async () => {
    try {
      const series = await listSeries(connection);
      const index = new Map<number, IndexView | null>();
      for (const id of [1, 2]) index.set(id, await getIndex(connection, id));
      setMarket({ series, index });
    } catch {
      setMarket("error");
    }
  }, [connection]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!wallet) return setUsdc(null);
    connection
      .getTokenAccountBalance(getAssociatedTokenAddressSync(TUSDC_MINT, wallet.publicKey))
      .then((b) => setUsdc(BigInt(b.value.amount)), () => setUsdc(0n));
  }, [connection, wallet, done]);

  const now = Math.floor(Date.now() / 1000);
  const open = useMemo(
    () =>
      market && market !== "error" && entered
        ? market.series.filter((s) => s.classId === entered.classId && !s.settled && s.seeded && now < s.closeTs).sort((a, b) => b.kind - a.kind)
        : [],
    [market, entered, now],
  );
  const s = open.find((x) => x.address.toBase58() === pick) ?? open[0];
  const index = market && market !== "error" && entered ? (market.index.get(entered.classId) ?? null) : null;
  // Hours until the series ends: proposed from the bill's pace, editable by the user (6 · Bill Lock, Review).
  const restSecs = s ? Math.max(0, s.expiryTs - Math.max(now, s.startTs)) : 0;
  const seriesKey = s?.address.toBase58();
  useEffect(() => {
    if (entered && restSecs > 0) setRestText(((entered.hours * restSecs) / entered.windowSecs).toFixed(1));
    // Re-propose only when the series or the bill changes, not on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seriesKey, entered]);

  const submitBill = (e: React.FormEvent) => {
    e.preventDefault();
    const hours = Number(form.hours);
    const spent = Number(form.spent);
    if (!(hours > 0) || !(spent > 0)) return;
    setEntered({ classId: form.classId, hours, spent, windowSecs: BILL_WINDOW_SECS, from: "typed", at: null });
    setStep("review");
  };

  const readKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!key.trim()) return;
    setReading(true);
    setReadError(null);
    setRead(null);
    setNamed(false);
    try {
      setRead(await readBill(provider, key.trim()));
      setFromFile(false);
      setKey(""); // the key is not kept, not even in memory
    } catch (err) {
      setReadError(err instanceof Error ? err.message : "The bill could not be read.");
    } finally {
      setReading(false);
    }
  };

  // A bill file is parsed in the browser only (parseBillFile), nothing leaves the page.
  const readFile = (text: string, window?: { from: number; to: number }) => {
    setFileError(null);
    setRead(null);
    setNamed(false);
    try {
      setRead(parseBillFile(text, window));
      setFromFile(true);
      setRawFile(null);
    } catch (err) {
      const m = err instanceof Error ? err.message : String(err);
      if (/needs the window/.test(m)) setRawFile(text);
      else setFileError(/JSON/.test(m) ? "This file is not JSON. Export the billing history as JSON." : "This is not a Vast.ai or RunPod bill file Clamp can read.");
    }
  };
  const takeFile = async (file: File | undefined) => {
    setRawFile(null);
    if (file) readFile(await file.text());
  };
  const pickFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    takeFile(file);
  };
  const dropFile = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    takeFile(e.dataTransfer.files[0]);
  };
  const readRaw = () => {
    const from = Date.parse(`${fileDays.from}T00:00:00Z`) / 1000;
    const to = Date.parse(`${fileDays.to}T00:00:00Z`) / 1000 + DAY; // the whole last day
    if (!rawFile || !(to > from)) return setFileError("Pick the first and the last day the file covers.");
    readFile(rawFile, { from, to });
  };

  const readNosana = async (e: React.FormEvent) => {
    e.preventDefault();
    setReading(true);
    setReadError(null);
    setNosana(null);
    try {
      setNosana(await getNosanaEarnings(node.trim(), { fetchJson: nosanaJson }));
    } catch (err) {
      const m = err instanceof Error ? err.message : String(err);
      setReadError(/not a Solana address/.test(m) ? "This is not a Solana address." : "The Nosana job history cannot be read right now.");
    } finally {
      setReading(false);
    }
  };
  const useNosana = (b: NosanaEarnings["byClass"][number]) => {
    if (!nosana || !b.estGpuHours) return;
    setEntered({ classId: b.classId, hours: b.estGpuHours, spent: b.gpuEarn / 1e6, windowSecs: nosana.windowSecs, from: "nosana", at: nosana.to });
    setStep("review");
  };

  // Lines the provider no longer describes count only when the user names their GPU (1 GPU each), never a guess.
  const fixable = read ? read.unassigned.filter((l) => l.hours > 0 && l.gpuName === null) : [];
  const summary =
    read && named
      ? summarizeBill(read.provider, read.from, read.to, read.lines.map((l) => (fixable.includes(l) ? assignLine(l, GPU_NAME[unnamedAs]!, 1) : l)))
      : read;

  const useRead = (b: BillSummary["byClass"][number]) => {
    if (!summary) return;
    setEntered({
      classId: b.classId,
      hours: b.gpuHours,
      spent: b.gpuCost / 1e6,
      windowSecs: summary.windowSecs,
      from: fromFile ? "file" : summary.provider,
      at: fromFile ? null : summary.to,
    });
    setStep("review");
  };

  if (step === "locked" && done) {
    const W = micro(done.s.upper - done.s.lower);
    return (
      <section className="mt-8 grid grid-cols-[minmax(0,1fr)] items-center gap-8 rounded-[36px] bg-surface p-6 md:p-12 lg:grid-cols-[1fr_520px]">
        <div className="flex flex-col gap-5">
          <Image src={bill ? "/landing/clam-renter.jpg" : "/landing/clam-owner.jpg"} alt="" width={112} height={112} className="size-28 rounded-full object-cover" />
          <h2 className="text-[40px] leading-tight font-extrabold tracking-[-1px] md:text-[52px]">
            Your {bill ? "bill" : "revenue"} is locked.
          </h2>
          <p className="max-w-[460px] text-ink-2">
            {amount2(done.claims)} {sideName} now sit in your lock on Solana. If the {CLASS_NAMES[done.s.classId]} average{" "}
            {bill ? "rises" : "falls"} inside the band, they pay back the {bill ? "extra rent" : "lost revenue"}. Close it any time
            before the series closes, or after settlement.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button href="/positions">See it in Positions</Button>
            <a
              href={`https://explorer.solana.com/tx/${done.sig}?cluster=devnet`}
              target="_blank"
              rel="noreferrer"
              className="group inline-flex h-12 items-center gap-3 rounded-full bg-surface py-1.5 pr-1.5 pl-[22px] text-[15px] font-medium ring-1 ring-line transition-colors hover:bg-ink hover:text-white hover:ring-ink"
            >
              View transaction
              <span className="grid size-9 place-items-center rounded-full bg-ink text-white transition-colors group-hover:bg-white group-hover:text-ink">
                <Icon name="arrow-up-right" className="size-[17px]" />
              </span>
            </a>
          </div>
        </div>
        <div className="flex flex-col gap-3 rounded-[28px] bg-surface-2 p-6">
          <h3 className="text-lg font-extrabold">Your {bill ? "bill" : "revenue"} lock</h3>
          {(
            [
              ["Class", CLASS_NAMES[done.s.classId]],
              ["GPU-hours per period", `${done.hours}`],
              [bill ? "Your rate" : "Your earnings", `${usd4(done.rate)} /hr`],
              ["Band", `${usd4(micro(done.s.lower))} to ${usd4(micro(done.s.upper))}`],
              ["Claims held", `${amount2(done.claims)} ${sideName}`],
              ["Paid", `${amount2(done.paid)} tUSDC`],
              ["Auto-roll", done.autoRoll ? "on" : "off"],
              ["Lock account", `${done.lock.toBase58().slice(0, 4)}...${done.lock.toBase58().slice(-4)}`],
            ] as const
          ).map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4 text-sm">
              <span className="text-ink-2">{k}</span>
              <span className="font-mono">{v}</span>
            </div>
          ))}
          <p className="mt-1 text-[13px] text-ink-2">
            Worth at most {amount2(done.claims)} tUSDC (band width ${W.toFixed(4)} x hours), at least 0.
          </p>
        </div>
      </section>
    );
  }

  if (step === "connect" || !entered) {
    // 6 · Bill Lock / 7 · Revenue Lock, Connect: "Connect a provider" next to a second way in.
    const tiles: { id: Provider | "nosana"; name: string; soon?: boolean }[] = bill
      ? [
          { id: "vast", name: "Vast.ai" },
          { id: "runpod", name: "RunPod" },
        ]
      : [
          { id: "nosana", name: "Nosana" },
          // host earnings by key are built but not tested with a host account yet (A18)
          { id: "vast", name: "Vast.ai", soon: true },
        ];
    const providerName = bill ? (provider === "vast" ? "Vast.ai" : "RunPod") : "Nosana";
    const field = bill ? key : node;

    const billResult = summary && (
      <div className="flex flex-col gap-3 rounded-[24px] bg-surface-2 p-5 text-sm">
        <p className="font-semibold">
          {summary.lines.length} {summary.lines.length === 1 ? "rental" : "rentals"}, ${amount2(summary.totalCost / 1e6)} in{" "}
          {Math.round(summary.windowSecs / DAY)} days.
        </p>
        {summary.byClass.length === 0 && (
          <p className="text-ink-2">Clamp covers RTX 4090 and H100 today. This bill has no hours on either class.</p>
        )}
        {summary.byClass.map((b) => (
          <div key={b.classId} className="flex items-center justify-between gap-3 rounded-[18px] bg-surface p-4">
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="font-bold">{CLASS_NAMES[b.classId]}</span>
              <span className="font-mono text-ink-2">
                {b.gpuHours} h, ${amount2(b.gpuCost / 1e6)}, {usd4(b.rate / 1e6)}/hr
              </span>
            </span>
            <button type="button" onClick={() => useRead(b)} className="h-10 shrink-0 rounded-full bg-brand px-5 font-semibold text-white hover:bg-brand-deep">
              Use
            </button>
          </div>
        ))}
        {fixable.length > 0 && (
          <div className="flex flex-col gap-2 text-[13px] leading-snug">
            <label className="flex gap-2.5">
              <input type="checkbox" checked={named} onChange={(e) => setNamed(e.target.checked)} className="mt-0.5 size-4 shrink-0 accent-ink" />
              <span>
                {fixable.length} {fixable.length === 1 ? "rental has" : "rentals have"} no GPU name any more, because the provider no
                longer describes ended instances. Count {fixable.length === 1 ? "it" : "them"} as 1 GPU each of:
              </span>
            </label>
            <select
              value={unnamedAs}
              onChange={(e) => setUnnamedAs(Number(e.target.value))}
              aria-label="GPU of the unnamed rentals"
              className="ml-6.5 w-fit rounded-[12px] bg-surface px-3 py-2 font-semibold"
            >
              {[1, 2].map((id) => (
                <option key={id} value={id}>
                  {CLASS_NAMES[id]}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>
    );

    const nosanaResult = nosana && (
      <div className="flex flex-col gap-3 rounded-[24px] bg-surface-2 p-5 text-sm">
        <p className="font-semibold">
          {nosana.jobs} finished {nosana.jobs === 1 ? "job" : "jobs"}, ${amount2(nosana.totalEarn / 1e6)} in {Math.round(nosana.windowSecs / DAY)}{" "}
          days.
        </p>
        {nosana.byClass.length === 0 && (
          <p className="text-ink-2">Clamp covers RTX 4090 and H100 today. These earnings have no hours on either class.</p>
        )}
        {nosana.byClass.map((b) => (
          <div key={b.classId} className="flex items-center justify-between gap-3 rounded-[18px] bg-surface p-4">
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="font-bold">{CLASS_NAMES[b.classId]}</span>
              <span className="font-mono text-ink-2">
                {b.estGpuHours ?? "n/a"} h, ${amount2(b.gpuEarn / 1e6)}
                {b.rate !== null ? `, ${usd4(b.rate / 1e6)}/hr` : ""}
              </span>
            </span>
            <button
              type="button"
              disabled={!b.estGpuHours}
              onClick={() => useNosana(b)}
              className="h-10 shrink-0 rounded-full bg-brand px-5 font-semibold text-white hover:bg-brand-deep disabled:bg-line disabled:text-muted"
            >
              Use
            </button>
          </div>
        ))}
        {nosana.failedJobs > 0 && (
          <p className="text-[13px] text-ink-2">
            {nosana.failedJobs} failed {nosana.failedJobs === 1 ? "job" : "jobs"} ({nosana.failedHours} h) left out: whether Nosana pays
            for them is not checked.
          </p>
        )}
        {nosana.truncated && <p className="text-[13px] text-ink-2">The history is longer than Clamp reads at once, so these numbers are a minimum.</p>}
      </div>
    );

    const typed = (
      <form onSubmit={submitBill} className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-3">
          {[1, 2].map((id) => (
            <button
              type="button"
              key={id}
              onClick={() => setForm((f) => ({ ...f, classId: id }))}
              aria-pressed={form.classId === id}
              className={`flex h-14 items-center gap-3 rounded-[18px] px-4 font-bold ${form.classId === id ? "bg-surface ring-2 ring-ink" : "bg-surface-2"}`}
            >
              {CLASS_NAMES[id]}
              {form.classId === id && <Icon name="check" className="ml-auto size-4" />}
            </button>
          ))}
        </div>
        <label className="flex flex-col gap-2.5">
          <span className="text-[15px] font-medium">
            {CLASS_NAMES[form.classId]} hours {bill ? "rented" : "rented out"}, last 30 days
          </span>
          <input
            inputMode="decimal"
            required
            value={form.hours}
            onChange={(e) => setForm((f) => ({ ...f, hours: e.target.value }))}
            placeholder="for example 720"
            className="rounded-[18px] bg-surface-2 px-5 py-3 font-mono text-2xl outline-none placeholder:text-muted focus-visible:ring-2 focus-visible:ring-ink"
          />
        </label>
        <label className="flex flex-col gap-2.5">
          <span className="text-[15px] font-medium">{bill ? "You spent, in USD" : "You earned, in USD"}</span>
          <input
            inputMode="decimal"
            required
            value={form.spent}
            onChange={(e) => setForm((f) => ({ ...f, spent: e.target.value }))}
            placeholder="for example 261.79"
            className="rounded-[18px] bg-surface-2 px-5 py-3 font-mono text-2xl outline-none placeholder:text-muted focus-visible:ring-2 focus-visible:ring-ink"
          />
        </label>
        <button className="flex h-12 w-fit items-center gap-3 rounded-full bg-brand py-1.5 pr-1.5 pl-[22px] font-medium text-white transition-colors hover:bg-brand-deep">
          Review the lock
          <span className="grid size-9 place-items-center rounded-full bg-white text-ink">
            <Icon name="arrow-up-right" className="size-[17px]" />
          </span>
        </button>
      </form>
    );

    // A card is picked by clicking it or by focusing anything inside it; the other one is dimmed, not hidden.
    const pickable = (which: "connect" | "other") => ({
      onPointerDown: () => setPath(which),
      onFocus: () => setPath(which),
      className: `flex flex-col gap-4 rounded-[36px] bg-surface p-6 transition-opacity md:p-7 ${path === which ? "ring-2 ring-ink" : "cursor-pointer opacity-70 hover:opacity-100"}`,
    });

    return (
      <>
        <div className="mt-5 max-w-[560px]">
          <Steps step="connect" />
        </div>
        <div className="mt-5 grid grid-cols-[minmax(0,1fr)] items-stretch gap-6 xl:grid-cols-[minmax(0,1fr)_520px]">
          <form onSubmit={bill ? readKey : readNosana} {...pickable("connect")}>
            <CardTitle on={path === "connect"} onPick={() => setPath("connect")}>
              Connect a provider
            </CardTitle>
            <p className="text-[15px] text-ink-2">
              {bill
                ? "Paste a read-only API key. Clamp reads your billing history, nothing else."
                : "Paste your Nosana node address. Clamp reads its finished jobs, nothing else."}
            </p>
            <div className="grid grid-cols-2 gap-3">
              {tiles.map((t) => {
                const on = bill ? provider === t.id : t.id === "nosana";
                return (
                  <button
                    type="button"
                    key={t.id}
                    disabled={t.soon}
                    onClick={() => bill && setProvider(t.id as Provider)}
                    aria-pressed={on}
                    className={`flex items-center gap-3 rounded-[20px] px-4 py-3 text-left disabled:cursor-not-allowed ${on ? "bg-surface ring-2 ring-ink" : "bg-surface-2"}`}
                  >
                    <span
                      aria-hidden
                      className={`hidden size-9 shrink-0 place-items-center rounded-[10px] sm:grid text-[15px] font-extrabold ${on ? "bg-surface-2" : "bg-surface"} ${t.soon ? "text-muted" : ""}`}
                    >
                      {t.name[0]}
                    </span>
                    <span className={`flex min-w-0 flex-col text-[17px] font-bold ${t.soon ? "text-muted" : ""}`}>
                      {t.name}
                      {t.soon && <span className="text-[13px] font-medium">coming later</span>}
                    </span>
                    {on && (
                      <span className="ml-auto grid size-6 shrink-0 place-items-center rounded-full bg-ink text-white">
                        <Icon name="check" className="size-3.5" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            <div className="flex flex-col gap-2.5">
              <label htmlFor="provider-field" className="text-[15px] font-medium">
                {bill ? `${providerName} API key, read-only` : "Nosana node address"}
              </label>
              <div className="flex items-center gap-3 rounded-[18px] bg-surface-2 px-5 py-3 focus-within:ring-2 focus-within:ring-ink">
                <input
                  id="provider-field"
                  type={bill && !showKey ? "password" : "text"}
                  autoComplete="off"
                  spellCheck={false}
                  value={field}
                  onChange={(e) => (bill ? setKey : setNode)(e.target.value)}
                  className="min-w-0 flex-1 bg-transparent font-mono text-xl outline-none"
                />
                {bill && (
                  <button
                    type="button"
                    onClick={() => setShowKey((v) => !v)}
                    className="flex shrink-0 items-center gap-1.5 text-sm text-ink-2 hover:text-ink"
                  >
                    <Icon name={showKey ? "eye-off" : "eye"} className="size-4" />
                    {showKey ? "Hide" : "Show"}
                  </button>
                )}
              </div>
            </div>
            <p className="flex gap-3 rounded-[18px] bg-brand-soft px-4 py-3 text-sm">
              <Icon name="shield-check" className="mt-0.5 size-[18px] shrink-0 text-brand" />
              {bill
                ? `Your key passes through our server in memory to reach ${providerName} and is never stored or logged. Prefer not to share it? Use a bill file instead.`
                : "The Nosana job history is public, so no key is needed. Nothing is stored. Vast.ai hosts: type your numbers instead."}
            </p>
            <button
              disabled={reading || !field.trim()}
              className="flex h-12 w-fit items-center gap-3 rounded-full bg-ink py-1.5 pr-1.5 pl-[22px] text-[15px] font-medium text-white transition-colors enabled:hover:bg-brand disabled:bg-line disabled:text-muted"
            >
              {reading ? (bill ? "Reading your bill..." : "Reading the job history...") : bill ? "Read my bill" : "Read my earnings"}
              <span className="grid size-9 place-items-center rounded-full bg-white text-ink">
                <Icon name="arrow-up-right" className="size-[17px]" />
              </span>
            </button>
            {readError && <p className="rounded-[14px] bg-[#fbe7e3] px-4 py-3 text-sm text-down">{readError}</p>}
            {bill ? !fromFile && billResult : nosanaResult}
          </form>

          {bill ? (
            <section {...pickable("other")}>
              <CardTitle on={path === "other"} onPick={() => setPath("other")}>
                Or drop a bill file
              </CardTitle>
              <p className="text-[15px] text-ink-2">
                A Vast.ai or RunPod billing export as JSON. It is read in your browser only and never uploaded.
              </p>
              <label
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={dropFile}
                className={`flex h-[200px] cursor-pointer flex-col items-center justify-center gap-3 rounded-[28px] border-2 border-dashed bg-surface-2 p-10 text-center ${dragging ? "border-ink" : "border-[#c9cdd6] hover:border-ink-2"}`}
              >
                <span className="grid size-14 place-items-center rounded-full bg-surface">
                  <Icon name="upload" className="size-6" />
                </span>
                <span className="text-[17px] font-bold">Drop your bill file here</span>
                <span className="text-sm text-ink-2">or browse your files</span>
                <input type="file" accept=".json,application/json" onChange={pickFile} className="sr-only" />
              </label>
              {rawFile && (
                <div className="flex flex-col gap-3 rounded-[24px] bg-surface-2 p-5 text-sm">
                  <p className="text-ink-2">This file does not say which days it covers. Pick the first and the last day.</p>
                  <div className="grid grid-cols-2 gap-3">
                    {(["from", "to"] as const).map((k) => (
                      <label key={k} className="flex flex-col gap-2.5">
                        <span className="text-[15px] font-medium">{k === "from" ? "First day" : "Last day"}</span>
                        <input
                          type="date"
                          value={fileDays[k]}
                          onChange={(e) => setFileDays((d) => ({ ...d, [k]: e.target.value }))}
                          className="min-w-0 rounded-[18px] bg-surface px-4 py-3 font-mono outline-none focus-visible:ring-2 focus-visible:ring-ink"
                        />
                      </label>
                    ))}
                  </div>
                  <button type="button" onClick={readRaw} className="h-11 rounded-full bg-ink text-sm font-semibold text-white">
                    Read the file
                  </button>
                </div>
              )}
              {fileError && <p className="rounded-[14px] bg-[#fbe7e3] px-4 py-3 text-sm text-down">{fileError}</p>}
              {fromFile && billResult}
            </section>
          ) : (
            <section {...pickable("other")}>
              <CardTitle on={path === "other"} onPick={() => setPath("other")}>
                Or type your numbers
              </CardTitle>
              <p className="text-[15px] text-ink-2">
                The GPU hours you rented out and what you earned in the last 30 days. They stay in your browser and only size the lock.
              </p>
              {typed}
            </section>
          )}
        </div>
        {bill && (
          <details className="group mt-6 rounded-[36px] bg-surface p-6 md:p-9">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[17px] font-bold [&::-webkit-details-marker]:hidden">
              Or type the numbers from your last bill
              <Icon name="chevron-down" className="size-5 text-ink-2 transition-transform group-open:rotate-180" />
            </summary>
            <div className="mt-5 max-w-[560px]">{typed}</div>
          </details>
        )}
      </>
    );
  }

  // Review
  const rate = entered.spent / entered.hours;
  const indexPrice = index ? micro(index.lastPrice) : null;
  const diff = indexPrice ? ((rate - indexPrice) / indexPrice) * 100 : null;
  const days = entered.windowSecs / DAY;
  // The user may change the hours until the series ends. Those hours at the same pace are an equivalent
  // bill, so lockSizeFromBill gives claims = hours_rest * W / f (spec 10.1) and the full-period hours (D-063).
  const rest = Number(restText);
  const size = s && restSecs > 0 && rest >= 0 && Number.isFinite(rest) ? lockSizeFromBill((rest * entered.windowSecs) / restSecs, s, now, entered.windowSecs) : null;
  const claimsMicro = size?.claims ?? 0n;
  const claims = micro(claimsMicro);
  const f = size ? Number(size.fractionLeftPpm) / 1e6 : 0;
  const quote = s && index && claimsMicro > 0n ? quoteCostFor(s, index, sideId, claimsMicro, now) : null;
  const cost = quote && !quote.blocked ? quote.usdcIn : null;
  const fee = s ? Number(s.tradeFeeBps) / 100 : 1;
  const short = usdc !== null && cost !== null && cost > usdc;
  const allTicked = ticks.every(Boolean);
  const warnings = [
    bill
      ? "It works both ways. If prices fall, your bill is cheaper but your claims lose value."
      : "It works both ways. If prices rise, your revenue is higher but your claims lose value.",
    s ? `It only protects inside the band, ${usd4(micro(s.lower))} to ${usd4(micro(s.upper))}.` : "It only protects inside the band.",
    `The most you can lose is what you pay${cost ? `: ${amount2(micro(cost))} tUSDC` : ""}.`,
    `Your own rate can differ from the index.${diff !== null ? ` Yours is ${Math.abs(diff).toFixed(1)}% ${diff >= 0 ? "above" : "below"} it today.` : ""}`,
  ];

  const lock = async () => {
    if (!wallet || !s || !cost || !index || !size) return;
    setBusy(true);
    setError(null);
    try {
      // Pay at most the quote; accept 1% fewer claims if the price moved (spec 8.3 min out).
      const refRate = BigInt(Math.round(rate * 1e6));
      const { sig, lock: lockKey } = await openLock(connection, wallet, s, sideId, cost, (claimsMicro * 99n) / 100n, size.hours, refRate, autoRoll);
      setDone({ sig, lock: lockKey, claims, paid: micro(cost), s, hours: size.hours, rate, autoRoll });
      setStep("locked");
    } catch (e) {
      const m = e instanceof Error ? e.message : String(e);
      setError(/reject|denied|cancel/i.test(m) ? "You cancelled the transaction in your wallet." : `The lock failed: ${m.slice(0, 160)}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="mt-5 max-w-[560px]">
        <Steps step="review" />
      </div>
      <div className="mt-6 grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_500px]">
        <div className="flex flex-col gap-6">
          <section className="flex flex-col gap-4 rounded-[36px] bg-surface p-6 md:p-8">
            <div className="flex items-center justify-between gap-4">
              <div className="flex min-w-0 items-center gap-3.5">
                <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-[12px] bg-surface-2 font-extrabold">
                  {SOURCE_LABEL[entered.from].mark ?? <Icon name="file-text" className="size-[18px]" />}
                </span>
                <span className="flex min-w-0 flex-col gap-0.5">
                  <h2 className="text-xl font-extrabold">
                    Your {SOURCE_LABEL[entered.from].name ? `${SOURCE_LABEL[entered.from].name} ` : ""}
                    {bill ? "bill" : "earnings"}, last {Math.round(days)} days
                  </h2>
                  <span className="text-sm text-ink-2">
                    {entered.at !== null
                      ? `Read at ${new Date(entered.at * 1000).toISOString().slice(11, 16)} UTC.`
                      : SOURCE_LABEL[entered.from].note}
                  </span>
                </span>
              </div>
              <button onClick={() => setStep("connect")} className="h-12 shrink-0 px-2 text-[15px] font-medium hover:text-ink-2">
                Change
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              {(
                [
                  [`${CLASS_NAMES[entered.classId]} hours`, `${entered.hours.toLocaleString("en-US")} h`],
                  [bill ? "Spent" : "Earned", `$${amount2(entered.spent)}`],
                  [bill ? "Your rate" : "You earn", `${usd4(rate)} /hr`],
                ] as const
              ).map(([k, v]) => (
                <div key={k} className="flex min-w-0 flex-col gap-1.5 rounded-[22px] bg-surface-2 p-5">
                  <span className="text-sm text-ink-2">{k}</span>
                  <span className="font-mono text-[22px] md:text-[26px]">{v}</span>
                </div>
              ))}
            </div>
            {indexPrice !== null && diff !== null && (
              <p className="flex gap-3 rounded-[18px] bg-brand-soft px-5 py-4 text-sm">
                <Icon name="arrow-left-right" className="mt-0.5 size-4 shrink-0 text-brand-deep" />
                You {bill ? "pay" : "earn"} {usd4(rate)} an hour. The {CLASS_NAMES[entered.classId]} index is {usd4(indexPrice)}, so your
                rate is {Math.abs(diff).toFixed(1)}% {diff >= 0 ? "above" : "below"} it. The lock follows the index, not your exact rate.
              </p>
            )}
          </section>

          <section className="flex flex-col gap-4 rounded-[36px] bg-surface p-6 md:p-8">
            <h2 className="text-lg font-extrabold">Which period to lock</h2>
            {market === null ? (
              <div className="h-20 animate-pulse rounded-[18px] bg-surface-2" />
            ) : market === "error" ? (
              <p className="text-sm text-ink-2">The market cannot be read from Solana right now.</p>
            ) : open.length === 0 ? (
              <p className="text-sm text-ink-2">No {CLASS_NAMES[entered.classId]} series is open right now. A new one opens every day.</p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-3">
                {open.map((x) => {
                  const on = x === s;
                  return (
                    <button
                      key={x.address.toBase58()}
                      onClick={() => setPick(x.address.toBase58())}
                      aria-pressed={on}
                      className={`flex flex-col gap-1 rounded-[18px] p-4 text-left ${on ? "ring-2 ring-ink" : "bg-surface-2"}`}
                    >
                      <span className="font-bold">
                        {CLASS_NAMES[x.classId]} {KIND_NAMES[x.kind]}
                      </span>
                      <span className="text-[13px] text-ink-2">Ends in {timeLeft(x.expiryTs - now)}</span>
                    </button>
                  );
                })}
              </div>
            )}
            {s && f < 0.5 && (
              <div className="flex gap-3 rounded-[18px] bg-[#fdf3d6] px-5 py-4">
                <Icon name="triangle-alert" className="mt-0.5 size-[18px] shrink-0 text-[#9a6b00]" />
                <div className="flex flex-col gap-1">
                  <p className="text-[15px] font-bold">Less than half of this period is left</p>
                  <p className="text-sm text-ink-2">
                    {((s.expiryTs - now) / 3600).toFixed(1)} of {((s.expiryTs - s.startTs) / 3600).toFixed(0)} hours remain, so Clamp needs
                    more claims per hour to cover the average.
                  </p>
                </div>
              </div>
            )}
          </section>

          {s && restSecs > 0 && (
            <section className="flex flex-col gap-3.5 rounded-[36px] bg-surface p-6 md:p-8">
              <h2 className="text-xl font-extrabold">{bill ? "GPU hours" : "Rented hours"} until the series ends</h2>
              <label className="flex items-center justify-between gap-4 rounded-[24px] bg-surface-2 p-5">
                <input
                  inputMode="decimal"
                  value={restText}
                  onChange={(e) => setRestText(e.target.value)}
                  aria-label={`${bill ? "GPU" : "Rented"} hours until the series ends`}
                  className="w-full min-w-0 bg-transparent font-mono text-[32px] outline-none"
                />
                <span className="shrink-0 text-right text-[15px] text-ink-2">hours, from your last {Math.round(days)} days</span>
              </label>
              <p className="text-sm text-ink-2">
                About {(entered.hours / days).toFixed(1)} hours a day. Change it if the next days will be different.
                {size && size.hours > 0 && ` The lock keeps ${size.hours} hours per full period for auto-roll.`}
              </p>
            </section>
          )}
        </div>

        <section className="flex flex-col gap-4 rounded-[32px] bg-surface p-6 shadow-[0_12px_32px_rgba(17,19,24,0.06)] md:p-7">
          <h2 className="text-lg font-extrabold">Your lock</h2>
          {s ? (
            <>
              {(
                [
                  ["Band", `${usd4(micro(s.lower))} to ${usd4(micro(s.upper))}`],
                  ["Claims", `${amount2(claims)} ${sideName}`],
                  ["Price per claim", cost && claims > 0 ? `about ${(micro(cost) / claims).toFixed(2)}` : "n/a"],
                  [`Fee, ${fee}%`, cost ? `${amount2((micro(cost) * fee) / 100)} tUSDC` : "n/a"],
                ] as const
              ).map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4 text-sm">
                  <span className="text-ink-2">{k}</span>
                  <span className="font-mono">{v}</span>
                </div>
              ))}
              <div className="flex flex-col gap-1 rounded-[18px] bg-surface-2 p-4">
                <span className="text-[13px] text-ink-2">You pay, at most</span>
                <span className="font-mono text-[28px]">{cost ? `${amount2(micro(cost))} tUSDC` : "n/a"}</span>
              </div>
              <div className="flex flex-col gap-2 rounded-[18px] bg-surface-2 p-4 text-sm">
                {(
                  [
                    [`Average ends at ${usd4(micro(bill ? s.upper : s.lower))} or ${bill ? "above" : "below"}`, claims],
                    ["Average ends mid band", claims / 2],
                    [`Average ends at ${usd4(micro(bill ? s.lower : s.upper))} or ${bill ? "below" : "above"}`, 0],
                  ] as const
                ).map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-4">
                    <span className="text-ink-2">{k}</span>
                    <span className="font-mono">{amount2(v)} tUSDC</span>
                  </div>
                ))}
              </div>
              {quote?.blocked && <p className="text-sm text-down">The pool cannot take this trade right now ({quote.blocked}).</p>}
              <fieldset className="flex flex-col gap-2.5">
                <legend className="mb-2 text-sm font-bold">Before you lock</legend>
                {warnings.map((w, i) => (
                  <label key={i} className="flex gap-2.5 text-[13px] leading-snug">
                    <input
                      type="checkbox"
                      checked={ticks[i]}
                      onChange={(e) => setTicks((t) => t.map((x, j) => (j === i ? e.target.checked : x)))}
                      className="mt-0.5 size-4 shrink-0 accent-ink"
                    />
                    {w}
                  </label>
                ))}
              </fieldset>
              <Switch on={autoRoll} onChange={setAutoRoll} label={`Roll into the next ${KIND_NAMES[s.kind].toLowerCase()} series`} />
              {!wallet ? (
                <button onClick={() => setVisible(true)} className="h-12 rounded-full bg-ink font-semibold text-white">
                  Connect wallet
                </button>
              ) : (
                <button
                  onClick={lock}
                  disabled={busy || !cost || !allTicked || short}
                  className="h-12 rounded-full bg-ink font-semibold text-white disabled:bg-line disabled:text-muted"
                >
                  {busy
                    ? "Waiting for your wallet..."
                    : short
                      ? "Not enough tUSDC"
                      : !allTicked
                        ? "Tick the four points first"
                        : `Lock my ${bill ? "bill" : "revenue"} for ${cost ? amount2(micro(cost)) : ""} tUSDC`}
                </button>
              )}
              {short && (
                <Link href="/faucet" className="flex items-center gap-1.5 text-sm font-semibold text-brand">
                  <Icon name="flask-conical" className="size-4" />
                  Get 1,000 test tUSDC
                </Link>
              )}
              {error && <p className="rounded-[14px] bg-[#fbe7e3] px-4 py-3 text-sm text-down">{error}</p>}
            </>
          ) : (
            <p className="text-sm text-ink-2">Pick a period to see the lock.</p>
          )}
        </section>
      </div>
    </>
  );
}
