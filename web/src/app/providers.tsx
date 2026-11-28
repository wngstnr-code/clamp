"use client";

import { ConnectionProvider, WalletProvider } from "@solana/wallet-adapter-react";
import "@solana/wallet-adapter-react-ui/styles.css";
import { ClampWalletModalProvider } from "@/components/wallet-modal";
import { RPC_URL } from "@/lib/config";

// No wallet list: Phantom, Solflare, Backpack and others register themselves through Wallet Standard.
export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ConnectionProvider endpoint={RPC_URL}>
      <WalletProvider wallets={[]} autoConnect>
        <ClampWalletModalProvider>{children}</ClampWalletModalProvider>
      </WalletProvider>
    </ConnectionProvider>
  );
}
