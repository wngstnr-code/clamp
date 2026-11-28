import type { Metadata } from "next";
import { PositionsView } from "@/components/positions-view";

export const metadata: Metadata = { title: "Positions · Clamp" };

// The header lives in the view: it shows what the connected wallet is worth (9 · Positions).
export default function PositionsPage() {
  return <PositionsView />;
}
