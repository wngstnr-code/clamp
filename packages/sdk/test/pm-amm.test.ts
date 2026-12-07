import { BN } from "bn.js";
import { PublicKey } from "@solana/web3.js";
import type { MarketAccount } from "@pm-amm/sdk";
import { describe, expect, it } from "vitest";

import {
  impliedForecast,
  ladderMarketName,
  ladderMarketView,
  ladderSigma,
  ladderStep,
  ladderStrikes,
  parseLadderMarketName,
  quoteLadderBuy,
  quoteLadderSell,
  resolutionFor,
  seedPriceBps,
} from "../src/pm-amm.js";

const Q = 1n << 48n; // I80F48 scale of the pm-AMM account fields

describe("ladder strikes", () => {
  it("centers on the series center rounded to the cent, half a sigma apart", () => {
    // 2.534567 * 1.65% / 2 = 0.0209 -> 0.02
    expect(ladderStep(2_534_567n)).toBe(20_000n);
    expect(ladderStrikes(2_534_567n)).toEqual([2_490_000n, 2_510_000n, 2_530_000n, 2_550_000n, 2_570_000n]);
  });

  it("never spaces strikes below one cent", () => {
    expect(ladderStep(100_000n)).toBe(10_000n);
    expect(() => ladderStrikes(0n)).toThrow();
  });
});

describe("seed price", () => {
  const sigma = ladderSigma(2_530_000n, 86_400, 86_400);

  it("is 50% at the center and symmetric around it", () => {
    expect(seedPriceBps(2_530_000n, 2_530_000n, sigma)).toBe(5_000);
    const lo = seedPriceBps(2_530_000n, 2_490_000n, sigma);
    const hi = seedPriceBps(2_530_000n, 2_570_000n, sigma);
    expect(lo + hi).toBe(10_000);
    expect(lo).toBeGreaterThan(8_000);
    expect(lo).toBeLessThan(8_500);
  });

  it("clamps to 1% and 99%", () => {
    expect(seedPriceBps(3_000_000n, 2_000_000n, sigma)).toBe(9_900);
    expect(seedPriceBps(2_000_000n, 3_000_000n, sigma)).toBe(100);
  });

  it("with no time left the outcome is known, and equal is NO", () => {
    const none = ladderSigma(2_530_000n, 0, 86_400);
    expect(none).toBe(0);
    expect(seedPriceBps(2_530_000n, 2_530_000n, none)).toBe(100);
    expect(seedPriceBps(2_530_001n, 2_530_000n, none)).toBe(9_900);
  });

  it("sigma shrinks with the square root of time left", () => {
    expect(ladderSigma(2_530_000n, 21_600, 86_400)).toBeCloseTo(sigma / 2, 6);
  });
});

describe("resolution", () => {
  it("is YES only strictly above the strike", () => {
    expect(resolutionFor(2_530_001n, 2_530_000n)).toBe("yes");
    expect(resolutionFor(2_530_000n, 2_530_000n)).toBe("no");
    expect(resolutionFor(2_529_999n, 2_530_000n)).toBe("no");
  });
});

describe("market names", () => {
  it("round-trip and stay under 64 bytes", () => {
    const ts = Date.UTC(2026, 11, 8, 17, 16) / 1000;
    const name = ladderMarketName(ts, 2_490_000n);
    expect(name).toBe("Clamp H100 2026-12-08 avg above $2.49");
    expect(Buffer.byteLength(name)).toBeLessThanOrEqual(64);
    expect(parseLadderMarketName(name)).toEqual({ date: "2026-12-08", strike: 2_490_000n });
  });

  it("ignore other markets", () => {
    expect(parseLadderMarketName("Will SOL hit 300?")).toBeNull();
    expect(parseLadderMarketName("Clamp H100 2026-12-08 avg above $2.5")).toBeNull();
  });
});

