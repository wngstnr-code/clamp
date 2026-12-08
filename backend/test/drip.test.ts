import { describe, expect, it } from "vitest";

import { DRIP_DAILY_CAP, DRIP_MUSDC, DRIP_RESERVE_MUSDC, dripRefusal } from "../src/drip.js";

const M = 1_000_000n;
const ok = { wallet: "W1", valid: true, team: new Set<string>(["T1"]), dripped: false, today: 0, balance: BigInt(DRIP_RESERVE_MUSDC + DRIP_MUSDC) * M };

describe("drip refusal", () => {
  it("lets a new outside wallet through while the worker keeps one ladder of seed liquidity", () => {
    expect(dripRefusal(ok)).toBeNull();
  });

  it("refuses an invalid key, a team wallet and a wallet that already got one", () => {
    expect(dripRefusal({ ...ok, valid: false })).toBe("invalid wallet");
    expect(dripRefusal({ ...ok, wallet: "T1" })).toBe("team wallet");
    expect(dripRefusal({ ...ok, dripped: true })).toBe("already dripped");
  });

  it("stops at the daily cap", () => {
    expect(dripRefusal({ ...ok, today: DRIP_DAILY_CAP - 1 })).toBeNull();
    expect(dripRefusal({ ...ok, today: DRIP_DAILY_CAP })).toBe("daily cap reached");
  });

  it("never drips into the ladder's seed reserve", () => {
    expect(dripRefusal({ ...ok, balance: BigInt(DRIP_RESERVE_MUSDC + DRIP_MUSDC) * M - 1n })).toBe("drip wallet is low");
  });
});
