import { CLASS_H100 } from "@clamp/sdk";
import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/button";
import { Icon, type IconName } from "@/components/icon";
import { MusdcFaucet } from "@/components/musdc-faucet";
import { hhmm } from "@/lib/index-data";
import { usd4 } from "@/lib/live-index";
import { averageSoFar, micro, timeLeft } from "@/lib/market";
import { readMarket } from "@/lib/market-data";

export const metadata: Metadata = { title: "H100 price markets · Clamp" };
export const revalidate = 30;

// 12 · Price markets, Markets · H100 ladder. Yes or No markets on the pm-AMM, settled by the H100 daily
// series. The ladder itself comes with the SDK pm-amm module (W2, #8); until markets exist the page says so.
export default async function PriceMarketsPage() {
  const now = Math.floor(Date.now() / 1000);
  const market = await readMarket();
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

      <dl className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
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
            </div>
            <div className="flex flex-col items-start gap-3 rounded-[24px] bg-surface-2 p-6">
              <span className="grid size-12 place-items-center rounded-full bg-brand-soft text-brand">
                <Icon name="calendar-clock" className="size-[22px]" />
              </span>
              <p className="text-lg font-extrabold">No markets open yet</p>
              <p className="max-w-[560px] text-[15px] leading-normal text-ink-2">
                Five Yes or No markets open together with an H100 daily series, each one at a different price around the
                band&apos;s center. They show up here as soon as they are live on devnet.
              </p>
            </div>
          </section>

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
        </div>

        <aside className="flex flex-col gap-4">
          <section className="flex flex-col gap-3 rounded-[36px] bg-surface p-6 ring-1 ring-line">
            <h2 className="text-xl font-extrabold">Trading opens with the first markets</h2>
            <p className="text-[15px] leading-normal text-ink-2">
              Trades run on the pm-AMM program on Solana devnet and are paid in test mUSDC, not tUSDC. Get some below so you are
              ready.
            </p>
          </section>
          <MusdcFaucet />
        </aside>
      </div>
    </>
  );
}
