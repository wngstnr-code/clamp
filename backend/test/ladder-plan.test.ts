import { describe, expect, it } from "vitest";

import { LADDER_MIN_TRADING_SECS, planLadder } from "../src/ladder.js";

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
