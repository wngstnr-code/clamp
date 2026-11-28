"use client";

import { ConnectionProvider, WalletProvider } from "@solana/wallet-adapter-react";
import "@solana/wallet-adapter-react-ui/styles.css";
import { ClampWalletModalProvider } from "@/components/wallet-modal";
import { RPC_URL } from "@/lib/config";

// No wallet list (one stable array, so the adapters are not rebuilt on each render): Phantom, Solflare, Backpack and others register themselves through Wallet Standard.
const WALLETS: never[] = [];

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ConnectionProvider endpoint={RPC_URL}>
      <WalletProvider wallets={WALLETS} autoConnect>
        <ClampWalletModalProvider>{children}</ClampWalletModalProvider>
      </WalletProvider>
    </ConnectionProvider>
  );
}
