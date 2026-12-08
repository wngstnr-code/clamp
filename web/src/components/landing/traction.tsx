import { Button } from "../button";

/** Answer of the backend `GET /stats` (architecture section 5, W5). */
export type TractionStats = {
  markets: number;
  marketsResolved?: number;
  trades: number;
  wallets: number;
  volumeMusdc: number;
  /** The team's own load test wallets, reported apart by the backend and never counted above. */
  testWallets?: number;
  testTrades?: number;
};

const BACKEND = process.env.NEXT_PUBLIC_BACKEND_URL ?? "https://clamp-backend.vercel.app";

/** Traction from chain data, or null when the backend cannot answer in time. */
export async function readTraction(): Promise<TractionStats | null> {
  try {
    const res = await fetch(`${BACKEND}/stats`, { next: { revalidate: 60 }, signal: AbortSignal.timeout(10_000) });
    return res.ok ? ((await res.json()) as TractionStats) : null;
  } catch {
    return null;
  }
}

const int = (n: number) => Math.round(n).toLocaleString("en-US");

/** Landing · Traction (clamp.pen section 12): live numbers of the price markets, team wallets left out. */
export function Traction({ stats }: { stats: TractionStats | null }) {
  const numbers: [string, string, string][] = stats
    ? [
        [int(stats.wallets), "Wallets", "traded at least once"],
        [int(stats.trades), "Trades", "on the price markets"],
        [int(stats.volumeMusdc), "mUSDC volume", "test tokens, devnet"],
        ...(stats.marketsResolved === undefined ? [] : [[int(stats.marketsResolved), "Markets settled", "by the Clamp Index"] as [string, string, string]]),
      ]
    : [];
  return (
    <section className="bg-surface px-4 py-16 md:px-16 md:py-24">
      <div className="mx-auto flex max-w-[1248px] flex-col gap-14">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div className="flex max-w-[831px] flex-col gap-4">
            <h2 className="text-[40px] leading-none font-extrabold tracking-[-1.5px] lg:text-[60px]">Real trades, counted on-chain</h2>
            <p className="max-w-[620px] text-[19px] leading-normal text-ink-2">
              Every number here is read from Solana devnet, live. Our own wallets are left out.
            </p>
          </div>
          <div className="shrink-0">
            <Button href="/markets" variant="secondary">
              See every trade
            </Button>
          </div>
        </div>
        {stats ? (
          <div className="grid grid-cols-2 border-t-2 border-ink lg:grid-cols-4">
            {numbers.map(([n, label, sub]) => (
              <div key={label} className="flex flex-col gap-2 pt-7 pr-6">
                <span className="font-mono text-[44px] leading-tight md:text-[72px]">{n}</span>
                <span className="text-lg font-bold">{label}</span>
                <span className="text-sm text-muted">{sub}</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="border-t-2 border-ink pt-7 text-[15px] text-ink-2">The numbers cannot be read right now. Try again in a minute.</p>
        )}
        {stats?.testWallets ? (
          <p className="-mt-8 text-sm text-muted">
            Not counted above: {int(stats.testWallets)} test wallets the team runs to load test the markets ({int(stats.testTrades ?? 0)} trades).
          </p>
        ) : null}
      </div>
    </section>
  );
}
