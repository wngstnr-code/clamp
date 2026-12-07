"use client";

import { MUSDC_FAUCET_URL, MUSDC_MINT } from "@clamp/sdk";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";
import { getAssociatedTokenAddressSync } from "@solana/spl-token";
import { useEffect, useState } from "react";
import { amount2 } from "@/lib/market";
import { plainError } from "@/lib/pm-amm";
import { Icon } from "./icon";

/** The small faucet card of the price markets page (12 · Price markets): mUSDC balance and a claim through the pm-AMM faucet. */
export function MusdcFaucet() {
  const { connection } = useConnection();
  const { publicKey } = useWallet();
  const { setVisible } = useWalletModal();
  const [balance, setBalance] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string; sig?: string } | null>(null);

  useEffect(() => {
    setBalance(null);
    setMsg(null);
    if (!publicKey) return;
    let live = true;
    const ata = getAssociatedTokenAddressSync(MUSDC_MINT, publicKey);
    // A missing token account means the wallet holds no mUSDC yet.
    const read = () =>
      connection
        .getTokenAccountBalance(ata, "confirmed")
        .then(
          (b) => b.value.uiAmount ?? 0,
          () => 0,
        )
        .then((v) => live && setBalance(v));
    read();
    const sub = connection.onAccountChange(ata, read, { commitment: "confirmed" });
    return () => {
      live = false;
      connection.removeAccountChangeListener(sub);
    };
  }, [connection, publicKey]);

  const claim = async () => {
    if (!publicKey) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch(MUSDC_FAUCET_URL, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ wallet: publicKey.toBase58() }),
      });
      const body = (await res.json().catch(() => ({}))) as { signature?: string; amount?: number; error?: string };
      if (res.ok && body.signature) {
        setMsg({ ok: true, text: `${amount2(body.amount ?? 1000)} mUSDC sent. View transaction`, sig: body.signature });
      } else {
        setMsg({ ok: false, text: body.error ? plainError(body.error) : `The faucet answered ${res.status}. Try again in a minute.` });
      }
    } catch {
      setMsg({ ok: false, text: "The pm-AMM faucet cannot be reached right now. Try again in a minute." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="flex flex-col gap-4 rounded-[28px] bg-surface p-5">
      <div className="flex items-center gap-4">
        <span className="grid size-12 shrink-0 place-items-center rounded-full bg-brand-soft text-brand">
          <Icon name="droplet" className="size-[22px]" />
        </span>
        <div className="flex min-w-0 flex-1 flex-col">
          <p className="text-base font-extrabold">Need test mUSDC?</p>
          <p className="text-[13px] text-ink-2">
            {publicKey && balance !== null ? `You hold ${amount2(balance)} mUSDC. ` : ""}1,000 per hour, devnet only
          </p>
        </div>
        <button
          onClick={publicKey ? claim : () => setVisible(true)}
          disabled={busy}
          className="group flex h-12 shrink-0 items-center gap-3 rounded-full bg-surface py-1.5 pr-1.5 pl-[22px] text-[15px] font-medium ring-1 ring-line transition-colors enabled:hover:bg-ink enabled:hover:text-white enabled:hover:ring-ink disabled:opacity-60"
        >
          {busy ? "Sending..." : publicKey ? "Get" : "Connect"}
          <span className="grid size-9 place-items-center rounded-full bg-ink text-white group-enabled:group-hover:bg-white group-enabled:group-hover:text-ink">
            <Icon name={publicKey ? "arrow-down-to-line" : "arrow-up-right"} className="size-[17px]" />
          </span>
        </button>
      </div>
      {msg &&
        (msg.sig ? (
          <a
            href={`https://explorer.solana.com/tx/${msg.sig}?cluster=devnet`}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-2 rounded-[14px] bg-[#dff3ea] px-4 py-3 text-sm font-semibold text-up hover:underline"
          >
            <Icon name="check" className="size-4" />
            {msg.text}
          </a>
        ) : (
          <p className={`rounded-[14px] px-4 py-3 text-sm ${msg.ok ? "bg-[#dff3ea] text-up" : "bg-[#fbe7e3] text-down"}`}>{msg.text}</p>
        ))}
    </section>
  );
}
