import { type LadderMarket, MUSDC_MINT, PROTOCOL_DAO, pmAmmClient } from "@clamp/sdk";
import type { AnchorWallet } from "@solana/wallet-adapter-react";
import { createAssociatedTokenAccountIdempotentInstruction, getAssociatedTokenAddressSync } from "@solana/spl-token";
import { ComputeBudgetProgram, type Connection, type PublicKey, Transaction, type TransactionInstruction } from "@solana/web3.js";

/** Their error texts may contain a long dash, which our UI text never uses. */
export const plainError = (s: string) => s.replace(/\s*[\u2013\u2014]\s*/g, ", ");

/** Raw mUSDC, YES and NO balances of a wallet in a ladder market (6 decimals); a missing account is 0. */
export async function ladderBalances(connection: Connection, m: LadderMarket, owner: PublicKey) {
  const read = (mint: PublicKey) =>
    connection.getTokenAccountBalance(getAssociatedTokenAddressSync(mint, owner), "confirmed").then(
      (b) => BigInt(b.value.amount),
      () => 0n,
    );
  const [musdc, yes, no] = await Promise.all([read(MUSDC_MINT), read(m.yesMint), read(m.noMint)]);
  return { musdc, yes, no };
}

async function send(connection: Connection, wallet: AnchorWallet, ixs: TransactionInstruction[]) {
  const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash("confirmed");
  const tx = new Transaction({ feePayer: wallet.publicKey, blockhash, lastValidBlockHeight }).add(
    // A swap alone used over 352k CU on devnet (2026-12-08); the pm-AMM SDK uses the 1.4M maximum too.
    ComputeBudgetProgram.setComputeUnitLimit({ units: 1_400_000 }),
    ...ixs,
  );
  const sig = await connection.sendRawTransaction((await wallet.signTransaction(tx)).serialize());
  const res = await connection.confirmTransaction({ signature: sig, blockhash, lastValidBlockHeight }, "confirmed");
  if (res.value.err) throw new Error(`transaction ${sig} failed on-chain: ${JSON.stringify(res.value.err)}`);
  return sig;
}

/** Creates a token account when it is missing (idempotent), paid by the wallet. */
const ataIx = (payer: PublicKey, mint: PublicKey, owner: PublicKey) =>
  createAssociatedTokenAccountIdempotentInstruction(payer, getAssociatedTokenAddressSync(mint, owner, true), owner, mint);

/**
 * Buy (mUSDC in) or sell (shares in) one side of a ladder market, raw amounts. The pm-AMM `swap` needs the
 * wallet's mUSDC, YES and NO accounts and both fee accounts (market creator and protocol DAO) to exist.
 */
export async function ladderSwap(
  connection: Connection,
  wallet: AnchorWallet,
  m: LadderMarket,
  buy: boolean,
  side: "yes" | "no",
  amountIn: bigint,
  minOut: bigint,
) {
  const client = await pmAmmClient(connection);
  const me = wallet.publicKey;
  const ix = await client.ix.swap({
    signer: me,
    market: m.address,
    direction: buy ? (side === "yes" ? "usdcToYes" : "usdcToNo") : side === "yes" ? "yesToUsdc" : "noToUsdc",
    amountIn,
    minOutput: minOut,
    creatorAuthority: m.authority,
    collateralMint: MUSDC_MINT,
  });
  const accounts = [ataIx(me, MUSDC_MINT, me), ataIx(me, m.yesMint, me), ataIx(me, m.noMint, me), ataIx(me, MUSDC_MINT, m.authority), ataIx(me, MUSDC_MINT, PROTOCOL_DAO)];
  return send(connection, wallet, [...accounts, ix]);
}

/** Claim a resolved market: each winning share pays 1 mUSDC. */
export async function claimLadder(connection: Connection, wallet: AnchorWallet, m: LadderMarket) {
  const client = await pmAmmClient(connection);
  const ix = await client.ix.claimWinnings({ signer: wallet.publicKey, market: m.address, collateralMint: MUSDC_MINT });
  return send(connection, wallet, [ataIx(wallet.publicKey, MUSDC_MINT, wallet.publicKey), ix]);
}

export type LadderClaim = { m: LadderMarket; musdc: bigint; sig: string; ts: number };

/**
 * The wallet's past `claim_winnings` on the ladder markets, newest first, read from its recent transactions:
 * the claim burns the shares, so balances no longer show it. mUSDC paid is the wallet's mUSDC change in that transaction.
 * ponytail: only the last `limit` transactions of the wallet; page with `before` if older claims must show.
 */
export async function ladderClaims(connection: Connection, owner: PublicKey, markets: LadderMarket[], limit = 20): Promise<LadderClaim[]> {
  const byAddress = new Map(markets.map((m) => [m.address.toBase58(), m]));
  const sigs = (await connection.getSignaturesForAddress(owner, { limit }, "confirmed")).filter((s) => !s.err);
  // One request at a time: the public devnet RPC answers 429 to batch requests, even of 5 (2026-12-09).
  const txs: Awaited<ReturnType<Connection["getParsedTransaction"]>>[] = [];
  for (const s of sigs)
    txs.push(await connection.getParsedTransaction(s.signature, { commitment: "confirmed", maxSupportedTransactionVersion: 0 }));
  const me = owner.toBase58();
  const mint = MUSDC_MINT.toBase58();
  const musdcOf = (bs: { owner?: string; mint: string; uiTokenAmount: { amount: string } }[] | null | undefined) =>
    (bs ?? []).filter((b) => b.owner === me && b.mint === mint).reduce((t, b) => t + BigInt(b.uiTokenAmount.amount), 0n);
  const out: LadderClaim[] = [];
  txs.forEach((tx, i) => {
    if (!tx?.meta?.logMessages?.some((l) => l.endsWith("Instruction: ClaimWinnings"))) return;
    const m = tx.transaction.message.accountKeys.map((k) => byAddress.get(k.pubkey.toBase58())).find(Boolean);
    if (!m) return;
    out.push({ m, musdc: musdcOf(tx.meta.postTokenBalances) - musdcOf(tx.meta.preTokenBalances), sig: sigs[i]!.signature, ts: tx.blockTime ?? 0 });
  });
  return out;
}

/** Turns a wallet or program error into one plain sentence. */
export function plainTxError(e: unknown) {
  const msg = plainError(e instanceof Error ? e.message : String(e));
  if (/reject|denied|cancel/i.test(msg)) return "You cancelled the transaction in your wallet.";
  // pm-AMM 6005 InsufficientOutput (0x1775) and 6007 SlippageExceeded (0x1777): the price moved past the
  // accepted 3%, the program refused the swap, so nothing was spent.
  if (/slippage|min.?out|"Custom":600[57]\b|0x177[57]\b/i.test(msg)) return "The price moved before your trade landed. Nothing was spent. Try again.";
  if (/insufficient/i.test(msg)) return "Not enough balance for this, including the network fee in SOL.";
  return `The transaction failed: ${msg.slice(0, 160)}`;
}
