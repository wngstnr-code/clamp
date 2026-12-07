// Price markets on the pm-AMM (spec 16, D-064): a ladder of binary "will the period average end above
// $X?" markets on the H100 daily series. Ladder math is pure; readers use @pm-amm/sdk read-only.

import { PmAmmClient, SWAP_FEE_BPS, decodeName, type MarketAccount } from "@pm-amm/sdk";
import { AnchorProvider, type Wallet } from "@anchor-lang/core";
import { capitalPhi, estimateSwapOutput, i80f48ToNumber, phi, priceFromReserves } from "@pm-amm/sdk/math";
import { type Connection, PublicKey } from "@solana/web3.js";

import { PPM } from "./constants.js";

/** Receives half of every pm-AMM swap fee; its mUSDC account must exist before a swap. */
export { PROTOCOL_DAO } from "@pm-amm/sdk";

/** pm-AMM program. The same id holds real USDC on mainnet, so Clamp only ever talks to it on devnet. */
export const PM_AMM_PROGRAM_ID = new PublicKey("GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y");
/** The pm-AMM test token on devnet (6 decimals), the collateral of every ladder market. */
export const MUSDC_MINT = new PublicKey("3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ");
/** The pm-AMM team's devnet faucet: POST `{ wallet }`, 1,000 mUSDC per wallet per hour. Answers cross-origin. */
export const MUSDC_FAUCET_URL = "https://pm-amm-devnet.vercel.app/api/faucet";
export const DEVNET_GENESIS_HASH = "EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG";

/** Creator and resolver of the ladder markets: the Clamp worker key (spec 16). Markets of any other authority never count. */
export const LADDER_AUTHORITY = new PublicKey("FxgwWh2iMLftA5PNTKCoXyDv9BN6JbERg16Qj4f8r2Bn");

/** Spec 16 parameters. */
export const LADDER_SIZE = 5;
/** One sigma of the settled daily average around the series center, in ppm of the center (calibrated in W1). */
export const LADDER_SIGMA_PPM = 16_500n;
export const LADDER_SEED_MIN_BPS = 100;
export const LADDER_SEED_MAX_BPS = 9_900;
/** Seed liquidity per market, mUSDC (human units, as `createMarket` takes it). */
export const LADDER_LIQUIDITY_MUSDC = 200;
/** Market account size of the current pm-AMM layout (older devnet accounts are skipped). */
export const PM_MARKET_SIZE = 443;

const CENT = 10_000n;
const roundTo = (v: bigint, step: bigint) => ((v + step / 2n) / step) * step;

/** Strikes of a series' ladder in micro-USD: the center rounded to the cent, plus j steps for j = -2..2. */
export function ladderStrikes(center: bigint): bigint[] {
  if (center <= 0n) throw new Error("center must be positive");
  const step = ladderStep(center);
  const mid = roundTo(center, CENT);
  const half = BigInt(LADDER_SIZE >> 1);
  return Array.from({ length: LADDER_SIZE }, (_, i) => mid + (BigInt(i) - half) * step);
}

/** Strike spacing: half a sigma, rounded to the cent, at least one cent. */
export function ladderStep(center: bigint): bigint {
  const step = roundTo((center * LADDER_SIGMA_PPM) / (2n * PPM), CENT);
  return step < CENT ? CENT : step;
}

/** Sigma (micro-USD) left at `remainingSecs` of a `periodSecs` window: shrinks like sqrt(time left). */
export function ladderSigma(center: bigint, remainingSecs: number, periodSecs: number): number {
  const left = Math.min(Math.max(remainingSecs, 0), periodSecs) / periodSecs;
  return (Number(center) * Number(LADDER_SIGMA_PPM)) / Number(PPM) * Math.sqrt(left);
}

/** Seed price of YES in bps: Phi((base - strike) / sigma), clamped to 1% to 99%. */
export function seedPriceBps(base: bigint, strike: bigint, sigma: number): number {
  const diff = Number(base - strike);
  // No uncertainty left: the outcome is known (equal means NO, the rule is strictly above).
  const p = sigma > 0 ? capitalPhi(diff / sigma) : diff > 0 ? 1 : 0;
  return Math.min(LADDER_SEED_MAX_BPS, Math.max(LADDER_SEED_MIN_BPS, Math.round(p * 10_000)));
}

