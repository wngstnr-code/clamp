"use client";

import { WalletReadyState, type WalletName } from "@solana/wallet-adapter-base";
import { useWallet } from "@solana/wallet-adapter-react";
import { WalletModalContext } from "@solana/wallet-adapter-react-ui";
import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "./icon";

// Wallets we point people to when the browser has none of them (1 · Foundations, Wallet modal).
const SUGGESTED = [
  ["Phantom", "https://phantom.com/download"],
  ["Solflare", "https://solflare.com/download"],
  ["Backpack", "https://backpack.app/downloads"],
] as const;

const detected = (s: WalletReadyState) => s === WalletReadyState.Installed || s === WalletReadyState.Loadable;

/** The wallet's own logo; a letter only when the wallet gives none (not installed). */
function Logo({ name, icon }: { name: string; icon?: string }) {
  return (
    <span className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-[10px] bg-surface text-[15px] font-extrabold">
      {icon ? <img src={icon} alt="" className="size-7" /> : name[0]}
    </span>
  );
}

function WalletModal({ onClose }: { onClose: () => void }) {
  const { wallets, select, wallet, connecting, connected } = useWallet();
  const [picked, setPicked] = useState<string | null>(null);
  const [refused, setRefused] = useState(false);
  const wasConnecting = useRef(false);
  const close = useRef<HTMLButtonElement>(null);

  const found = wallets.filter((w) => detected(w.readyState));
  // Install links only when the browser has no wallet at all: installed wallets bring their own logo, these do not.
  const install = found.length === 0 ? SUGGESTED : [];
  const waiting = picked !== null && !connected;

  useEffect(() => {
    close.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // autoConnect connects the selected wallet: close once it is connected, step back if the user refuses.
  useEffect(() => {
    if (!picked) return;
    if (connected && wallet?.adapter.name === picked) return onClose();
    if (connecting) wasConnecting.current = true;
    else if (wasConnecting.current) {
      wasConnecting.current = false;
      setPicked(null);
      setRefused(true);
    }
  }, [picked, connected, connecting, wallet, onClose]);

  const pick = (name: WalletName) => {
    setRefused(false);
    setPicked(name);
    select(name);
  };

  const title = found.length === 0 ? "No wallet found" : "Connect a wallet";
  const body =
    found.length === 0
      ? "This browser has no Solana wallet yet. Install one, then come back and connect."
      : waiting
        ? `Approve the connection in the ${picked} window. Clamp only reads your address.`
        : "Pick the wallet you use on Solana. Connecting signs nothing and moves no funds.";

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-ink/40 p-4" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="wallet-modal-title"
        className="flex max-h-[calc(100vh-2rem)] w-full max-w-[440px] flex-col gap-5 overflow-y-auto rounded-[36px] bg-surface p-8 shadow-[0_24px_48px_rgba(17,19,24,0.1)] ring-1 ring-line"
      >
        <div className="flex items-center justify-between gap-4">
          <h2 id="wallet-modal-title" className="text-2xl font-extrabold">
            {title}
          </h2>
          <button
            ref={close}
            onClick={onClose}
            aria-label="Close"
            className="grid size-11 shrink-0 place-items-center rounded-full bg-surface text-ink-2 ring-1 ring-line hover:text-ink"
          >
            <Icon name="x" className="size-[18px]" />
          </button>
        </div>
        <p className="text-[15px] leading-[1.45] text-ink-2">{body}</p>
        <span className="flex w-fit items-center gap-2 rounded-full bg-brand-soft px-3.5 py-2 text-sm font-semibold text-brand-deep">
          <Icon name="flask-conical" className="size-3.5" />
          Devnet, test tokens only
        </span>
        <ul className="flex flex-col gap-2.5">
          {found.map((w) => {
            const on = picked === w.adapter.name;
            return (
              <li key={w.adapter.name}>
                <button
                  onClick={() => pick(w.adapter.name)}
                  disabled={waiting && !on}
                  className={`flex w-full items-center gap-3.5 rounded-[20px] px-4 py-3.5 text-left disabled:opacity-50 ${on ? "bg-surface ring-2 ring-ink" : "bg-surface-2 hover:ring-1 hover:ring-line"}`}
                >
                  <Logo name={w.adapter.name} icon={w.adapter.icon} />
                  <span className="min-w-0 flex-1 truncate text-[17px] font-bold">{w.adapter.name}</span>
                  {on && waiting ? (
                    <span className="flex items-center gap-1.5 text-sm font-medium">
                      Waiting
                      <Icon name="loader-circle" className="size-4 animate-spin motion-reduce:animate-none" />
                    </span>
                  ) : (
                    <span className="text-sm font-medium text-up">Detected</span>
                  )}
                </button>
              </li>
            );
          })}
          {install.map(([name, url]) => (
            <li key={name}>
              <a
                href={url}
                target="_blank"
                rel="noreferrer"
                className={`flex items-center gap-3.5 rounded-[20px] bg-surface-2 px-4 py-3.5 hover:ring-1 hover:ring-line ${waiting ? "pointer-events-none opacity-50" : ""}`}
              >
                <Logo name={name} />
                <span className="min-w-0 flex-1 text-[17px] font-bold">{name}</span>
                <span className="flex items-center gap-1.5 text-sm font-medium text-ink-2">
                  Install
                  <Icon name="external-link" className="size-4" />
                </span>
              </a>
            </li>
          ))}
        </ul>
        {refused && <p className="rounded-[14px] bg-[#fbe7e3] px-4 py-3 text-sm text-down">The wallet did not connect. Pick it again to retry.</p>}
        {found.length > 0 && (
          <p className="text-[13px] text-muted">
            Only wallets found in this browser are listed. Phantom, Solflare and Backpack all work with Clamp.
          </p>
        )}
      </div>
    </div>
  );
}

/**
 * Replaces the adapter's dark modal with Clamp's own (1 · Foundations, Wallet modal). It fills the same
 * context, so `useWalletModal()` and the wallet button open it without any change.
 */
export function ClampWalletModalProvider({ children }: { children: React.ReactNode }) {
  const [visible, setVisible] = useState(false);
  const onClose = useCallback(() => setVisible(false), []);
  return (
    <WalletModalContext.Provider value={{ visible, setVisible }}>
      {children}
      {visible && <WalletModal onClose={onClose} />}
    </WalletModalContext.Provider>
  );
}
