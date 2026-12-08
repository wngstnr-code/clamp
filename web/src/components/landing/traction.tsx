import { Button } from "../button";
import { Count, Words } from "./motion";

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
  testVolumeMusdc?: number;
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

/**
 * Landing · Traction (clamp.pen section 12): live numbers of the price markets. Outside wallets when there are any;
 * until then the team's own test trades, labelled as developer testing so they never read as users.
 */
export function Traction({ stats }: { stats: TractionStats | null }) {
  const testing = stats !== null && stats.wallets === 0 && (stats.testTrades ?? 0) > 0;
  const numbers: [number, string, string][] = stats
    ? [
        ...(testing
          ? ([
              [stats.testWallets ?? 0, "Test wallets", "run by the Clamp team"],
              [stats.testTrades ?? 0, "Test trades", "on the price markets"],
              [stats.testVolumeMusdc ?? 0, "mUSDC volume", "test tokens, devnet"],
            ] as [number, string, string][])
          : ([
              [stats.wallets, "Wallets", "traded at least once"],
              [stats.trades, "Trades", "on the price markets"],
              [stats.volumeMusdc, "mUSDC volume", "test tokens, devnet"],
            ] as [number, string, string][])),
        ...(stats.marketsResolved === undefined ? [] : [[stats.marketsResolved, "Markets settled", "by the Clamp Index"] as [number, string, string]]),
      ]
    : [];
  return (
    <section className="bg-surface px-4 py-16 md:px-16 md:py-24">
      <div className="mx-auto flex max-w-[1248px] flex-col gap-14">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div className="flex flex-col gap-4">
            <h2 className="text-[40px] leading-none font-extrabold tracking-[-1.5px] lg:text-[60px] lg:whitespace-nowrap" data-motion="words">
              <Words text="Real trades, counted on-chain" />
            </h2>
            <p data-motion="up" style={{ "--i": 1 } as React.CSSProperties} className="max-w-[680px] text-[19px] leading-normal md:text-[22px] text-ink-2">
              {testing
                ? "Every number here is read from Solana devnet, live. No outside wallet has traded yet, so these are the team's own test trades."
                : "Every number here is read from Solana devnet, live. Our own wallets are left out."}
            </p>
          </div>
          <div data-motion="up" style={{ "--i": 2 } as React.CSSProperties} className="shrink-0">
            <Button href="/markets" variant="secondary">
              See every trade
            </Button>
          </div>
        </div>
        {stats ? (
          <div className="grid grid-cols-2 gap-3 md:gap-5 lg:grid-cols-4">
            {numbers.map(([n, label, sub], i) => (
              <div
                key={label}
                data-motion="up"
                style={{ "--i": i } as React.CSSProperties}
                className="flex flex-col gap-2 rounded-3xl border border-white/80 bg-brand-soft/60 bg-[linear-gradient(160deg,rgba(255,255,255,0.75),rgba(255,255,255,0)_55%)] p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_16px_40px_-20px_rgba(67,97,255,0.45)] ring-1 ring-brand/15 backdrop-blur-xl md:p-7"
              >
                <span className="font-mono text-[44px] leading-tight md:text-[80px]">
                  <Count value={n} />
                </span>
                <span className="text-xl font-bold md:text-2xl">{label}</span>
                <span className="text-base text-muted md:text-lg">{sub}</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-lg text-ink-2">The numbers cannot be read right now. Try again in a minute.</p>
        )}
        {testing ? (
          <p className="-mt-4 text-base text-muted md:text-lg">
            Developer testing only: trades from test wallets the team runs to load test the markets. Outside wallets: 0.
          </p>
        ) : stats?.testWallets ? (
          <p className="-mt-4 text-base text-muted md:text-lg">
            Not counted above: {int(stats.testWallets)} test wallets the team runs to load test the markets ({int(stats.testTrades ?? 0)} trades).
          </p>
        ) : null}
      </div>
    </section>
  );
}