/** Winning side for a settled average: YES only when strictly above the strike. */
export function resolutionFor(avg: bigint, strike: bigint): "yes" | "no" {
  return avg > strike ? "yes" : "no";
}

/** On-chain name of a ladder market, ASCII, under the 64 byte limit. `date` is the series expiry day (UTC). */
export function ladderMarketName(expiryTs: number, strike: bigint): string {
  const date = new Date(expiryTs * 1000).toISOString().slice(0, 10);
  return `Clamp H100 ${date} avg above $${(Number(strike) / 1e6).toFixed(2)}`;
}

const NAME_RE = /^Clamp H100 (\d{4}-\d{2}-\d{2}) avg above \$(\d+)\.(\d{2})$/;

/** Inverse of `ladderMarketName`, or null for any other market. */
export function parseLadderMarketName(name: string): { date: string; strike: bigint } | null {
  const m = NAME_RE.exec(name);
  return m ? { date: m[1]!, strike: BigInt(m[2]!) * PPM + BigInt(m[3]!) * CENT } : null;
}

export interface ForecastBucket {
  /** Micro-USD; null = open end. */
  from: bigint | null;
  to: bigint | null;
  prob: number;
}

/**
 * Forecast of the period average from the ladder's YES prices. P(avg > k) cannot rise as k rises, so a
 * running minimum removes crossed prices; bucket masses are the differences. The expected average uses
 * bucket midpoints, with the open tails at half a step beyond the outer strikes.
 */
export function impliedForecast(points: { strike: bigint; pYes: number }[]): { buckets: ForecastBucket[]; expected: bigint | null } {
  if (points.length === 0) return { buckets: [], expected: null };
  const pts = [...points].sort((a, b) => (a.strike < b.strike ? -1 : a.strike > b.strike ? 1 : 0));
  let min = 1;
  const p = pts.map((x) => (min = Math.min(min, Math.max(0, Math.min(1, x.pYes)))));
  const k = pts.map((x) => x.strike);
  const n = k.length;
  const half = n > 1 ? (k[1]! - k[0]!) / 2n : 0n;
  const buckets: ForecastBucket[] = [{ from: null, to: k[0]!, prob: 1 - p[0]! }];
  for (let i = 0; i + 1 < n; i++) buckets.push({ from: k[i]!, to: k[i + 1]!, prob: p[i]! - p[i + 1]! });
  buckets.push({ from: k[n - 1]!, to: null, prob: p[n - 1]! });
  const mid = (b: ForecastBucket) => (b.from === null ? b.to! - half : b.to === null ? b.from + half : (b.from + b.to) / 2n);
  const expected = buckets.reduce((s, b) => s + b.prob * Number(mid(b)), 0);
  return { buckets, expected: BigInt(Math.round(expected)) };
}

export interface LadderMarket {
  address: PublicKey;
  marketId: bigint;
  /** Series expiry day (UTC, yyyy-mm-dd) and strike in micro-USD, from the on-chain name. */
  date: string;
  strike: bigint;
  authority: PublicKey;
  yesMint: PublicKey;
  noMint: PublicKey;
  endTs: number;
  /** Raw mUSDC units, as stored at the last accrual. */
  reserveYes: number;
  reserveNo: number;
  /** Liquidity at the last accrual, paired with the stored reserves. */
  lEff: number;
  /** Price of YES, 0 to 1. */
  priceYes: number;
  resolved: boolean;
  winner: "yes" | "no" | null;
}

