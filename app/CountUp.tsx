'use client';

/** A number that counts up from zero the first time it scrolls into view.
 *  The server renders the final value (so SSR, no-JS and reduced-motion are
 *  plain); the animation just rewrites the text node while it runs. */
import { useEffect, useRef } from 'react';
import { animate, useInView, useReducedMotion } from 'motion/react';

const fmt = (n: number, decimals: number) =>
  n.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });

export default function CountUp({ value, decimals = 0, delay = 0 }: { value: number; decimals?: number; delay?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    const el = ref.current;
    if (!inView || reduceMotion || !el) return;
    const controls = animate(0, value, {
      duration: 0.9,
      delay,
      ease: 'easeOut',
      onUpdate: (v) => {
        el.textContent = fmt(v, decimals);
      },
      onComplete: () => {
        el.textContent = fmt(value, decimals);
      },
    });
    return () => controls.stop();
  }, [inView, reduceMotion, value, decimals, delay]);

  return <span ref={ref}>{fmt(value, decimals)}</span>;
}
