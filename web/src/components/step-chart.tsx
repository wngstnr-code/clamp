"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { dayMonth, hhmm } from "@/lib/index-data";
import { usd4 } from "@/lib/live-index";

export type StepPoint = { ts: number; price: number; reporters: number };
/** The band of the series that is open now, drawn as two dotted lines (USD per GPU-hour). */
export type ChartBand = { lower: number; upper: number; name: string };

const H = 260;
const HOUR = 3_600;
// No update for longer than this and the index stops counting time (MAX_GAP in the program): the line breaks.
const MAX_GAP = 7_200;
// Rough width of one character of the 13 px axis labels, on the safe side, and the gap kept between labels.
const CHAR_PX = 7.5;
const LABEL_GAP = 16;

/** A drawn step: its value from `ts` on, and what the tooltip says about it. */
type Step = { ts: number; price: number; note: string };

/** Two decimals when they tell the values apart, four otherwise ($0.3518 needs four, $2.71 does not). */
function tickLabels(values: number[]) {
  const two = values.map((v) => `$${v.toFixed(2)}`);
  return new Set(two).size === values.length ? two : values.map((v) => usd4(v));
}

/**
 * One step per hour: the time-weighted average of the index in that hour, the way settlement averages
 * it (time after MAX_GAP without an update is not counted). An hour with no counted time is left out.
 */
function hourly(pts: StepPoint[], from: number, to: number): Step[] {
  const out: Step[] = [];
  for (let h = Math.floor(from / HOUR) * HOUR; h < to; h += HOUR) {
    let sum = 0;
    let secs = 0;
    let updates = 0;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i]!;
      const end = Math.min(pts[i + 1]?.ts ?? to, p.ts + MAX_GAP, h + HOUR, to);
      const start = Math.max(p.ts, h, from);
      if (end > start) {
        sum += p.price * (end - start);
        secs += end - start;
      }
      if (p.ts >= h && p.ts < h + HOUR) updates++;
    }
    if (secs > 0) {
      out.push({
        ts: Math.max(h, from),
        price: sum / secs,
        note: `${dayMonth(h)}, ${hhmm(h)} to ${hhmm(h + HOUR)} UTC average, ${updates} ${updates === 1 ? "update" : "updates"}`,
      });
    }
  }
  return out;
}

/**
 * The index as a step line (Index · Chart options, option B). Over a day each step is one accepted update;
 * over a week each step is one hour's time-weighted average. The line stays flat between steps because the
 * index does. The current value is tagged on the right, the open series' band is drawn dotted, and a
 * crosshair and tooltip show the step under the pointer.
 */
