import { describe, expect, it } from "vitest";

import type { LadderMarket } from "@clamp/sdk";

import { finalForecasts, LADDER_MIN_TRADING_SECS, lpResidualsPending, planLadder, planResolve } from "../src/ladder.js";

const T = 1_800_000_000;
const s = { center: 2_534_567n, startTs: T, closeTs: T + 82_800, expiryTs: T + 86_400 };

describe("ladder plan", () => {
  it("plans all five strikes at series start, centered, with the middle at 50%", () => {
    const plan = planLadder(s, s.center, [], T);
    expect(plan.map((p) => p.strike)).toEqual([2_490_000n, 2_510_000n, 2_530_000n, 2_550_000n, 2_570_000n]);
    expect(plan.map((p) => p.name)).toContain("Clamp H100 2027-01-16 avg above $2.53");
    expect(plan[0]!.seedBps).toBeGreaterThan(plan[4]!.seedBps);
  });

  it("only plans the strikes that have no market yet, so repeated ticks create nothing twice", () => {
    expect(planLadder(s, s.center, [2_490_000n, 2_530_000n], T).map((p) => p.strike)).toEqual([2_510_000n, 2_550_000n, 2_570_000n]);
    expect(planLadder(s, s.center, [2_490_000n, 2_510_000n, 2_530_000n, 2_550_000n, 2_570_000n], T)).toEqual([]);
  });

  it("plans nothing with less than an hour of trading left", () => {
    expect(planLadder(s, s.center, [], s.closeTs - LADDER_MIN_TRADING_SECS + 1)).toEqual([]);
    expect(planLadder(s, s.center, [], s.closeTs - LADDER_MIN_TRADING_SECS)).toHaveLength(5);
  });

  it("late in the period the seeds follow the projected average with a narrower sigma", () => {
    const late = planLadder(s, 2_560_000n, [], s.closeTs - LADDER_MIN_TRADING_SECS);
    // Base 2.56 is above 2.55 and below 2.57: those two seeds sit on either side of 50%.
    expect(late[3]!.seedBps).toBeGreaterThan(5_000);
    expect(late[4]!.seedBps).toBeLessThan(5_000);
    expect(late[0]!.seedBps).toBe(9_900);
  });
});

describe("ladder resolve plan", () => {
  const m = (date: string, strike: bigint, resolved = false) => ({ date, strike, endTs: T, resolved }) as LadderMarket;
  const settled = new Map([["2027-01-16", 2_530_000n]]);

  it("resolves a settled day by its average, equal to the strike is NO", () => {
    const plan = planResolve([m("2027-01-16", 2_510_000n), m("2027-01-16", 2_530_000n), m("2027-01-16", 2_550_000n)], settled, T);
    expect(plan.map((p) => p.side)).toEqual(["yes", "no", "no"]);
    expect(plan[0]!.avg).toBe(2_530_000n);
  });

  it("waits for the end of trading and for the settlement", () => {
    expect(planResolve([m("2027-01-16", 2_510_000n)], settled, T - 1)).toEqual([]);
    expect(planResolve([m("2027-01-17", 2_510_000n)], settled, T)).toEqual([]);
  });

  it("keeps resolved markets so the worker's liquidity can still come out", () => {
    expect(planResolve([m("2027-01-16", 2_510_000n, true)], settled, T)).toHaveLength(1);
  });
});

describe("ladder final forecast", () => {
  const m = (date: string, strike: bigint, priceYes: number, resolved = false) => ({ date, strike, priceYes, resolved }) as LadderMarket;
  const avg = 2_530_000n;

  it("logs the implied expected average of an unresolved day next to its settled average", () => {
    const day = [m("2027-01-16", 2_510_000n, 0.9), m("2027-01-16", 2_530_000n, 0.5), m("2027-01-16", 2_550_000n, 0.1)];
    const [f] = finalForecasts(day.map((x) => ({ m: x, avg })));
    // Symmetric prices around the middle strike: the forecast is the middle strike.
    expect(f).toEqual({ date: "2027-01-16", expected: 2_530_000n, avg, markets: 3 });
  });

  it("skips a day once any of its markets is resolved, since its prices are gone", () => {
    const day = [m("2027-01-16", 2_510_000n, 1, true), m("2027-01-16", 2_530_000n, 0.5)];
    expect(finalForecasts(day.map((x) => ({ m: x, avg })))).toEqual([]);
  });

  it("gives one forecast per day", () => {
    const all = [m("2027-01-16", 2_530_000n, 0.5), m("2027-01-17", 2_530_000n, 0.5), m("2027-01-17", 2_550_000n, 0.2)];
    expect(finalForecasts(all.map((x) => ({ m: x, avg }))).map((f) => [f.date, f.markets])).toEqual([["2027-01-16", 1], ["2027-01-17", 2]]);
  });
});

// Stand-in for the pm-AMM's BN fields: only eq and isZero are used.
type B = { v: bigint; eq(o: B): boolean; isZero(): boolean };
const b = (v: bigint): B => ({ v, eq: (o) => o.v === v, isZero: () => v === 0n });

describe("lp residuals", () => {
  const market = { cumYesPerShare: b(500n), cumNoPerShare: b(700n) };
  const lp = (yes: bigint, no: bigint, exYes = 0n, exNo = 0n, shares = 10n) => ({
    shares: b(shares),
    yesPerShareCheckpoint: b(yes),
    noPerShareCheckpoint: b(no),
    excessYes: b(exYes),
    excessNo: b(exNo),
  });

  it("is pending while a checkpoint is behind the market", () => {
    expect(lpResidualsPending(market, lp(0n, 0n))).toBe(true);
    expect(lpResidualsPending(market, lp(500n, 600n))).toBe(true);
  });

  it("is done once both checkpoints caught up and no excess is left", () => {
    expect(lpResidualsPending(market, lp(500n, 700n))).toBe(false);
  });

  it("stays pending while excess is left, also without shares", () => {
    expect(lpResidualsPending(market, lp(500n, 700n, 1n))).toBe(true);
    expect(lpResidualsPending(market, lp(0n, 0n, 0n, 3n, 0n))).toBe(true);
    expect(lpResidualsPending(market, lp(0n, 0n, 0n, 0n, 0n))).toBe(false);
  });
});