/** Ladder view of a pm-AMM market account, or null when its name is not a ladder name. */
export function ladderMarketView(address: PublicKey, m: MarketAccount): LadderMarket | null {
  const parsed = parseLadderMarketName(decodeName(m.name));
  if (!parsed) return null;
  const endTs = Number(m.endTs.toString());
  const x = i80f48ToNumber(m.reserveYes);
  const y = i80f48ToNumber(m.reserveNo);
  // Reserves only move at accruals, so pair them with the liquidity of that moment (as the pm-AMM app does).
  const lEff = i80f48ToNumber(m.lZero) * Math.sqrt(Math.max(endTs - Number(m.lastAccrualTs.toString()), 1));
  const winner = m.resolved ? (m.winningSide === 1 ? "yes" : m.winningSide === 2 ? "no" : null) : null;
  const priceYes = winner
    ? winner === "yes" ? 1 : 0
    : (x > 0 || y > 0) && lEff > 0
      ? priceFromReserves(x, y, lEff)
      : m.initialPriceBps / 10_000;
  return {
    address,
    marketId: BigInt(m.marketId.toString()),
    ...parsed,
    authority: m.authority,
    yesMint: m.yesMint,
    noMint: m.noMint,
    endTs,
    reserveYes: x,
    reserveNo: y,
    lEff,
    priceYes,
    resolved: m.resolved,
    winner,
  };
}

/**
 * pm-AMM client, read-only, or signing with `wallet` (the worker). Refuses any cluster but devnet, where
 * the program would hold real USDC.
 */
export async function pmAmmClient(connection: Connection, wallet?: Wallet): Promise<PmAmmClient> {
  if ((await connection.getGenesisHash()) !== DEVNET_GENESIS_HASH) throw new Error("pm-AMM markets run on devnet only");
  if (!wallet) return PmAmmClient.readOnly(connection, PM_AMM_PROGRAM_ID, MUSDC_MINT);
  const provider = new AnchorProvider(connection, wallet, { commitment: "confirmed" });
  return PmAmmClient.fromProvider(provider, PM_AMM_PROGRAM_ID, MUSDC_MINT);
}

/** Ladder markets created by `authority` (the Clamp worker), sorted by day then strike. Others' markets never count. */
export async function listLadderMarkets(connection: Connection, authority: PublicKey): Promise<LadderMarket[]> {
  const client = await pmAmmClient(connection);
  // The authority is the first field after the 8 byte discriminator. The SDK types only list dataSize,
  // Anchor passes any getProgramAccounts filter through.
  const filters = [{ dataSize: PM_MARKET_SIZE }, { memcmp: { offset: 8, bytes: authority.toBase58() } }];
  const all = await client.accounts.market.all(filters as unknown as { dataSize: number }[]);
  return all
    .map((a) => ladderMarketView(a.publicKey, a.account as MarketAccount))
    .filter((m): m is LadderMarket => m !== null && m.authority.equals(authority))
    .sort((a, b) => a.date.localeCompare(b.date) || (a.strike < b.strike ? -1 : a.strike > b.strike ? 1 : 0));
}

const NET_BPS = 10_000 - SWAP_FEE_BPS;

/**
 * Estimated shares for `amountIn` raw mUSDC: the 2% fee comes off the input, the rest trades on the curve.
 * An estimate from the stored reserves; the program accrues first, so a simulation is exact.
 */
export function quoteLadderBuy(m: LadderMarket, side: "yes" | "no", amountIn: number): { output: number; priceAfter: number } {
  const net = Math.floor((amountIn * NET_BPS) / 10_000);
  const est = estimateSwapOutput(m.reserveYes, m.reserveNo, m.lEff, net, side);
  return { output: Math.floor(est.output), priceAfter: est.priceAfter };
}

/**
 * Estimated raw mUSDC for selling `shares` of a side, after the 2% fee off the output. On the pm-AMM curve
 * y - x = L u, so selling s YES moves u to (y - x - s) / L, and the pool pays the pairs it can burn.
 */
export function quoteLadderSell(m: LadderMarket, side: "yes" | "no", shares: number): { output: number; priceAfter: number } {
  const { reserveYes: x, reserveNo: y, lEff: L } = m;
  if (L <= 0 || shares <= 0) return { output: 0, priceAfter: m.priceYes };
  const u = (y - x + (side === "yes" ? -shares : shares)) / L;
  const gross = side === "yes" ? x + shares - L * (u * capitalPhi(u) + phi(u) - u) : y + shares - L * (u * capitalPhi(u) + phi(u));
  return { output: Math.max(0, Math.floor((gross * NET_BPS) / 10_000)), priceAfter: capitalPhi(u) };
}
