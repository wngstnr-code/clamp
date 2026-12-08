"use client";

import { MUSDC_MINT, TUSDC_MINT } from "@clamp/sdk";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { getAssociatedTokenAddressSync } from "@solana/spl-token";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Icon } from "./icon";
import { WalletButton } from "./wallet-button";

const LINKS = [
  ["Index", "/prices"],
  ["Market", "/market"],
  ["Lock", "/lock/bill"],
  ["Vault", "/vault"],
  ["Positions", "/positions"],
] as const;

/**
 * Balance of the connected wallet in the token the page trades: mUSDC on the price markets page (pm-AMM), tUSDC elsewhere.
 * Hidden until a wallet is connected and the balance is read.
 */
function Balance({ musdc }: { musdc: boolean }) {
  const { connection } = useConnection();
  const { publicKey } = useWallet();
  const [amount, setAmount] = useState<number | null>(null);

  useEffect(() => {
    setAmount(null);
    if (!publicKey) return;
    let live = true;
    const ata = getAssociatedTokenAddressSync(musdc ? MUSDC_MINT : TUSDC_MINT, publicKey);
    // A missing token account means the wallet holds none of the token yet.
    const read = () =>
      connection
        .getTokenAccountBalance(ata, "confirmed")
        .then(
          (b) => b.value.uiAmount ?? 0,
          () => 0,
        )
        .then((v) => live && setAmount(v));
    read();
    // Re-read after any change to the account (lock, trade, vault, faucet), also when the faucet creates it.
    const sub = connection.onAccountChange(ata, read, { commitment: "confirmed" });
    return () => {
      live = false;
      connection.removeAccountChangeListener(sub);
    };
  }, [connection, publicKey, musdc]);

  if (amount === null) return null;
  return (
    <span className="hidden h-10 items-center rounded-full bg-surface-2 px-4 font-mono text-sm xl:flex">
      {amount.toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}{" "}
      {musdc ? "mUSDC" : "tUSDC"}
    </span>
  );
}

/** Navigation of the app pages: sections in the middle, network and wallet on the right. */
export function AppNav() {
  const path = usePathname();
  const links = LINKS.map(([label, href]) => {
    // Lock covers both /lock/bill and /lock/revenue.
    const base = href.startsWith("/lock") ? "/lock" : href;
    // Market also covers the price markets page at /markets.
    const active = path === base || path.startsWith(`${base}/`) || (base === "/market" && path === "/markets");
    return (
      <Link
        key={label}
        href={href}
        aria-current={active ? "page" : undefined}
        className={`shrink-0 rounded-full px-3 py-2 xl:px-4 ${active ? "bg-surface-2 text-ink" : "hover:text-ink"}`}
      >
        {label}
      </Link>
    );
  });
  return (
    <>
      <nav className="app-nav relative mx-auto flex h-[64px] w-full max-w-[1344px] items-center justify-between gap-4 rounded-full bg-surface py-3 pr-3 pl-6 shadow-[0_8px_24px_rgba(17,19,24,0.06)]">
        <Link
          href="/"
          className="flex shrink-0 items-center gap-2 text-lg font-extrabold"
        >
          <img src="/logo.svg" alt="" className="size-[26px]" />
          Clamp
        </Link>
        <div className="hidden min-w-0 flex-1 justify-center gap-1 text-[15px] font-medium text-ink-2 lg:flex">
          {links}
        </div>
        <div className="flex items-center gap-2">
          <span
            title="Solana devnet, test tokens only"
            className="flex h-10 items-center gap-1.5 rounded-full bg-brand-soft px-3 text-sm font-semibold text-brand-deep sm:px-3.5"
          >
            <Icon name="flask-conical" className="size-4" />
            <span className="hidden sm:inline">Devnet</span>
          </span>
          <Balance musdc={path === "/markets"} />
          <WalletButton />
        </div>
      </nav>
      {/* Phones and tablets: the same links under the bar, wrapped so none is hidden. */}
      <div className="mx-auto mt-3 flex max-w-[1344px] flex-wrap justify-center gap-1 text-[15px] font-medium text-ink-2 lg:hidden">
        {links}
      </div>
    </>
  );
}
