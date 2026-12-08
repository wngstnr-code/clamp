import { CLASS_H100 } from "@clamp/sdk";
import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/button";
import { Icon, type IconName } from "@/components/icon";
import { PriceMarkets } from "@/components/price-markets";
import { hhmm, readForecastResults } from "@/lib/index-data";
import { usd4 } from "@/lib/live-index";
import { averageSoFar, micro, timeLeft } from "@/lib/market";
import { readMarket } from "@/lib/market-data";

export const metadata: Metadata = { title: "H100 price markets · Clamp" };
export const revalidate = 30;

// 12 · Price markets, Markets · H100 ladder. Yes or No markets on the pm-AMM, settled by the H100 daily
// series. Ladder and trade panel are client side (components/price-markets.tsx); until markets exist the page says so.
export default async function PriceMarketsPage() {
  const now = Math.floor(Date.now() / 1000);
  const [market, results] = await Promise.all([readMarket(), readForecastResults()]);
  const index = market?.indexes.get(CLASS_H100) ?? null;
  // The H100 daily series that is still running: the window today's markets follow.
  const series =
    market?.series
      .filter((s) => s.classId === CLASS_H100 && s.kind === 0 && !s.settled && s.expiryTs > now)
      .sort((a, b) => a.expiryTs - b.expiryTs)[0] ?? null;
  const avg = series && index ? averageSoFar(series, index, now) : null;
  const trading = series !== null && now < series.closeTs;

  const stats: [string, string, string][] = [
    ["Index now", index ? usd4(micro(index.lastPrice)) : "not readable", index ? `Updated ${hhmm(index.lastTs)} UTC` : "Try again in a minute"],
    ["Average so far", avg !== null ? usd4(micro(avg)) : "none yet", series ? `Since ${hhmm(series.startTs)} UTC${new Date(series.startTs * 1000).getUTCDate() !== new Date(now * 1000).getUTCDate() ? " yesterday" : ""}` : "No H100 daily series open"],
    [
      trading ? "Trading closes in" : "Settles in",
      series ? timeLeft((trading ? series.closeTs : series.expiryTs) - now) : "no series",
      series ? `Settles from ${hhmm(series.expiryTs)} UTC` : "A new series opens every day",
    ],
  ];

  return (
    <>
      <header className="flex flex-col gap-3.5 px-2 pt-10 pb-8 md:pt-12">
        <Link href="/market" className="flex w-fit items-center gap-2 text-[15px] font-semibold text-ink-2 hover:text-ink">
          <Icon name="arrow-left" className="size-4" />
          Market
        </Link>
        <div className="flex flex-wrap items-center gap-4">
          <h1 className="text-[40px] leading-[1.05] font-extrabold tracking-[-1.5px] md:text-[64px] md:tracking-[-2px]">H100 price markets</h1>
          {series && (
            <span className="flex w-fit items-center gap-2 rounded-full bg-surface-2 px-3.5 py-2 text-sm font-semibold text-ink-2">
              <Icon name="calendar-clock" className="size-3.5" />
              {trading ? `Today, trading closes ${hhmm(series.closeTs)} UTC` : `Trading closed, settles ${hhmm(series.expiryTs)} UTC`}
            </span>
          )}
        </div>
        <p className="max-w-[760px] text-[17px] leading-normal text-ink-2 md:text-lg">
          Will today&apos;s average H100 rental price end above a price? Each Yes pays 1 mUSDC if it does, each No pays 1 mUSDC if
          it does not. The Clamp Index decides.
        </p>
      </header>

      <PriceMarkets
        date={series ? new Date(series.expiryTs * 1000).toISOString().slice(0, 10) : null}
        stats={stats}
        avgNote={avg !== null ? `Average so far ${usd4(micro(avg))}.` : null}
      >
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {(
            [
              ["cpu", "Renting GPUs?", "Buy Yes above your budget price. If rent goes up, the payout covers the extra."],
              ["server", "Renting out GPUs?", "Buy No below your target price. If rent goes down, the payout covers the gap."],
            ] as [IconName, string, string][]
          ).map(([icon, title, text]) => (
            <section key={title} className="flex gap-5 rounded-[36px] bg-surface p-6 md:p-8">
              <span className="grid size-14 shrink-0 place-items-center rounded-full bg-brand-soft text-brand">
                <Icon name={icon} className="size-6" />
              </span>
              <div className="flex flex-col gap-1.5">
                <h3 className="text-lg font-extrabold">{title}</h3>
                <p className="text-[15px] leading-normal text-ink-2">{text}</p>
              </div>
            </section>
          ))}
        </div>

        <section className="flex flex-col gap-5 rounded-[36px] bg-surface p-6 md:flex-row md:items-center md:gap-6 md:p-8">
          <span className="grid size-14 shrink-0 place-items-center rounded-full bg-brand-soft text-brand">
            <Icon name="shield-check" className="size-6" />
          </span>
          <div className="flex flex-1 flex-col gap-1">
            <h3 className="text-lg font-extrabold">Settled by the Clamp Index, checkable by anyone</h3>
            <p className="text-[15px] leading-normal text-ink-2">
              When the day ends, the on-chain average of the H100 daily series decides every market. Each market links to that average
              and to its resolve transaction.
            </p>
          </div>
          <div className="shrink-0">
            <Button href="/prices/h100" variant="secondary">
              See the index
            </Button>
          </div>
        </section>
        <section className="flex flex-col gap-5 rounded-[36px] bg-surface p-6 md:p-8">
          <div className="flex flex-col gap-1.5">
            <h3 className="text-lg font-extrabold">Forecast against result</h3>
            <p className="text-[15px] leading-normal text-ink-2">
              What the markets expected when trading closed, next to the average the Clamp program settled on-chain.
            </p>
          </div>
          {results === null ? (
            <p className="text-[15px] text-muted">Results cannot be read right now. Try again in a minute.</p>
          ) : results.length === 0 ? (
            <p className="text-[15px] text-muted">The first day shows here once its markets are resolved.</p>
          ) : (
            <table className="w-full text-left text-[15px]">
              <thead className="text-sm text-ink-2">
                <tr>
                  <th className="pb-2 font-semibold">Day (UTC)</th>
                  <th className="pb-2 font-semibold">Market expected</th>
                  <th className="pb-2 font-semibold">Settled average</th>
                  <th className="pb-2 text-right font-semibold">Off by</th>
                </tr>
              </thead>
              <tbody className="font-mono">
                {results.map((r) => (
                  <tr key={r.date} className="border-t border-line">
                    <td className="py-2.5">{r.date}</td>
                    <td className="py-2.5">{usd4(r.expected / 1e6)}</td>
                    <td className="py-2.5">{usd4(r.settled / 1e6)}</td>
                    <td className="py-2.5 text-right">{((Math.abs(r.expected - r.settled) / r.settled) * 100).toFixed(2)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </PriceMarkets>
    </>
  );
}
