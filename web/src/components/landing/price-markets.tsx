import { impliedForecast, LADDER_AUTHORITY, listLadderMarkets } from "@clamp/sdk";
import { Connection } from "@solana/web3.js";
import { Button } from "@/components/button";
import { Words } from "./motion";
import { RPC_URL } from "@/lib/config";

export type LadderSummary = { date: string; rows: { strike: number; pYes: number }[]; expected: number | null };

/**
 * The open ladder of the nearest H100 day, read on-chain the same way as /markets.
 * Null when the chain cannot be read; empty rows when no market is open.
 */
export async function readLadderSummary(): Promise<LadderSummary | null> {
  try {
    const now = Math.floor(Date.now() / 1000);
    const open = (await listLadderMarkets(new Connection(RPC_URL, "confirmed"), LADDER_AUTHORITY)).filter((m) => !m.resolved && m.endTs > now);
    const date = open[0]?.date;
    const day = open.filter((m) => m.date === date);
    if (!date || day.length === 0) return { date: "", rows: [], expected: null };
    const f = impliedForecast(day.map((m) => ({ strike: m.strike, pYes: m.priceYes })));
    return {
      date,
      rows: day.map((m) => ({ strike: Number(m.strike) / 1e6, pYes: m.priceYes })).reverse(),
      expected: f.expected === null ? null : Number(f.expected) / 1e6,
    };
  } catch {
    return null;
  }
}

/** Landing: the daily Yes or No price markets on the pm-AMM, with the live ladder when it can be read. */
export function LandingPriceMarkets({ ladder }: { ladder: LadderSummary | null }) {
  const live = ladder !== null && ladder.rows.length > 0;
  return (
    <section id="price-markets" className="bg-surface px-4 py-16 md:px-16 md:py-24">
      <div className="mx-auto flex max-w-[1248px] flex-col gap-12 xl:flex-row xl:gap-16">
        <div className="flex flex-col gap-5 xl:w-[480px] xl:shrink-0">
          <h2 data-motion="words" className="text-[40px] leading-none font-extrabold tracking-[-1.5px] lg:text-[60px]">
            <Words text="Trade where the price ends today" />
          </h2>
          <p data-motion="up" style={{ "--i": 1 } as React.CSSProperties} className="text-[19px] leading-normal text-ink-2">
            Every day opens five Yes or No markets on the H100 average: will it end above $X? Prices come from the pm-AMM, a
            prediction market maker on Solana. The Clamp Index settles each one, and anyone can check it on-chain.
          </p>
          <p data-motion="up" style={{ "--i": 2 } as React.CSSProperties} className="text-[17px] leading-normal text-ink-2">
            Renters buy Yes above their budget price. Owners buy No below their floor.
          </p>
          <div data-motion="up" style={{ "--i": 3 } as React.CSSProperties} className="pt-2">
            <Button href="/markets">Trade the markets</Button>
          </div>
        </div>

        <div data-motion="up" style={{ "--i": 1 } as React.CSSProperties} className="flex min-w-0 flex-1 flex-col gap-5 rounded-[36px] bg-[#fcfcfc] p-6 ring-1 ring-line md:p-9">
          {live ? (
            <>
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div className="flex flex-col gap-1">
                  <span className="text-sm text-ink-2">Market expects the H100 average for {ladder.date} at</span>
                  <span className="font-mono text-[40px] leading-tight md:text-[52px]">
                    {ladder.expected !== null ? `$${ladder.expected.toFixed(3)}` : "not yet"}
                  </span>
                </div>
                <span className="text-sm text-muted">Live from Solana devnet</span>
              </div>
              <ul data-motion="bars" className="flex flex-col gap-3 border-t border-line pt-5">
                {ladder.rows.map((r, i) => (
                  <li key={r.strike} className="grid grid-cols-[112px_minmax(0,1fr)_48px] items-center gap-4 text-[15px]">
                    <span>Above ${r.strike.toFixed(2)}</span>
                    <span className="h-3 overflow-hidden rounded-full bg-surface-2">
                      <span
                        data-bar
                        className="block h-full rounded-full bg-brand"
                        style={{ width: `${Math.round(r.pYes * 100)}%`, "--i": Math.min(i, 5) } as React.CSSProperties}
                      />
                    </span>
                    <span className="text-right font-mono">{Math.round(r.pYes * 100)}%</span>
                  </li>
                ))}
              </ul>
              <p className="text-sm text-muted">Chance of Yes, from the Yes price on the pm-AMM.</p>
            </>
          ) : (
            <p className="my-auto text-[17px] leading-normal text-ink-2">
              {ladder === null
                ? "The markets cannot be read from Solana right now. Open the markets page to try again."
                : "No market is open this moment. A new set opens with each H100 daily series."}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
