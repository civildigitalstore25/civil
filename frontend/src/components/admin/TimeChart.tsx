import React, { useEffect, useId, useRef, useState } from 'react';
import { niceTicks, type TimeBucket } from '../../utils/dashboardStats';

export interface TimeSeries {
  name: string;
  color: string;
  values: number[];
}

interface TimeChartProps {
  kind: 'area' | 'columns';
  buckets: TimeBucket[];
  /** An area chart draws the first series; columns stack all of them, first at the bottom. */
  series: TimeSeries[];
  height: number;
  formatValue: (value: number) => string;
  formatTick?: (value: number) => string;
  ariaLabel: string;
}

const TOP = 12;
const AXIS_HEIGHT = 26;
const RIGHT = 12;
const GAP = 2;

/** Smooth line that never overshoots the data (monotone cubic, so a quiet day never dips below zero). */
const smoothPath = (points: Array<[number, number]>): string => {
  if (points.length === 0) return '';
  if (points.length === 1) return `M${points[0][0]},${points[0][1]}`;
  const slopes = points.slice(1).map(([x, y], i) => (y - points[i][1]) / (x - points[i][0]));
  const tangents = points.map((_, i) => {
    if (i === 0) return slopes[0];
    if (i === points.length - 1) return slopes[slopes.length - 1];
    const [a, b] = [slopes[i - 1], slopes[i]];
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  });
  let path = `M${points[0][0]},${points[0][1]}`;
  for (let i = 1; i < points.length; i += 1) {
    const [x0, y0] = points[i - 1];
    const [x1, y1] = points[i];
    const third = (x1 - x0) / 3;
    path += `C${x0 + third},${y0 + tangents[i - 1] * third} ${x1 - third},${y1 - tangents[i] * third} ${x1},${y1}`;
  }
  return path;
};

/** Column with a rounded top and a square base. */
const columnPath = (x: number, y: number, width: number, height: number, rounded: boolean): string => {
  const r = rounded ? Math.min(4, width / 2, height) : 0;
  return `M${x},${y + height}V${y + r}Q${x},${y} ${x + r},${y}H${x + width - r}Q${x + width},${y} ${x + width},${y + r}V${y + height}Z`;
};

