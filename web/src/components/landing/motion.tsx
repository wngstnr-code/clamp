"use client";

import { useEffect, useRef, useState } from "react";

/*
 * Landing motion. Elements mark what they do with `data-motion` ("up", "words", "bars"); the CSS in globals.css
 * holds the hidden start and the transition. The hidden start applies only once `motion-on` is on <html>, which
 * MotionScript sets before the page paints, so without JavaScript or with reduced motion everything just shows.
 */

const ON = "matchMedia('(prefers-reduced-motion: no-preference)').matches&&document.documentElement.classList.add('motion-on')";

/** Put first in the page, before any `data-motion` element. */
export function MotionScript() {
  return <script dangerouslySetInnerHTML={{ __html: ON }} />;
}

/** Adds `is-in` to each `data-motion` element the first time it is 15% in view. */
export function MotionObserver() {
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          e.target.classList.add("is-in");
          io.unobserve(e.target);
        }
      },
      { threshold: 0.15 },
    );
    document.querySelectorAll("[data-motion]").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
  return null;
}

/** A heading split into words that rise out of a mask. Screen readers get the plain text. */
export function Words({ text }: { text: string }) {
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {text.split(" ").map((w, i) => (
          <span key={i}>
            {i > 0 && " "}
            <span className="-mb-[0.12em] inline-block overflow-hidden pb-[0.12em] align-top">
              <span className="motion-word inline-block" style={{ "--w": i } as React.CSSProperties}>
                {w}
              </span>
            </span>
          </span>
        ))}
      </span>
    </>
  );
}

const fmt = (n: number) => Math.round(n).toLocaleString("en-US");

/** A real count that rolls up from 0 when it comes into view. Renders the final value on the server. */
export function Count({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [shown, setShown] = useState(value);
  useEffect(() => {
    const el = ref.current;
    if (!el || !document.documentElement.classList.contains("motion-on")) return;
    setShown(0);
    let raf = 0;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        const t0 = performance.now();
        const step = (t: number) => {
          const p = Math.min(1, (t - t0) / 800);
          setShown(value * (1 - (1 - p) ** 3));
          if (p < 1) raf = requestAnimationFrame(step);
        };
        raf = requestAnimationFrame(step);
      },
      { threshold: 0.5 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [value]);
  return (
    <span ref={ref} className="tabular-nums">
      {fmt(shown)}
    </span>
  );
}