describe("implied forecast", () => {
  const k = [2_490_000n, 2_510_000n, 2_530_000n, 2_550_000n, 2_570_000n];

  it("bucket masses sum to 1 and are never negative, also with crossed prices", () => {
    const f = impliedForecast(k.map((strike, i) => ({ strike, pYes: [0.8, 0.6, 0.65, 0.3, 0.1][i]! })));
    expect(f.buckets).toHaveLength(6);
    expect(f.buckets.reduce((s, b) => s + b.prob, 0)).toBeCloseTo(1, 12);
    for (const b of f.buckets) expect(b.prob).toBeGreaterThanOrEqual(0);
    expect(f.buckets[0]).toMatchObject({ from: null, to: 2_490_000n });
    expect(f.buckets[5]).toMatchObject({ from: 2_570_000n, to: null });
  });

  it("a symmetric ladder expects the middle strike", () => {
    const f = impliedForecast(k.map((strike, i) => ({ strike, pYes: [0.84, 0.69, 0.5, 0.31, 0.16][i]! })));
    expect(Number(f.expected)).toBeCloseTo(2_530_000, -1);
  });

  it("is empty without markets", () => {
    expect(impliedForecast([])).toEqual({ buckets: [], expected: null });
  });
});

describe("market view and quotes", () => {
  const endTs = 1_800_000_000;
  const account = (over: Partial<MarketAccount> = {}): MarketAccount =>
    ({
      authority: PublicKey.default,
      marketId: new BN(7),
      yesMint: PublicKey.default,
      noMint: PublicKey.default,
      endTs: new BN(endTs),
      lastAccrualTs: new BN(endTs - 40_000),
      lZero: new BN((1_000_000n * Q).toString()),
      // On the curve at P = 50%: x = y = L phi(0), with L = 1e6 * sqrt(40,000) = 2e8.
      reserveYes: new BN((79_788_456n * Q).toString()),
      reserveNo: new BN((79_788_456n * Q).toString()),
      resolved: false,
      winningSide: 0,
      initialPriceBps: 5_000,
      name: [...Buffer.from("Clamp H100 2026-12-08 avg above $2.53")],
      ...over,
    }) as MarketAccount;

  it("reads strike, price and liquidity at the last accrual", () => {
    const m = ladderMarketView(PublicKey.default, account())!;
    expect(m.strike).toBe(2_530_000n);
    expect(m.lEff).toBeCloseTo(1_000_000 * Math.sqrt(40_000), 0);
    expect(m.priceYes).toBeCloseTo(0.5, 6);
    expect(m.winner).toBeNull();
  });

  it("uses the seed price before any liquidity, and the winner once resolved", () => {
    const empty = account({ reserveYes: new BN(0), reserveNo: new BN(0), initialPriceBps: 1_600 });
    expect(ladderMarketView(PublicKey.default, empty)!.priceYes).toBe(0.16);
    const won = ladderMarketView(PublicKey.default, account({ resolved: true, winningSide: 2 }))!;
    expect(won).toMatchObject({ winner: "no", priceYes: 0 });
  });

  it("skips markets that are not on the ladder", () => {
    expect(ladderMarketView(PublicKey.default, account({ name: [...Buffer.from("Other")] }))).toBeNull();
  });

  it("buy takes the 2% fee off the input and moves the price toward the side bought", () => {
    const m = ladderMarketView(PublicKey.default, account())!;
    const yes = quoteLadderBuy(m, "yes", 10_000_000);
    // At 50% a share costs about 0.5, so 9.8 mUSDC after fee buys under 19.6 shares (price impact).
    expect(yes.output).toBeGreaterThan(18_500_000);
    expect(yes.output).toBeLessThan(19_600_000);
    expect(yes.priceAfter).toBeGreaterThan(0.5);
    expect(quoteLadderBuy(m, "no", 10_000_000).priceAfter).toBeLessThan(0.5);
    expect(quoteLadderBuy(m, "yes", 0).output).toBe(0);
  });

  it("sell pays a bit under the current price, after the fee, and moves the price away from the side sold", () => {
    const m = ladderMarketView(PublicKey.default, account())!;
    const yes = quoteLadderSell(m, "yes", 10_000_000);
    expect(yes.output).toBeGreaterThan(4_600_000);
    expect(yes.output).toBeLessThan(4_900_000);
    expect(yes.priceAfter).toBeLessThan(0.5);
    const no = quoteLadderSell(m, "no", 10_000_000);
    expect(no.output).toBe(yes.output);
    expect(no.priceAfter).toBeGreaterThan(0.5);
    expect(quoteLadderSell(m, "yes", 0).output).toBe(0);
  });

});
