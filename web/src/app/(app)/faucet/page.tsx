import type { Metadata } from "next";
import { FaucetPanel } from "@/components/faucet-panel";
import { Button } from "@/components/button";

export const metadata: Metadata = { title: "Test tokens · Clamp" };

export default function FaucetPage() {
  return (
    <>
      <header className="flex max-w-[860px] flex-col gap-2 px-2 pt-6 pb-6">
        <h1 className="text-[44px] leading-[1.05] font-extrabold tracking-[-1.5px] md:text-[56px]">Test tokens</h1>
        <p className="text-base leading-normal text-ink-2">
          Clamp runs on Solana devnet with test USDC. Claim 1,000 tUSDC once a day to try every page. Test tokens have no value.
        </p>
      </header>
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[minmax(0,1fr)_480px]">
        <FaucetPanel />
        <div className="flex flex-col gap-4">
          <section className="flex flex-col gap-3 rounded-[32px] bg-surface p-6 md:p-7">
            <h2 className="text-xl font-extrabold">Need devnet SOL for fees?</h2>
            <p className="text-[15px] text-ink-2">
              Every transaction pays a tiny fee in SOL. Get free devnet SOL from the Solana faucet, then come back.
            </p>
            <div>
              <Button href="https://faucet.solana.com/" variant="secondary">
                Open the Solana faucet
              </Button>
            </div>
          </section>
          <section className="flex flex-col gap-3 rounded-[32px] bg-surface p-6 md:p-7">
            <h2 className="text-xl font-extrabold">Then try a lock</h2>
            <p className="text-[15px] text-ink-2">
              1,000 tUSDC is enough to lock a week of GPU rent, buy a side in the Market and fund the vault.
            </p>
            <a href="/lock/bill" className="flex h-12 w-fit items-center px-2 text-[15px] font-medium text-brand hover:text-brand-deep">
              Lock my bill
            </a>
          </section>
        </div>
      </div>
    </>
  );
}
