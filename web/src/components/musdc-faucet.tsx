"use client";

import { MUSDC_FAUCET_URL, MUSDC_MINT } from "@clamp/sdk";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";
import { getAssociatedTokenAddressSync } from "@solana/spl-token";
import { useEffect, useState } from "react";
import { amount2 } from "@/lib/market";
import { plainError } from "@/lib/pm-amm";
import { Icon } from "./icon";

const BACKEND = process.env.NEXT_PUBLIC_BACKEND_URL ?? "https://clamp-backend.vercel.app";
// Refusals of the backend's POST /drip (docs/architecture.md section 5), in plain words.
const DRIP_ERRORS: Record<string, string> = {
  "invalid wallet": "This wallet address was not accepted.",
  "team wallet": "Team wallets cannot use the backup drip.",
  "already dripped": "This wallet already got its backup mUSDC.",
  "daily cap reached": "The backup drip is used up for today. Try again tomorrow.",
  "drip wallet is low": "The backup drip is refilling. Try again in an hour.",
  busy: "The backup drip is busy. Try again in a minute.",
};

/** The small faucet card of the price markets page (12 · Price markets): mUSDC balance and a claim through the pm-AMM faucet. */
export function MusdcFaucet() {
  const { connection } = useConnection();
  const { publicKey } = useWallet();
  const { setVisible } = useWalletModal();
  const [balance, setBalance] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string; sig?: string } | null>(null);
  // The pm-AMM faucet refused or was unreachable: offer the backup drip (W8, issue #25).
  const [faucetFailed, setFaucetFailed] = useState(false);

  useEffect(() => {
    setBalance(null);
    setMsg(null);
    setFaucetFailed(false);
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

  const OFFLINE = "The shared pm-AMM faucet is offline. Use Get 20 mUSDC below instead.";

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
        // 402: the sponsor turned the faucet deployment off, so a retry will not help.
        const text = body.error ? plainError(body.error) : res.status === 402 ? OFFLINE : `The faucet answered ${res.status}. Try again in a minute.`;
        setMsg({ ok: false, text });
        setFaucetFailed(true);
      }
    } catch {
      // A disabled deployment fails the CORS preflight, so the browser only sees a network error.
      setMsg({ ok: false, text: OFFLINE });
      setFaucetFailed(true);
    } finally {
      setBusy(false);
    }
  };

  const drip = async () => {
    if (!publicKey) return;
    setBusy(true);
    setMsg(null);
    try {
      // No content-type header: a simple request needs no CORS preflight, which the deployed route does not answer.
      const res = await fetch(`${BACKEND}/drip`, {
        method: "POST",
        body: JSON.stringify({ wallet: publicKey.toBase58() }),
      });
      const body = (await res.json().catch(() => ({}))) as { signature?: string; error?: string };
      if (res.ok && body.signature) {
        setMsg({ ok: true, text: "20 mUSDC sent. View transaction", sig: body.signature });
        setFaucetFailed(false);
      } else {
        setMsg({ ok: false, text: (body.error && DRIP_ERRORS[body.error]) ?? `The backup drip answered ${res.status}. Try again in a minute.` });
      }
    } catch {
      setMsg({ ok: false, text: "The backup drip cannot be reached right now. Try again in a minute." });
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
      {publicKey && faucetFailed && (
        <div className="flex items-center gap-4 rounded-[14px] bg-bg px-4 py-3">
          <p className="min-w-0 flex-1 text-sm text-ink-2">Faucet capped? The Clamp team can send 20 mUSDC, once per wallet.</p>
          <button
            onClick={drip}
            disabled={busy}
            className="shrink-0 rounded-full px-4 py-2 text-sm font-semibold ring-1 ring-line transition-colors enabled:hover:bg-ink enabled:hover:text-white enabled:hover:ring-ink disabled:opacity-60"
          >
            {busy ? "Sending..." : "Get 20 mUSDC"}
          </button>
        </div>
      )}
    </section>
  );
}
