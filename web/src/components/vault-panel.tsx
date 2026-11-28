"use client";

import { getVault, sharesMintPda, TUSDC_MINT, type VaultView } from "@clamp/sdk";
import { useAnchorWallet, useConnection } from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";
import { getAssociatedTokenAddressSync } from "@solana/spl-token";
import type { PublicKey } from "@solana/web3.js";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { amount2, micro } from "@/lib/market";
import { parseAmount, vaultMove } from "@/lib/market-tx";
import { Icon } from "./icon";

const six = (v: number) => v.toFixed(6);
/**
 * Rounded down to `d` decimals, like the program (shares and payouts are floored), so a preview never shows
 * more than the user gets. The tiny nudge undoes float noise such as 0.29 * 100 = 28.999999999999996.
 */
const down = (v: number, d: number) => Math.floor(v * 10 ** d + 1e-6) / 10 ** d;

/** The Warning of the design system (8 · Vault): yellow card, icon, bold title, plain line. */
function Warning({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div role="status" className="flex gap-4 rounded-[24px] bg-[#fdf3d7] p-5 text-[#5c4300]">
      <Icon name="triangle-alert" className="size-[22px] shrink-0 text-[#8a6400]" />
      <div className="flex flex-col gap-1.5">
        <p className="text-base font-extrabold">{title}</p>
        <p className="text-sm">{children}</p>
      </div>
    </div>
  );
}

