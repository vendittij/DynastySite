/** Compact, deliberately recessive line chart for a single owner's per-game
 *  points-for history. No axes, no gridlines, no per-point labels — the
 *  numbers live in the neighboring table columns; this is just shape.
 *  Raw weekly scores are too noisy at this size, so the line is a centered
 *  rolling average drawn as a Catmull-Rom curve. */
const SMOOTH_WINDOW = 5;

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
  width = 110,
  height = 26,
  label,
}: {
  values: number[];
  width?: number;
  height?: number;
  label?: string;
}) {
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

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={ariaLabel}>
      <title>{ariaLabel}</title>
      <path d={areaPath} fill="rgba(233, 189, 94, 0.10)" />
      <path
        d={linePath}
        stroke="#e9bd5e"
        strokeWidth={2}
        fill="none"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <circle cx={lastX} cy={lastY} r={2.5} fill="#e9bd5e" stroke="#16241c" strokeWidth={2} />
    </svg>
  );
}
