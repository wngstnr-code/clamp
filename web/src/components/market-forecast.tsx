"use client";

import { type ForecastBucket, impliedForecast } from "@clamp/sdk";
import { micro } from "@/lib/market";
import { Button } from "./button";
import { useLadder } from "./price-markets";

const usd2 = (v: bigint) => `$${micro(v).toFixed(2)}`;
const range = (b: ForecastBucket) =>
  b.from === null ? `under ${usd2(b.to!)}` : b.to === null ? `over ${usd2(b.from)}` : `${usd2(b.from)} to ${usd2(b.to)}`;

/** Index · H100 with forecast: the average the ladder implies, and the chance of each range as bars from zero. */
export function MarketForecast({ date, indexPrice }: { date: string | null; indexPrice: number | null }) {
  const { markets } = useLadder(date);
  const f = markets?.length ? impliedForecast(markets.map((m) => ({ strike: m.strike, pYes: m.priceYes }))) : null;
  const max = f ? Math.max(...f.buckets.map((b) => b.prob), 0.01) : 1;
  const idx = indexPrice === null ? null : BigInt(Math.round(indexPrice * 1e6));
  const holds = (b: ForecastBucket) => idx !== null && (b.from === null || idx >= b.from) && (b.to === null || idx < b.to);

  return (
    <section className="mt-6 flex flex-col gap-10 rounded-[36px] bg-surface p-6 md:p-9 lg:flex-row lg:gap-12">
      <div className="flex flex-col gap-3 lg:w-[420px] lg:shrink-0">
        <h2 className="text-[22px] font-extrabold">What the market expects for today</h2>
        <p className="font-mono text-[44px] md:text-[56px]">
          {f?.expected != null ? `$${micro(f.expected).toFixed(3)}` : markets === undefined ? "..." : "none yet"}
        </p>
        <p className="text-[15px] leading-normal text-ink-2">
          {f
            ? "Average H100 price the five Yes or No markets imply for today. Traders on the pm-AMM set it, the Clamp Index settles it at 00:16 WIB."
            : markets === null
              ? "The markets cannot be read from Solana right now."
              : "Five Yes or No markets on today's average open with each H100 daily series. Their prices give this forecast once they are live."}
        </p>
        <div className="pt-2">
          <Button href="/markets">Trade the markets</Button>
        </div>
      </div>
      {f && (
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <div className="flex flex-wrap justify-between gap-2 text-sm text-ink-2">
            <span>Chance the day&apos;s average lands in each range</span>
            {indexPrice !== null && <span className="font-mono">Index now ${indexPrice.toFixed(4)}</span>}
          </div>
          <div className="overflow-x-auto">
            <div className="flex min-w-[560px] flex-col gap-3">
              <div className="flex h-[228px] items-end gap-3 border-b border-line">
                {f.buckets.map((b) => (
                  <div key={range(b)} className="flex flex-1 flex-col items-center gap-1.5">
                    <span className={`font-mono text-sm ${holds(b) ? "text-ink" : "text-ink-2"}`}>{Math.round(b.prob * 100)}%</span>
                    <span className={`w-full rounded-t-[10px] ${holds(b) ? "bg-brand" : "bg-brand-soft"}`} style={{ height: `${(b.prob / max) * 187}px` }} />
                  </div>
                ))}
              </div>
              <div className="flex gap-3">
                {f.buckets.map((b) => (
                  <span key={range(b)} className="flex-1 text-center font-mono text-xs text-muted">
                    {range(b)}
                  </span>
                ))}
              </div>
            </div>
          </div>
          <p className="text-[13px] text-muted">Bars start at zero.{idx !== null ? " The blue bar holds the index now." : ""}</p>
        </div>
      )}
    </section>
  );
}
