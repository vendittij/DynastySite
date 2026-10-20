'use client';

/** Compact, deliberately recessive line chart for a single owner's per-game
 *  points-for history. No axes, no gridlines, no per-point labels — the
 *  numbers live in the neighboring table columns; this is just shape.
 *  Raw weekly scores are too noisy at this size, so the line is a centered
 *  rolling average drawn as a Catmull-Rom curve.
 *  Hover, drag or tap scrubs a readout of the nearest game (raw score, when,
 *  and the smoothed value under the cursor); arrow keys do the same. */
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { nearestIndex } from '@/lib/reorder';

const SMOOTH_WINDOW = 5;
const DOT_SPRING = { type: 'spring', stiffness: 500, damping: 40 } as const;

function rollingMean(values: number[], window: number): number[] {
  const half = Math.floor(window / 2);
  return values.map((_, i) => {
    const lo = Math.max(0, i - half);
    const hi = Math.min(values.length - 1, i + half);
    let sum = 0;
    for (let j = lo; j <= hi; j++) sum += values[j];
    return sum / (hi - lo + 1);
  });
}

/** Catmull-Rom spline through every point, emitted as cubic beziers. */
function curvePath(pts: readonly (readonly [number, number])[]): string {
  let d = `M${pts[0][0].toFixed(2)},${pts[0][1].toFixed(2)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    const c1x = p1[0] + (p2[0] - p0[0]) / 6;
    const c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6;
    const c2y = p2[1] - (p3[1] - p1[1]) / 6;
    d += ` C${c1x.toFixed(2)},${c1y.toFixed(2)} ${c2x.toFixed(2)},${c2y.toFixed(2)} ${p2[0].toFixed(2)},${p2[1].toFixed(2)}`;
  }
  return d;
}

export default function Sparkline({
  values,
  games,
  width = 110,
  height = 26,
  label,
  delay = 0,
}: {
  values: number[];
  /** Per-game "2025 · Wk 7" labels, parallel to values. */
  games?: string[];
  width?: number;
  height?: number;
  label?: string;
  /** Seconds to hold before drawing in, so a column of them cascades. */
  delay?: number;
}) {
  const [active, setActive] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const reduceMotion = useReducedMotion();

  // A tap leaves the readout up (touch has no hover to end it); the next tap
  // anywhere else dismisses it.
  useEffect(() => {
    if (active === null) return;
    const dismiss = (e: PointerEvent) => {
      if (!svgRef.current?.contains(e.target as Node)) setActive(null);
    };
    document.addEventListener('pointerdown', dismiss);
    return () => document.removeEventListener('pointerdown', dismiss);
  }, [active]);

  if (values.length < 2) {
    return <span className="text-sage-400">—</span>;
  }

  const smoothed = rollingMean(values, SMOOTH_WINDOW);

  const pad = 4;
  // Domain from the smoothed series so the curve fills the height; the label
  // still reports raw min/max (the true data), supplied by the caller.
  const min = Math.min(...smoothed);
  const max = Math.max(...smoothed);
  const range = max - min || 1;
  const innerW = width - pad * 2;
  const innerH = height - pad * 2;

  const points = smoothed.map((v, i) => {
    const x = pad + (i / (smoothed.length - 1)) * innerW;
    const y = pad + innerH - ((v - min) / range) * innerH;
    return [x, y] as const;
  });

  const linePath = curvePath(points);
  const baseline = height - pad;
  const [firstX] = points[0];
  const [lastX, lastY] = points[points.length - 1];
  const areaPath = `${linePath} L${lastX.toFixed(2)},${baseline} L${firstX.toFixed(2)},${baseline} Z`;

  const rawMin = Math.min(...values);
  const rawMax = Math.max(...values);
  const ariaLabel = label ?? `Weekly PF trend, min ${rawMin.toFixed(1)}, max ${rawMax.toFixed(1)}`;

  const scrub = (e: ReactPointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * width;
    setActive(nearestIndex(x, values.length, pad, innerW));
  };

  const onKeyDown = (e: KeyboardEvent<SVGSVGElement>) => {
    const last = values.length - 1;
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (step) {
      e.preventDefault();
      setActive((a) => Math.min(last, Math.max(0, (a ?? last) + step)));
    } else if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      setActive(e.key === 'Home' ? 0 : last);
    } else if (e.key === 'Escape') {
      setActive(null);
    }
  };

  const at = active ?? values.length - 1;
  const [dotX, dotY] = points[at];
  // Keep the readout inside the chart's footprint at either end.
  const anchor = dotX / width < 0.3 ? 'left-0' : dotX / width > 0.7 ? 'right-0' : 'left-1/2 -translate-x-1/2';

  return (
    <span className="relative inline-block align-middle leading-none">
      <svg
        ref={svgRef}
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={ariaLabel}
        tabIndex={0}
        className="spark cursor-crosshair touch-pan-y"
        onPointerDown={scrub}
        onPointerMove={(e) => {
          // Mouse scrubs on hover; touch/pen only while pressed.
          if (e.pointerType === 'mouse' || e.buttons) scrub(e);
        }}
        onPointerLeave={(e) => {
          if (e.pointerType === 'mouse') setActive(null);
        }}
        onFocus={() => setActive((a) => a ?? values.length - 1)}
        onBlur={() => setActive(null)}
        onKeyDown={onKeyDown}
      >
        <title>{ariaLabel}</title>
        <motion.path
          d={areaPath}
          fill="rgba(233, 189, 94, 0.10)"
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          transition={reduceMotion ? { duration: 0 } : { duration: 0.5, delay: delay + 0.3 }}
        />
        {/* Draws in left to right the first time it scrolls into view. The
            opacity ramp hides the round cap's dot at pathLength 0. */}
        <motion.path
          d={linePath}
          stroke="#e9bd5e"
          strokeWidth={2}
          fill="none"
          strokeLinejoin="round"
          strokeLinecap="round"
          initial={{ pathLength: 0, opacity: 0 }}
          whileInView={{ pathLength: 1, opacity: 1 }}
          viewport={{ once: true }}
          transition={reduceMotion ? { duration: 0 } : { pathLength: { duration: 0.7, ease: 'easeOut', delay }, opacity: { duration: 0.1, delay } }}
        />
        {active !== null && (
          <line x1={dotX} x2={dotX} y1={pad / 2} y2={baseline} stroke="#93a690" strokeWidth={1} strokeDasharray="2 2" />
        )}
        <motion.circle
          initial={false}
          animate={{ cx: dotX, cy: dotY }}
          transition={reduceMotion ? { duration: 0 } : DOT_SPRING}
          r={active !== null ? 3 : 2.5}
          fill="#e9bd5e"
          stroke="#16241c"
          strokeWidth={2}
        />
      </svg>
      {active !== null && (
        <span
          role="status"
          className={`pointer-events-none absolute bottom-full z-10 mb-1 whitespace-nowrap rounded border border-turf-600 bg-turf-950 px-1.5 py-1 text-[0.7rem] leading-tight ${anchor}`}
        >
          <span className="font-bold tabular-nums text-gold-400">{values[active].toFixed(1)}</span>
          {games?.[active] && <span className="text-cream-300"> · {games[active]}</span>}
          <span className="block tabular-nums text-sage-400">5-game avg {smoothed[active].toFixed(1)}</span>
        </span>
      )}
    </span>
  );
}
