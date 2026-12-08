// Test drip (W8): a small amount of devnet mUSDC from the worker, for a wallet that cannot get any from the
// pm-AMM faucet because its shared daily cap is used up. Devnet test tokens only: the worker holds no real funds.

import { MUSDC_MINT } from "@clamp/sdk";
import {
  createAssociatedTokenAccountIdempotentInstruction,
  createTransferCheckedInstruction,
  getAssociatedTokenAddressSync,
} from "@solana/spl-token";
import { type Connection, type Keypair, PublicKey, sendAndConfirmTransaction, Transaction } from "@solana/web3.js";

import type { Store } from "./store.js";

/** mUSDC per drip: enough for a few trades on the ladder. */
export const DRIP_MUSDC = 20;
/** Drips per UTC day, all wallets together: new wallets are free, so this bounds what the drip can lose. */
export const DRIP_DAILY_CAP = 40;
/**
 * The worker keeps this much before it drips anything. The next ladder is paid by the liquidity that comes back
 * from the open one when it resolves, so the reserve only covers what the worker's LP position may lose to
 * traders (spent 1,000 seed on 8 December, about 1,550 came back).
 */
export const DRIP_RESERVE_MUSDC = 300;
/** What the worker keeps for drips above the reserve: twenty drips. */
export const DRIP_BUFFER_MUSDC = 20 * DRIP_MUSDC;
const DECIMALS = 6;
const raw = (musdc: number) => BigInt(musdc) * 10n ** BigInt(DECIMALS);

export type DripRefusal = "invalid wallet" | "team wallet" | "already dripped" | "daily cap reached" | "drip wallet is low";

/** Why a drip to `wallet` is refused, or null when it may go out. */
export function dripRefusal(x: { wallet: string; valid: boolean; team: Set<string>; dripped: boolean; today: number; balance: bigint }): DripRefusal | null {
  if (!x.valid) return "invalid wallet";
  if (x.team.has(x.wallet)) return "team wallet";
  if (x.dripped) return "already dripped";
  if (x.today >= DRIP_DAILY_CAP) return "daily cap reached";
  if (x.balance < raw(DRIP_RESERVE_MUSDC) + raw(DRIP_MUSDC)) return "drip wallet is low";
  return null;
}

/** A base58 key on the ed25519 curve: a wallet, not a program address. */
function walletKey(s: string): PublicKey | null {
  try {
    const k = new PublicKey(s);
    return PublicKey.isOnCurve(k.toBytes()) ? k : null;
  } catch {
    return null;
  }
}

/** One wallet at a time per instance, so two requests for the same wallet cannot both pass the check. */
const inFlight = new Set<string>();

/** Sends the drip and logs it as `drip:<wallet>` in `crank_runs`, which is also the once per wallet record. */
export async function drip(connection: Connection, worker: Keypair, store: Store, wallet: string, team: Set<string>): Promise<{ signature: string } | { error: DripRefusal | "busy" }> {
  const to = walletKey(wallet);
  if (to && inFlight.has(wallet)) return { error: "busy" };
  if (to) inFlight.add(wallet);
  try {
    const from = getAssociatedTokenAddressSync(MUSDC_MINT, worker.publicKey);
    const since = new Date();
    since.setUTCHours(0, 0, 0, 0);
    const [dripped, today, balance] = to
      ? await Promise.all([
          store.hasSuccess(`drip:${wallet}`),
          store.countSuccess("drip:", since),
          connection.getTokenAccountBalance(from, "confirmed").then((b) => BigInt(b.value.amount), () => 0n),
        ])
      : [false, 0, 0n];
    const refusal = dripRefusal({ wallet, valid: to !== null, team, dripped, today, balance });
    if (refusal || !to) return { error: refusal ?? "invalid wallet" };

    const ata = getAssociatedTokenAddressSync(MUSDC_MINT, to);
    const tx = new Transaction().add(
      createAssociatedTokenAccountIdempotentInstruction(worker.publicKey, ata, to, MUSDC_MINT),
      createTransferCheckedInstruction(from, MUSDC_MINT, ata, worker.publicKey, raw(DRIP_MUSDC), DECIMALS),
    );
    const signature = await sendAndConfirmTransaction(connection, tx, [worker], { commitment: "confirmed" });
    await store.logRun(`drip:${wallet}`, true, `${DRIP_MUSDC} mUSDC test drip`, signature);
    return { signature };
  } finally {
    if (to) inFlight.delete(wallet);
  }
}
