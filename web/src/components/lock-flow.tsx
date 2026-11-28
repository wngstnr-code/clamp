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

type Side = "bill" | "revenue";
type Step = "connect" | "review" | "locked";
/** What sizes the lock: GPU-hours and USD over a window, typed in or read from the provider. */
type Bill = { classId: number; hours: number; spent: number; windowSecs: number; from: keyof typeof SOURCE_LABEL };
type Done = { sig: string; lock: PublicKey; claims: number; paid: number; s: SeriesView; hours: number; rate: number; autoRoll: boolean };
type Provider = "vast" | "runpod";

const DAY = 86400;
const SOURCE_LABEL = {
  typed: "typed in",
  vast: "read from Vast.ai",
  runpod: "read from RunPod",
  file: "read from your file",
  nosana: "read from Nosana",
} as const;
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
  const [fromFile, setFromFile] = useState(false);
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

  const submitBill = (e: React.FormEvent) => {
    e.preventDefault();
    const hours = Number(form.hours);
    const spent = Number(form.spent);
    if (!(hours > 0) || !(spent > 0)) return;
    setEntered({ classId: form.classId, hours, spent, windowSecs: BILL_WINDOW_SECS, from: "typed" });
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
    setReadError(null);
    setRead(null);
    setNamed(false);
    try {
      setRead(parseBillFile(text, window));
      setFromFile(true);
      setRawFile(null);
    } catch (err) {
      const m = err instanceof Error ? err.message : String(err);
      if (/needs the window/.test(m)) setRawFile(text);
      else setReadError(/JSON/.test(m) ? "This file is not JSON." : "This is not a Vast.ai or RunPod bill file Clamp can read.");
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
    if (!rawFile || !(to > from)) return setReadError("Pick the first and the last day the file covers.");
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
  const nosanaClass = nosana?.byClass.find((b) => b.classId === form.classId) ?? null;
  const useNosana = () => {
    if (!nosana || !nosanaClass?.estGpuHours) return;
    setEntered({
      classId: nosanaClass.classId,
      hours: nosanaClass.estGpuHours,
      spent: nosanaClass.gpuEarn / 1e6,
      windowSecs: nosana.windowSecs,
      from: "nosana",
    });
    setStep("review");
  };

  // Lines the provider no longer describes count only when the user names their GPU (1 GPU each), never a guess.
  const fixable = read ? read.unassigned.filter((l) => l.hours > 0 && l.gpuName === null) : [];
  const summary =
    read && named
      ? summarizeBill(read.provider, read.from, read.to, read.lines.map((l) => (fixable.includes(l) ? assignLine(l, GPU_NAME[form.classId]!, 1) : l)))
      : read;
  const readClass = summary?.byClass.find((b) => b.classId === form.classId) ?? null;

  const useRead = () => {
    if (!summary || !readClass) return;
    setEntered({
      classId: readClass.classId,
      hours: readClass.gpuHours,
      spent: readClass.gpuCost / 1e6,
      windowSecs: summary.windowSecs,
      from: fromFile ? "file" : summary.provider,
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
              className="inline-flex h-12 items-center gap-3 rounded-full bg-surface py-1.5 pr-1.5 pl-[22px] text-[15px] font-medium ring-1 ring-line"
            >
              View transaction
              <span className="grid size-9 place-items-center rounded-full bg-ink text-white">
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
    return (
      <>
        <div className="mt-8 max-w-[560px]">
          <Steps step="connect" />
        </div>
        <div className="mt-6 grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_440px]">
          <form onSubmit={submitBill} className="flex flex-col gap-5 rounded-[36px] bg-surface p-6 ring-2 ring-ink md:p-9">
            <h2 className="text-[22px] font-extrabold">Your last 30 days</h2>
            <p className="text-sm text-ink-2">
              Type the numbers from your {bill ? "GPU rental bill" : "GPU host earnings"}. They stay in your browser and only size the
              lock.
            </p>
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
            <label className="flex flex-col gap-1.5 rounded-[18px] bg-surface-2 p-4">
              <span className="text-[13px] text-ink-2">{CLASS_NAMES[form.classId]} hours {bill ? "rented" : "rented out"}</span>
              <input
                inputMode="decimal"
                required
                value={form.hours}
                onChange={(e) => setForm((f) => ({ ...f, hours: e.target.value }))}
                placeholder="for example 720"
                className="bg-transparent font-mono text-2xl outline-none placeholder:text-muted"
              />
            </label>
            <label className="flex flex-col gap-1.5 rounded-[18px] bg-surface-2 p-4">
              <span className="text-[13px] text-ink-2">{bill ? "You spent, in USD" : "You earned, in USD"}</span>
              <input
                inputMode="decimal"
                required
                value={form.spent}
                onChange={(e) => setForm((f) => ({ ...f, spent: e.target.value }))}
                placeholder="for example 261.79"
                className="bg-transparent font-mono text-2xl outline-none placeholder:text-muted"
              />
            </label>
            <button className="flex h-12 w-fit items-center gap-3 rounded-full bg-brand py-1.5 pr-1.5 pl-[22px] font-medium text-white hover:bg-brand-deep">
              Review the lock
              <span className="grid size-9 place-items-center rounded-full bg-white text-ink">
                <Icon name="arrow-up-right" className="size-[17px]" />
              </span>
            </button>
          </form>
          {bill ? (
            <form onSubmit={readKey} className="flex flex-col gap-4 rounded-[36px] bg-surface p-6 md:p-8">
              <h2 className="text-lg font-extrabold">Or read your bill for you</h2>
              <p className="text-sm text-ink-2">
                Paste a read-only key (Instances read and Billing read only). It passes through the Clamp server in memory to read
                the last 30 days, and is never stored or logged.
              </p>
              <div className="grid grid-cols-2 gap-3">
                {(["vast", "runpod"] as const).map((p) => (
                  <button
                    type="button"
                    key={p}
                    onClick={() => setProvider(p)}
                    aria-pressed={provider === p}
                    className={`flex h-12 items-center gap-2 rounded-[16px] px-4 text-sm font-bold ${provider === p ? "bg-surface ring-2 ring-ink" : "bg-surface-2"}`}
                  >
                    {p === "vast" ? "Vast.ai" : "RunPod"}
                    {provider === p && <Icon name="check" className="ml-auto size-4" />}
                  </button>
                ))}
              </div>
              <label className="flex flex-col gap-1.5 rounded-[18px] bg-surface-2 p-4">
                <span className="text-[13px] text-ink-2">Read-only API key</span>
                <input
                  type="password"
                  autoComplete="off"
                  spellCheck={false}
                  value={key}
                  onChange={(e) => setKey(e.target.value)}
                  className="bg-transparent font-mono text-base outline-none"
                />
              </label>
              <button
                disabled={reading || !key.trim()}
                className="h-12 rounded-full bg-ink font-semibold text-white disabled:bg-line disabled:text-muted"
              >
                {reading ? "Reading your bill..." : "Read my bill"}
              </button>
              <label
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={dropFile}
                className={`flex cursor-pointer flex-col items-center justify-center gap-1 rounded-[18px] border-2 border-dashed px-4 py-5 text-center text-sm ${dragging ? "border-ink bg-surface-2" : "border-line hover:border-ink-2"}`}
              >
                <Icon name="file-text" className="size-5 text-ink-2" />
                <span className="font-semibold">Or drop your bill file here</span>
                <span className="text-[13px] text-ink-2">Vast.ai or RunPod billing JSON, or click to pick. Read in your browser only.</span>
                <input type="file" accept=".json,application/json" onChange={pickFile} className="sr-only" />
              </label>
              {rawFile && (
                <div className="flex flex-col gap-3 rounded-[18px] bg-surface-2 p-4 text-sm">
                  <p className="text-ink-2">This file does not say which days it covers. Pick the first and the last day.</p>
                  <div className="grid grid-cols-2 gap-3">
                    {(["from", "to"] as const).map((k) => (
                      <label key={k} className="flex flex-col gap-1">
                        <span className="text-[13px] text-ink-2">{k === "from" ? "First day" : "Last day"}</span>
                        <input
                          type="date"
                          value={fileDays[k]}
                          onChange={(e) => setFileDays((d) => ({ ...d, [k]: e.target.value }))}
                          className="min-w-0 rounded-[12px] bg-surface px-3 py-2 font-mono"
                        />
                      </label>
                    ))}
                  </div>
                  <button type="button" onClick={readRaw} className="h-11 rounded-full bg-ink text-sm font-semibold text-white">
                    Read the file
                  </button>
                </div>
              )}
              {readError && <p className="rounded-[14px] bg-[#fbe7e3] px-4 py-3 text-sm text-down">{readError}</p>}
              {summary && (
                <div className="flex flex-col gap-3 rounded-[18px] bg-surface-2 p-4 text-sm">
                  <p>
                    {summary.lines.length} {summary.lines.length === 1 ? "rental" : "rentals"}, ${amount2(summary.totalCost / 1e6)} in{" "}
                    {Math.round(summary.windowSecs / DAY)} days.
                  </p>
                  {summary.byClass.length === 0 && <p className="text-ink-2">No RTX 4090 or H100 usage found.</p>}
                  {summary.byClass.map((b) => (
                    <p key={b.classId} className="flex justify-between gap-3 font-mono">
                      <span>{CLASS_NAMES[b.classId]}</span>
                      <span>
                        {b.gpuHours} h, ${amount2(b.gpuCost / 1e6)}, {usd4(b.rate / 1e6)}/hr
                      </span>
                    </p>
                  ))}
                  {fixable.length > 0 && (
                    <label className="flex gap-2.5 text-[13px] leading-snug">
                      <input type="checkbox" checked={named} onChange={(e) => setNamed(e.target.checked)} className="mt-0.5 size-4 shrink-0 accent-ink" />
                      {fixable.length} {fixable.length === 1 ? "rental has" : "rentals have"} no GPU name any more (the provider does not
                      describe ended instances). Count {fixable.length === 1 ? "it" : "them"} as 1x {CLASS_NAMES[form.classId]} each.
                    </label>
                  )}
                  {readClass ? (
                    <button type="button" onClick={useRead} className="h-11 rounded-full bg-ink text-sm font-semibold text-white">
                      Use {CLASS_NAMES[readClass.classId]}: {readClass.gpuHours} GPU-hours
                    </button>
                  ) : (
                    summary.byClass.length > 0 && <p className="text-ink-2">No {CLASS_NAMES[form.classId]} usage. Pick the other class.</p>
                  )}
                </div>
              )}
            </form>
          ) : (
            <form onSubmit={readNosana} className="flex flex-col gap-4 rounded-[36px] bg-surface p-6 md:p-8">
              <h2 className="text-lg font-extrabold">Or read your Nosana earnings</h2>
              <p className="text-sm text-ink-2">
                Paste your Nosana node address. Clamp reads the finished jobs of the last 30 days from the public Nosana job history.
                No key needed. Vast.ai hosts type their numbers for now.
              </p>
              <label className="flex flex-col gap-1.5 rounded-[18px] bg-surface-2 p-4">
                <span className="text-[13px] text-ink-2">Node address</span>
                <input
                  autoComplete="off"
                  spellCheck={false}
                  value={node}
                  onChange={(e) => setNode(e.target.value)}
                  className="min-w-0 bg-transparent font-mono text-base outline-none"
                />
              </label>
              <button
                disabled={reading || !node.trim()}
                className="h-12 rounded-full bg-ink font-semibold text-white disabled:bg-line disabled:text-muted"
              >
                {reading ? "Reading the job history..." : "Read my earnings"}
              </button>
              {readError && <p className="rounded-[14px] bg-[#fbe7e3] px-4 py-3 text-sm text-down">{readError}</p>}
              {nosana && (
                <div className="flex flex-col gap-3 rounded-[18px] bg-surface-2 p-4 text-sm">
                  <p>
                    {nosana.jobs} finished {nosana.jobs === 1 ? "job" : "jobs"}, ${amount2(nosana.totalEarn / 1e6)} in{" "}
                    {Math.round(nosana.windowSecs / DAY)} days.
                  </p>
                  {nosana.byClass.length === 0 && <p className="text-ink-2">No RTX 4090 or H100 jobs found.</p>}
                  {nosana.byClass.map((b) => (
                    <p key={b.classId} className="flex justify-between gap-3 font-mono">
                      <span>{CLASS_NAMES[b.classId]}</span>
                      <span>
                        {b.estGpuHours ?? "n/a"} h, ${amount2(b.gpuEarn / 1e6)}
                        {b.rate !== null ? `, ${usd4(b.rate / 1e6)}/hr` : ""}
                      </span>
                    </p>
                  ))}
                  {nosana.failedJobs > 0 && (
                    <p className="text-[13px] text-ink-2">
                      {nosana.failedJobs} failed {nosana.failedJobs === 1 ? "job" : "jobs"} ({nosana.failedHours} h) left out: whether
                      Nosana pays for them is not checked.
                    </p>
                  )}
                  {nosana.truncated && (
                    <p className="text-[13px] text-ink-2">The history is longer than Clamp reads at once, so these numbers are a minimum.</p>
                  )}
                  {nosanaClass?.estGpuHours ? (
                    <button type="button" onClick={useNosana} className="h-11 rounded-full bg-ink text-sm font-semibold text-white">
                      Use {CLASS_NAMES[nosanaClass.classId]}: {nosanaClass.estGpuHours} GPU-hours
                    </button>
                  ) : (
                    nosana.byClass.length > 0 && <p className="text-ink-2">No {CLASS_NAMES[form.classId]} jobs. Pick the other class.</p>
                  )}
                </div>
              )}
            </form>
          )}
        </div>
      </>
    );
  }

  // Review
  const rate = entered.spent / entered.hours;
  const indexPrice = index ? micro(index.lastPrice) : null;
  const diff = indexPrice ? ((rate - indexPrice) / indexPrice) * 100 : null;
  const days = entered.windowSecs / DAY;
  // spec 10.1 via the SDK: claims = hours_rest * W / f, the same pace as the bill window (D-063)
  const size = s ? lockSizeFromBill(entered.hours, s, now, entered.windowSecs) : null;
  const claimsMicro = size?.claims ?? 0n;
  const claims = micro(claimsMicro);
  const f = size ? Number(size.fractionLeftPpm) / 1e6 : 0;
  const hoursLeft = s ? (entered.hours * Math.max(0, s.expiryTs - Math.max(now, s.startTs))) / entered.windowSecs : 0;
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
      <div className="mt-8 max-w-[560px]">
        <Steps step="review" />
      </div>
      <div className="mt-6 grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_440px]">
        <div className="flex flex-col gap-6">
          <section className="flex flex-col gap-4 rounded-[36px] bg-surface p-6 md:p-8">
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-lg font-extrabold">
                Your {bill ? "bill" : "earnings"}, last {Math.round(days)} days
                <span className="ml-2 text-[13px] font-semibold text-ink-2">{SOURCE_LABEL[entered.from]}</span>
              </h2>
              <button onClick={() => setStep("connect")} className="text-sm font-semibold text-ink-2 hover:text-ink">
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
                <div key={k} className="flex flex-col gap-1 rounded-[18px] bg-surface-2 p-4">
                  <span className="text-[13px] text-ink-2">{k}</span>
                  <span className="font-mono text-xl">{v}</span>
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

          {s && size && (
            <section className="flex flex-col gap-3 rounded-[36px] bg-surface p-6 md:p-8">
              <h2 className="text-lg font-extrabold">GPU hours this lock covers</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="flex flex-col gap-1 rounded-[18px] bg-surface-2 p-4">
                  <span className="text-[13px] text-ink-2">Until this series ends</span>
                  <span className="font-mono text-xl">{hoursLeft.toFixed(1)} h</span>
                </div>
                <div className="flex flex-col gap-1 rounded-[18px] bg-surface-2 p-4">
                  <span className="text-[13px] text-ink-2">Per full period, stored in the lock</span>
                  <span className="font-mono text-xl">{size.hours} h</span>
                </div>
              </div>
              <p className="text-[13px] text-ink-2">
                About {(entered.hours / days).toFixed(1)} hours a day, the pace of your {bill ? "bill" : "earnings"}. To cover a
                different pace, change the numbers.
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
              <label className="flex gap-2.5 rounded-[14px] bg-surface-2 px-4 py-3 text-[13px] leading-snug">
                <input type="checkbox" checked={autoRoll} onChange={(e) => setAutoRoll(e.target.checked)} className="mt-0.5 size-4 shrink-0 accent-ink" />
                <span>
                  <span className="font-bold">Roll into the next series.</span> After settlement, the payout buys the same hours in the
                  next {KIND_NAMES[s.kind].toLowerCase()} series, so you do not have to lock again. You can turn it off in Positions.
                </span>
              </label>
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