/** Area or column graph over time. Hover, touch or use the arrow keys to read each value. */
export const TimeChart: React.FC<TimeChartProps> = ({
  kind,
  buckets,
  series,
  height,
  formatValue,
  formatTick = formatValue,
  ariaLabel,
}) => {
  const gradientId = useId();
  const boxRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [hovered, setHovered] = useState<number | null>(null);

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  const known = Math.max(1, buckets.filter((bucket) => !bucket.isFuture).length);
  const active = hovered === null ? null : Math.min(hovered, known - 1);
  const totals = buckets.map((_, i) => series.reduce((sum, s) => sum + (s.values[i] ?? 0), 0));
  const ticks = niceTicks(Math.max(0, ...(kind === 'area' ? series[0].values : totals)));
  const top = ticks[ticks.length - 1];
  const left = Math.max(...ticks.map((tick) => formatTick(tick).length)) * 6.6 + 12;
  const plotWidth = Math.max(0, width - left - RIGHT);
  const plotHeight = height - TOP - AXIS_HEIGHT;
  const band = plotWidth / Math.max(1, buckets.length);
  const baseline = TOP + plotHeight;
  const xOf = (i: number) => left + band * (i + 0.5);
  const yOf = (value: number) => baseline - (value / top) * plotHeight;

  // As many date labels as fit, counted back from the latest one with data.
  const labelWidth = Math.max(...buckets.map((bucket) => bucket.label.length)) * 6.4 + 14;
  const labelStep = Math.max(1, Math.ceil(labelWidth / Math.max(band, 0.01)));
  const showsLabel = (i: number) =>
    (known - 1 - i) % labelStep === 0 &&
    xOf(i) - labelWidth / 2 + 7 >= 0 &&
    xOf(i) + labelWidth / 2 - 7 <= width;

  const pick = (event: React.PointerEvent<SVGSVGElement>) => {
    const x = event.clientX - event.currentTarget.getBoundingClientRect().left - left;
    setHovered(Math.max(0, Math.min(known - 1, Math.floor(x / band))));
  };
  const onKeyDown = (event: React.KeyboardEvent) => {
    const from = active ?? known - 1;
    const next = { ArrowLeft: from - 1, ArrowRight: from + 1, Home: 0, End: known - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    setHovered(Math.max(0, Math.min(known - 1, next)));
  };

  const points = series[0].values.slice(0, known).map((value, i): [number, number] => [xOf(i), yOf(value)]);
  // A period that is still running would look like a crash in sales, so its stretch is dashed.
  const unfinished = points.length > 1 && Boolean(buckets[known - 1]?.isCurrent);
  const settled = unfinished ? points.slice(0, -1) : points;
  const line = kind === 'area' ? smoothPath(settled) : '';
  const marked = active ?? known - 1;
  const columnWidth = Math.max(2, Math.min(24, band * 0.62));
  // Another period draws itself in again; fresh numbers for the same period do not.
  const period = `${buckets[0]?.start.getTime()}-${buckets[1]?.start.getTime()}`;

  return (
    <div ref={boxRef} className="relative w-full" style={{ height }}>
      {width > 0 && (
        <svg
          width={width}
          height={height}
          role="img"
          aria-label={ariaLabel}
          tabIndex={0}
          className="block touch-pan-y rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-[#F5A000]/50"
          onPointerMove={pick}
          onPointerDown={pick}
          onPointerLeave={() => setHovered(null)}
          onFocus={(event) => event.currentTarget.matches(':focus-visible') && setHovered(known - 1)}
          onBlur={() => setHovered(null)}
          onKeyDown={onKeyDown}
        >
          {ticks.map((tick) => (
            <g key={tick}>
              <line x1={left} x2={width - RIGHT} y1={yOf(tick)} y2={yOf(tick)} stroke={tick === 0 ? '#cbd5e1' : '#eef2f6'} />
              <text x={left - 8} y={yOf(tick) + 4} textAnchor="end" className="fill-slate-500 text-[11px] tabular-nums">
                {formatTick(tick)}
              </text>
            </g>
          ))}
          {buckets.map(
            (bucket, i) =>
              showsLabel(i) && (
                <text key={bucket.start.getTime()} x={xOf(i)} y={height - 7} textAnchor="middle" className="fill-slate-500 text-[11px]">
                  {bucket.label}
                </text>
              ),
          )}

          {kind === 'area' ? (
            <React.Fragment key={period}>
              <defs>
                <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor={series[0].color} stopOpacity={0.22} />
                  <stop offset="100%" stopColor={series[0].color} stopOpacity={0} />
                </linearGradient>
              </defs>
              {settled.length > 1 && (
                <path className="chart-fade" d={`${line}L${settled[settled.length - 1][0]},${baseline}L${settled[0][0]},${baseline}Z`} fill={`url(#${gradientId})`} />
              )}
              {active !== null && <line x1={xOf(active)} x2={xOf(active)} y1={TOP} y2={baseline} stroke="#94a3b8" />}
              <path className="chart-line" pathLength={1} d={line} fill="none" stroke={series[0].color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
              {unfinished && (
                <path
                  className="chart-fade"
                  d={`M${points[known - 2].join()}L${points[known - 1].join()}`}
                  stroke={series[0].color}
                  strokeWidth={2}
                  strokeDasharray="2 5"
                  strokeLinecap="round"
                />
              )}
              <circle className="chart-fade" cx={points[marked][0]} cy={points[marked][1]} r={5} fill={series[0].color} stroke="#fff" strokeWidth={2} />
            </React.Fragment>
          ) : (
            buckets.map((bucket, i) => {
              let y = baseline;
              const drawn = series.filter((s) => s.values[i] > 0);
              return (
                <g
                  key={`${period}-${bucket.start.getTime()}`}
                  className="chart-column"
                  style={{ animationDelay: `${Math.round((i / known) * 400)}ms` }}
                  opacity={active === null || active === i ? 1 : 0.45}
                >
                  {drawn.map((s, layer) => {
                    const full = (s.values[i] / top) * plotHeight;
                    const barHeight = Math.max(1, full - (layer > 0 ? GAP : 0));
                    y -= full;
                    return (
                      <path
                        key={s.name}
                        d={columnPath(xOf(i) - columnWidth / 2, y, columnWidth, barHeight, layer === drawn.length - 1)}
                        fill={s.color}
                      />
                    );
                  })}
                </g>
              );
            })
          )}
        </svg>
      )}

      {active !== null && width > 0 && (
        <div
          role="status"
          className="pointer-events-none absolute top-1 z-10 w-max max-w-[220px] rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs shadow-lg"
          style={xOf(active) > width / 2 ? { right: width - xOf(active) + 12 } : { left: xOf(active) + 12 }}
        >
          <p className="font-semibold text-slate-500">
            {buckets[active].title}
            {buckets[active].isCurrent && ' (so far)'}
          </p>
          {series.map((s) => (
            <p key={s.name} className="mt-1 flex items-center gap-2 text-slate-600">
              <span className="h-0.5 w-3 shrink-0 rounded-full" style={{ backgroundColor: s.color }} />
              <span className="font-extrabold text-slate-900">{formatValue(s.values[active])}</span>
              {s.name}
            </p>
          ))}
        </div>
      )}
    </div>
  );
};

export default TimeChart;