export function StepChart({
  points,
  from,
  to,
  registered,
  band,
  label,
}: {
  points: StepPoint[];
  from: number;
  to: number;
  registered: number | null;
  band: ChartBand | null;
  label: string;
}) {
  const week = to - from > 26 * HOUR;
  const steps = useMemo<Step[]>(() => {
    const pts = [...points].sort((a, b) => a.ts - b.ts);
    if (week) return hourly(pts, from, to);
    return pts.map((p) => ({
      ts: p.ts,
      price: p.price,
      note: `${hhmm(p.ts)} UTC, ${p.reporters}${registered ? ` of ${registered}` : ""} reporters`,
    }));
  }, [points, from, to, week, registered]);
  const gradient = useId();
  const plot = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<{ x: number; i: number } | null>(null);
  // Width of the time axis in px, measured, so labels that would overlap can be left out.
  const axis = useRef<HTMLDivElement>(null);
  const [axisW, setAxisW] = useState(0);
  useEffect(() => {
    const el = axis.current;
    if (!el) return;
    setAxisW(el.getBoundingClientRect().width);
    const ro = new ResizeObserver(([e]) => setAxisW(e!.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, [steps.length > 0]); // the axis exists only once there are steps

  if (steps.length === 0) return <p className="py-24 text-center text-sm text-ink-2">History is not available right now.</p>;

  // The view spans the data and, when there is one, the band; the band then sits near the edges.
  const prices = steps.map((s) => s.price);
  const lo = Math.min(...prices, ...(band ? [band.lower] : []));
  const hi = Math.max(...prices, ...(band ? [band.upper] : []));
  const [top, bottom] = band ? [36, 224] : [78, 182];
  const flat = hi === lo;
  const xOf = (ts: number) => ((ts - from) / (to - from)) * 1000;
  const yOf = (v: number) => (flat ? (top + bottom) / 2 : bottom - ((v - lo) / (hi - lo)) * (bottom - top));

  // Runs of steps with no hole; a step holds until the next one, for at most `hold` seconds.
  const hold = week ? HOUR : MAX_GAP;
  const runs: Step[][] = [];
  for (const s of steps) {
    const run = runs.at(-1);
    if (run && s.ts - run.at(-1)!.ts <= hold) run.push(s);
    else runs.push([s]);
  }
  const last = steps.at(-1)!;
  const lines = runs.map((run, r) => {
    const end = r === runs.length - 1 ? to : Math.min(run.at(-1)!.ts + hold, to);
    let d = `M${xOf(run[0]!.ts)} ${yOf(run[0]!.price)}`;
    for (let i = 1; i < run.length; i++) d += ` H${xOf(run[i]!.ts)} V${yOf(run[i]!.price)}`;
    return { d: `${d} H${xOf(end)}`, x0: xOf(run[0]!.ts), x1: xOf(end), end };
  });
  const holes = runs.length > 1;

  const grid = flat ? [lo] : [hi, (hi + lo) / 2, lo];
  const gridLabels = tickLabels(grid);

  // Round times on the x axis: every 6 hours over a day, every day over a week. The start and "now"
  // labels get shorter on a narrow axis, and a round time that would touch a kept label is left out.
  const every = week ? 24 * HOUR : 6 * HOUR;
  const span = to - from;
  const px = (text: string) => text.length * CHAR_PX;
  const short = axisW < 360;
  const startText = week ? dayMonth(from) : short ? hhmm(from) : `${hhmm(from)} yesterday`;
  const nowText = short ? "now" : `${hhmm(to)} now`;
  const marks: number[] = [];
  let right = px(startText); // right edge of the last kept label
  const limit = axisW - px(nowText); // left edge of the "now" label
  for (let t = Math.ceil(from / every) * every; axisW > 0 && t < to; t += every) {
    const x = ((t - from) / span) * axisW;
    const half = px(week ? dayMonth(t) : hhmm(t)) / 2;
    if (x - half >= right + LABEL_GAP && x + half <= limit - LABEL_GAP) {
      marks.push(t);
      right = x + half;
    }
  }

  const onMove = (e: React.PointerEvent) => {
    const box = plot.current!.getBoundingClientRect();
    const f = Math.min(1, Math.max(0, (e.clientX - box.left) / box.width));
    const t = from + f * span;
    let i = -1;
    for (let k = 0; k < steps.length && steps[k]!.ts <= t; k++) i = k;
    // in a hole there is nothing to show
    const inHole = i >= 0 && i < steps.length - 1 && t - steps[i]!.ts > hold;
    setHover(i < 0 || inHole ? null : { x: f, i });
  };
  const hs = hover ? steps[hover.i]! : null;
  const tag = "absolute right-0 -translate-y-1/2 rounded-[6px] px-1.5 py-0.5 font-mono text-[11px] leading-4";

  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-3">
        <div className="relative h-[260px] w-14 shrink-0 font-mono text-xs text-muted" aria-hidden>
          {grid.map((v, i) => (
            <span key={v} className="absolute left-0 -translate-y-1/2" style={{ top: yOf(v) }}>
              {gridLabels[i]}
            </span>
          ))}
        </div>
        <div
          ref={plot}
          role="img"
          aria-label={label}
          onPointerMove={onMove}
          onPointerLeave={() => setHover(null)}
          className="relative h-[260px] min-w-0 flex-1 touch-none"
        >
          <svg viewBox={`0 0 1000 ${H}`} preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
            <defs>
              <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" style={{ stopColor: "var(--color-brand)", stopOpacity: 0.18 }} />
                <stop offset="1" style={{ stopColor: "var(--color-brand)", stopOpacity: 0 }} />
              </linearGradient>
            </defs>
            {grid.map((v) => (
              <line key={v} x1={0} x2={1000} y1={yOf(v)} y2={yOf(v)} className="stroke-line" strokeWidth={1} vectorEffect="non-scaling-stroke" />
            ))}
            {band &&
              [band.upper, band.lower].map((v) => (
                <line
                  key={`b${v}`}
                  x1={0}
                  x2={1000}
                  y1={yOf(v)}
                  y2={yOf(v)}
                  className="stroke-ink-2"
                  strokeWidth={1}
                  strokeDasharray="2 4"
                  vectorEffect="non-scaling-stroke"
                />
              ))}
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
          {/* The current value: a dot at the right end, outside the SVG so it stays round. */}
          <span
            className="absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand ring-2 ring-surface"
            style={{ left: "100%", top: yOf(last.price) }}
          />
          {hover && hs && (
            <>
              <span className="pointer-events-none absolute inset-y-0 w-px bg-ink/20" style={{ left: `${hover.x * 100}%` }} />
              <span
                className="pointer-events-none absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand ring-2 ring-surface"
                style={{ left: `${hover.x * 100}%`, top: yOf(hs.price) }}
              />
              <div
                className={`pointer-events-none absolute top-2 z-10 flex flex-col gap-0.5 rounded-[14px] bg-ink px-3.5 py-2.5 whitespace-nowrap text-white ${hover.x > 0.6 ? "-ml-3 -translate-x-full" : "ml-3"}`}
                style={{ left: `${hover.x * 100}%` }}
              >
                <span className="font-mono text-sm">{usd4(hs.price)}</span>
                <span className="text-xs text-[#a9b1c6]">{hs.note}</span>
              </div>
            </>
          )}
        </div>
        {/* Right axis: the band and the current value as tags, the way trading charts mark levels. */}
        <div className="relative h-[260px] w-[92px] shrink-0" aria-hidden>
          {band &&
            [
              ["High", band.upper],
              ["Low", band.lower],
            ].map(([k, v]) => (
              <span key={k} className={`${tag} bg-surface-2 text-ink-2`} style={{ top: yOf(v as number) }}>
                {k} {usd4(v as number).replace("$", "")}
              </span>
            ))}
          <span className={`${tag} z-10 bg-brand text-white`} style={{ top: yOf(last.price) }}>
            {usd4(last.price)}
          </span>
        </div>
      </div>
      <div ref={axis} className="relative mr-[104px] ml-[68px] h-5 text-[13px] whitespace-nowrap text-muted">
        <span className="absolute left-0">{startText}</span>
        {marks.map((t) => (
          <span key={t} className="absolute -translate-x-1/2" style={{ left: `${((t - from) / span) * 100}%` }}>
            {week ? dayMonth(t) : hhmm(t)}
          </span>
        ))}
        <span className="absolute right-0">{nowText}</span>
      </div>
      <p className="text-sm text-ink-2">
        {week
          ? "Each step is one hour, the time-weighted average of the index in that hour, as settlement counts it."
          : "Each step is one accepted update. The line stays flat between updates because the index does."}{" "}
        {band && `Dotted lines: the band of the open ${band.name} series. `}
        Times in UTC.
        {holes && " A break means no update for over two hours: settlement does not count that time."}
      </p>
    </div>
  );
}