/** Deposit and withdraw, in every state of the design: no wallet, more than is free, waiting for settlement. */
export function VaultPanel() {
  const { connection } = useConnection();
  const wallet = useAnchorWallet();
  const { setVisible } = useWalletModal();
  const [vault, setVault] = useState<VaultView | null | "error">(null);
  const [bal, setBal] = useState<{ usdc: bigint; shares: bigint } | null>(null);
  const [tab, setTab] = useState<"Deposit" | "Withdraw">("Deposit");
  const [text, setText] = useState("100");
  const [busy, setBusy] = useState(false);
  const [sig, setSig] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const refresh = useCallback(async () => {
    try {
      setVault(await getVault(connection));
      if (!wallet) return setBal(null);
      const read = (a: PublicKey) => connection.getTokenAccountBalance(a).then((b) => BigInt(b.value.amount), () => 0n);
      const [usdc, shares] = await Promise.all([
        read(getAssociatedTokenAddressSync(TUSDC_MINT, wallet.publicKey)),
        read(getAssociatedTokenAddressSync(sharesMintPda(), wallet.publicKey)),
      ]);
      setBal({ usdc, shares });
    } catch {
      setVault((v) => (v && v !== "error" ? v : "error"));
    }
  }, [connection, wallet]);

  useEffect(() => {
    refresh();
    const id = setInterval(refresh, 30_000);
    return () => clearInterval(id);
  }, [refresh]);

  if (vault === null) return <div className="h-[460px] animate-pulse rounded-[32px] bg-surface" />;
  if (vault === "error" || !vault)
    return <p className="rounded-[32px] bg-surface p-7 text-sm text-ink-2">The vault cannot be read from Solana right now.</p>;

  const amount = parseAmount(text);
  const waiting = vault.nav === null; // an active series expired and waits for settlement
  const price = vault.sharePrice === null ? null : micro(vault.sharePrice);
  const deposit = tab === "Deposit";
  const outValue = amount && price ? (deposit ? micro(amount) / price : micro(amount) * price) : null;
  const short = !!(bal && amount && amount > (deposit ? bal.usdc : bal.shares));
  const overFree = !deposit && outValue !== null && outValue > micro(vault.idle);

  const submit = async () => {
    if (!wallet || !amount) return;
    setBusy(true);
    setSig(null);
    setError(null);
    try {
      setSig(await vaultMove(connection, wallet, deposit, amount));
      await refresh();
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setError(/reject|denied|cancel/i.test(msg) ? "You cancelled the transaction in your wallet." : `The transaction failed: ${msg.slice(0, 160)}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      {waiting && (
        <Warning title="Deposits and withdrawals wait a moment">
          A series of the vault has expired. Anyone can settle it; the vault is valued again as soon as it is.
        </Warning>
      )}
      {wallet && bal && bal.shares === 0n && !sig && (
        // 8 · Vault, "No deposit yet": the first view for a new depositor.
        <section className="flex flex-col items-center gap-3 rounded-[32px] bg-surface p-6 text-center">
          <Image src="/landing/clam-vault.jpg" alt="" width={96} height={96} className="size-24 rounded-full bg-[#f1e7da] object-cover" />
          <p className="text-[19px] font-extrabold">You have no shares yet</p>
          <p className="text-sm text-ink-2">Deposit tUSDC to fund both sides of every series and earn the trade fees.</p>
          <button
            onClick={() => {
              setTab("Deposit");
              input.current?.focus();
            }}
            className="group flex h-12 items-center gap-3 rounded-full bg-ink py-1.5 pr-1.5 pl-[22px] text-[15px] font-medium text-white transition-colors hover:bg-brand"
          >
            Make a deposit
            <span className="grid size-9 place-items-center rounded-full bg-white text-ink">
              <Icon name="arrow-up-right" className="size-[17px]" />
            </span>
          </button>
        </section>
      )}
      <section className="flex flex-col gap-4 rounded-[36px] bg-surface p-5 ring-1 ring-line md:p-6">
        <div role="tablist" className="grid grid-cols-2 gap-1 rounded-full bg-surface-2 p-1">
          {(["Deposit", "Withdraw"] as const).map((t) => (
            <button
              key={t}
              role="tab"
              aria-selected={t === tab}
              onClick={() => {
                setTab(t);
                setSig(null);
                setError(null);
              }}
              className={`rounded-full py-2 text-sm font-semibold ${t === tab ? "bg-ink text-white" : "text-ink-2 hover:text-ink"}`}
            >
              {t}
            </button>
          ))}
        </div>
        <label
          className={`flex flex-col gap-2 rounded-[24px] bg-surface-2 px-5 py-4 ring-1 focus-within:ring-2 focus-within:ring-ink ${short ? "ring-down" : "ring-transparent"}`}
        >
          <span className="flex justify-between gap-3 text-[13px]">
            <span className="text-ink-2">{deposit ? "You deposit" : "You withdraw"}</span>
            {bal && (
              <span className="text-muted">
                {deposit ? `Balance ${amount2(micro(bal.usdc))}` : `Holding ${amount2(micro(bal.shares))}`}
              </span>
            )}
          </span>
          <span className="flex items-center justify-between gap-3">
            <input
              ref={input}
              inputMode="decimal"
              value={text}
              onChange={(e) => setText(e.target.value)}
              aria-label={deposit ? "You deposit" : "You withdraw"}
              className="w-full min-w-0 bg-transparent font-mono text-[28px] outline-none"
            />
            <span className="shrink-0 rounded-full bg-surface px-3 py-1 text-[13px] font-semibold">{deposit ? "tUSDC" : "shares"}</span>
          </span>
        </label>
        <div className="flex flex-col gap-2 text-sm">
          {[
            [deposit ? "You get" : "You receive", waiting ? "waiting for settlement" : outValue === null ? "n/a" : deposit ? `${down(outValue, 4).toFixed(4)} shares` : `${amount2(down(outValue, 2))} tUSDC`],
            ["Share price", price === null ? "n/a" : six(price)],
            deposit ? ["Fee", "none"] : ["Free in the vault now", `${amount2(micro(vault.idle))} tUSDC`],
          ].map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4">
              <span className="text-ink-2">{k}</span>
              <span className="font-mono">{v}</span>
            </div>
          ))}
        </div>
        {!wallet ? (
          <button onClick={() => setVisible(true)} className="h-12 rounded-full bg-ink font-semibold text-white transition-colors hover:bg-brand">
            Connect wallet
          </button>
        ) : (
          <button
            onClick={submit}
            disabled={busy || !amount || short || overFree || waiting}
            className="h-12 rounded-full bg-ink font-semibold text-white transition-colors enabled:hover:bg-brand disabled:bg-[#c9cdd6] disabled:text-ink-2"
          >
            {busy
              ? "Waiting for your wallet..."
              : waiting
                ? "Waiting for settlement"
                : short
                  ? deposit
                    ? "Not enough tUSDC"
                    : "Not enough shares"
                  : overFree
                    ? "Not enough free right now"
                    : deposit
                      ? `Deposit ${amount ? amount2(micro(amount)) : ""} tUSDC`
                      : `Withdraw ${outValue === null ? "" : amount2(down(outValue, 2))} tUSDC`}
          </button>
        )}
        {error && <p className="rounded-[14px] bg-[#fbe7e3] px-4 py-3 text-sm text-down">{error}</p>}
        {sig && (
          <a
            href={`https://explorer.solana.com/tx/${sig}?cluster=devnet`}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-2 rounded-[14px] bg-[#dff3ea] px-4 py-3 text-sm font-semibold text-up"
          >
            <Icon name="check" className="size-4" />
            Done. See the transaction
            <Icon name="external-link" className="ml-auto size-4" />
          </a>
        )}
        <p className="text-[13px] text-muted">Shares are rounded down. You can withdraw whenever enough tUSDC is idle.</p>
      </section>
      {overFree && (
        <Warning title={`${amount2(micro(vault.idle))} tUSDC is free now`}>
          The rest frees up as series settle and are swept back into the vault.
        </Warning>
      )}
    </div>
  );
}
