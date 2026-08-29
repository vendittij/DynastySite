/** Compact, deliberately recessive line chart for a single owner's per-game
 *  points-for history. No axes, no gridlines, no per-point labels — the
 *  numbers live in the neighboring table columns; this is just shape. */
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

  const pad = 4;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const innerW = width - pad * 2;
  const innerH = height - pad * 2;

  const points = values.map((v, i) => {
    const x = pad + (i / (values.length - 1)) * innerW;
    const y = pad + innerH - ((v - min) / range) * innerH;
    return [x, y] as const;
  });

  const linePath = points
    .map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(2)},${y.toFixed(2)}`)
    .join(' ');
  const baseline = height - pad;
  const [firstX] = points[0];
  const [lastX, lastY] = points[points.length - 1];
  const areaPath = `${linePath} L${lastX.toFixed(2)},${baseline} L${firstX.toFixed(2)},${baseline} Z`;

  const ariaLabel = label ?? `Weekly PF, min ${min.toFixed(1)}, max ${max.toFixed(1)}`;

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
