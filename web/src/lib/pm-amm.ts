import { PublicKey } from "@solana/web3.js";

// The pm-AMM test token on devnet (6 decimals). The same pm-AMM program holds real USDC on mainnet,
// so the app only ever uses this devnet mint. Moves into packages/sdk with the pm-amm module (W2, #8).
export const MUSDC_MINT = new PublicKey("3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ");

/** The pm-AMM team's devnet faucet: 1,000 mUSDC per wallet per hour. Answers cross-origin. */
export const MUSDC_FAUCET_URL = "https://pm-amm-devnet.vercel.app/api/faucet";

/** Their error texts may contain a long dash, which our UI text never uses. */
export const plainError = (s: string) => s.replace(/\s*[\u2013\u2014]\s*/g, ", ");
