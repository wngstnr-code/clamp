"use client";

import { useId, useRef, useState } from "react";
import { hhmm } from "@/lib/index-data";
import { usd4 } from "@/lib/live-index";

const H = 100;
// Highest value at 20% of the height, lowest at 80%; a flat index sits in the middle.
const TOP = 20;
const BOTTOM = 80;
// No update for longer than this and the index stops counting time (MAX_GAP in the program): the line breaks.
const MAX_GAP = 7_200;

/**
 * A small step line of the index for the overview cards (Index · Chart options, option C): the same shape
 * as the detail chart, without axes. Each step is one accepted update; hovering shows the update in effect.
 */
export function StepSpark({
  points,
  from,
  to,
  label,
}: {
  points: { ts: number; price: number; reporters: number }[];
  from: number;
  to: number;
  label: string;
}) {
  const gradient = useId();
  const box = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<{ x: number; i: number } | null>(null);

  const pts = [...points].sort((a, b) => a.ts - b.ts);
  const prices = pts.map((p) => p.price);
  const lo = Math.min(...prices);
  const hi = Math.max(...prices);
  const xOf = (ts: number) => ((Math.max(ts, from) - from) / (to - from)) * 1000;
  const yOf = (v: number) => (hi === lo ? (TOP + BOTTOM) / 2 : BOTTOM - ((v - lo) / (hi - lo)) * (BOTTOM - TOP));

  const runs: (typeof pts)[] = [];
  for (const p of pts) {
    const run = runs.at(-1);
    if (run && p.ts - run.at(-1)!.ts <= MAX_GAP) run.push(p);
    else runs.push([p]);
  }
  const lines = runs.map((run, r) => {
    const end = r === runs.length - 1 ? to : Math.min(run.at(-1)!.ts + MAX_GAP, to);
    let d = `M${xOf(run[0]!.ts)} ${yOf(run[0]!.price)}`;
    for (let i = 1; i < run.length; i++) d += ` H${xOf(run[i]!.ts)} V${yOf(run[i]!.price)}`;
    return { d: `${d} H${xOf(end)}`, x0: xOf(run[0]!.ts) };
  });

  const onMove = (e: React.PointerEvent) => {
    const r = box.current!.getBoundingClientRect();
    const f = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    const t = from + f * (to - from);
    let i = -1;
    for (let k = 0; k < pts.length && pts[k]!.ts <= t; k++) i = k;
    // nothing to show before the first update or inside a break in the line
    const inHole = i >= 0 && i < pts.length - 1 && t - pts[i]!.ts > MAX_GAP;
    setHover(i < 0 || inHole ? null : { x: f, i });
  };
  const hp = hover ? pts[hover.i]! : null;

  return (
    <div
      ref={box}
      role="img"
      aria-label={label}
      onPointerMove={onMove}
      onPointerLeave={() => setHover(null)}
      className="relative h-24 touch-none"
    >
      <svg viewBox={`0 0 1000 ${H}`} preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible" aria-hidden>
        <defs>
          <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" style={{ stopColor: "var(--color-brand)", stopOpacity: 0.18 }} />
            <stop offset="1" style={{ stopColor: "var(--color-brand)", stopOpacity: 0 }} />
          </linearGradient>
        </defs>
        {lines.map((l) => (
          <path key={`a${l.x0}`} d={`${l.d} V${H} H${l.x0} Z`} fill={`url(#${gradient})`} />
        ))}
        {lines.map((l) => (
          <path
            key={`l${l.x0}`}
            d={l.d}
            fill="none"
            className="stroke-brand"
            strokeWidth={2}
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </svg>
      <span
        aria-hidden
        className="absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand ring-2 ring-surface"
        style={{ left: "100%", top: `${yOf(pts.at(-1)!.price)}%` }}
      />
      {hover && hp && (
        <>
          <span className="pointer-events-none absolute inset-y-0 w-px bg-ink/20" style={{ left: `${hover.x * 100}%` }} />
          <span
            className="pointer-events-none absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand ring-2 ring-surface"
            style={{ left: `${hover.x * 100}%`, top: `${yOf(hp.price)}%` }}
          />
          <div
            className={`pointer-events-none absolute bottom-full z-10 mb-2 flex flex-col gap-0.5 rounded-[12px] bg-ink px-3 py-2 whitespace-nowrap text-white ${hover.x > 0.6 ? "-translate-x-full" : ""}`}
            style={{ left: `${hover.x * 100}%` }}
          >
            <span className="font-mono text-sm">{usd4(hp.price)}</span>
            <span className="text-xs text-[#a9b1c6]">
              {hhmm(hp.ts)} UTC, {hp.reporters} reporters
            </span>
          </div>
        </>
      )}
    </div>
  );
}
