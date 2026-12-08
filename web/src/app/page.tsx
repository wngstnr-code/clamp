import { Demo } from "@/components/landing/demo";
import { Footer } from "@/components/landing/footer";
import { FourProviders } from "@/components/landing/four-providers";
import { Hero } from "@/components/landing/hero";
import { LandingPriceMarkets, readLadderSummary } from "@/components/landing/price-markets";
import { PickYourSide } from "@/components/landing/pick-your-side";
import { MotionObserver, MotionScript } from "@/components/landing/motion";
import { SmoothScroll } from "@/components/landing/smooth-scroll";
import { Story } from "@/components/landing/story";
import { readTraction, Traction } from "@/components/landing/traction";
import { CLASS, readIndex } from "@/lib/live-index";
import { readLatestUpdate } from "@/lib/live-sources";

// Re-read the on-chain index and the latest provider prices at most once a minute.
export const revalidate = 60;

export default async function Landing() {
  const [rtx, h100, h100Update, traction, ladder] = await Promise.all([
    readIndex(CLASS.rtx4090),
    readIndex(CLASS.h100),
    readLatestUpdate(CLASS.h100),
    readTraction(),
    readLadderSummary(),
  ]);
  return (
    <main>
      <MotionScript />
      <MotionObserver />
      <SmoothScroll />
      <Hero rtx={rtx} h100={h100} />
      <LandingPriceMarkets ladder={ladder} />
      <PickYourSide />
      <Story />
      <FourProviders rtx={rtx} h100={h100} update={h100Update} />
      <Traction stats={traction} />
      <Demo />
      <Footer />
    </main>
  );
}
