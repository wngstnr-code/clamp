import { clusterApiUrl } from "@solana/web3.js";

/** Public RPC endpoint. Falls back to the public devnet endpoint when `.env` does not set one. */
export const RPC_URL = process.env.NEXT_PUBLIC_SOLANA_RPC_URL || clusterApiUrl("devnet");

/** The demo video (YouTube), linked from the landing page. */
export const DEMO_VIDEO_URL = "https://youtu.be/PhKu4WqLRS8";
