import { memo, useState } from "react";
import { Modal } from "@/components/ui";
import type { SessionPoint } from "@/utils/strengthMetrics";
import { dateLabelFormat, formatAxisDate, niceTicks, timeTicks } from "@/utils/chartScale";

interface StatsProgressChartProps {
  points: SessionPoint[];
  label: string;
  height?: number;
  ySuffix?: string;
  latestFormatter?: (value: number) => string;
  emptyText?: string;
}

const LEFT = 18;
const RIGHT = 96;
const TOP = 8;
// Expanded view shows point values when there are few enough points to keep them legible.
const MAX_VALUE_LABELS = 15;

const tickLabel = (value: number, suffix: string) => `${Number(value.toFixed(2))}${suffix}`;

function ChartSvg({
  points,
  label,
  height,
  ySuffix,
  expanded,
}: {
  points: SessionPoint[];
  label: string;
  height: number;
  ySuffix: string;
  expanded: boolean;
}) {
  const viewHeight = expanded ? 80 : 60;
  const bottom = viewHeight - 14;
  const values = points.map((p) => p.value);
  const yTicks = niceTicks(Math.min(...values), Math.max(...values));
  const yMin = yTicks[0]!;
  const yMax = yTicks[yTicks.length - 1]!;
  const times = points.map((p) => Date.parse(p.workoutDate));
  const t0 = times[0]!;
  const t1 = times[times.length - 1]!;
  const xTicks = timeTicks(t0, t1, expanded ? 5 : 4);
  const dateFormat = dateLabelFormat(t1 - t0);

  const plotY = (value: number) => bottom - ((value - yMin) / (yMax - yMin || 1)) * (bottom - TOP);
  const plotX = (time: number) => (t0 === t1 ? (LEFT + RIGHT) / 2 : LEFT + ((time - t0) / (t1 - t0)) * (RIGHT - LEFT));
  const anchor = (i: number, n: number) => (n === 1 ? "middle" : i === 0 ? "start" : i === n - 1 ? "end" : "middle");

  return (
    <svg viewBox={`0 0 100 ${viewHeight}`} role="img" aria-label={label} style={{ width: "100%", height }}>
      {yTicks.map((tick) => (
        <g key={tick}>
          <line
            x1={LEFT} y1={plotY(tick)} x2={RIGHT} y2={plotY(tick)}
            stroke="var(--gg-border)" strokeWidth="0.45" strokeDasharray="1.5 1.5"
          />
          <text x="1" y={plotY(tick) + 1.2} fontSize="3.4" fill="var(--gg-text-muted)" fontFamily="monospace">
            {tickLabel(tick, ySuffix)}
          </text>
        </g>
      ))}
      <line x1={LEFT} y1={TOP} x2={LEFT} y2={bottom} stroke="var(--gg-border-med)" strokeWidth="0.8" />
      <line x1={LEFT} y1={bottom} x2={RIGHT} y2={bottom} stroke="var(--gg-border-med)" strokeWidth="0.8" />
      {xTicks.map((time, i) => (
        <text
          key={time}
          data-testid="chart-date"
          x={plotX(time)} y={bottom + 7}
          fontSize="3.4" fill="var(--gg-text-muted)" textAnchor={anchor(i, xTicks.length)}
        >
          {formatAxisDate(time, dateFormat)}
        </text>
      ))}
      <polyline
        points={points.map((p, i) => `${plotX(times[i]!)},${plotY(p.value)}`).join(" ")}
        fill="none" stroke="var(--gg-a1)" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"
      />
      {points.map((point, i) => (
        <circle key={point.workoutId} cx={plotX(times[i]!)} cy={plotY(point.value)} r="1.4" fill="var(--gg-a2)" />
      ))}
      {expanded && points.length <= MAX_VALUE_LABELS &&
        points.map((point, i) => (
          <text
            key={`${point.workoutId}-value`}
            x={plotX(times[i]!)} y={plotY(point.value) - 2.5}
            fontSize="3" fill="var(--gg-text)" textAnchor={anchor(i, points.length)}
          >
            {Number(point.value.toFixed(1))}
          </text>
        ))}
    </svg>
  );
}

export const StatsProgressChart = memo(function StatsProgressChart({
  points,
  label,
  height = 200,
  ySuffix = "",
  latestFormatter,
  emptyText = "Wykres pojawi się po zrealizowaniu sesji treningowych",
}: StatsProgressChartProps) {
  const [expanded, setExpanded] = useState(false);

  if (points.length === 0) {
    return (
      <div
        className="rounded-2xl flex items-center justify-center p-8 text-center"
        style={{
          height: 120,
          background: "var(--gg-surface)",
          border: "1px solid var(--gg-border)",
        }}
      >
        <p className="text-[13px]" style={{ color: "var(--gg-text-muted)" }}>
          {emptyText}
        </p>
      </div>
    );
  }

  const latestValue = points[points.length - 1]!.value;

  return (
    <div
      className="rounded-2xl p-4 transition-all"
      style={{
        background: "var(--gg-surface)",
        border: "1px solid var(--gg-border)",
        boxShadow: "var(--gg-shadow)",
      }}
    >
      <div className="flex items-center justify-between mb-3">
        <span className="text-[12px] font-bold uppercase tracking-wider" style={{ color: "var(--gg-text-muted)" }}>
          {label}
        </span>
        <span data-testid="chart-latest" className="font-barlow font-extrabold text-[17px] num-tabular" style={{ color: "var(--gg-a2)" }}>
          {latestFormatter ? latestFormatter(latestValue) : `${latestValue.toFixed(1)}${ySuffix}`}
        </span>
      </div>

      <button
        type="button"
        aria-label={`Powiększ wykres: ${label}`}
        onClick={() => setExpanded(true)}
        className="block w-full p-0 bg-transparent border-none cursor-zoom-in"
      >
        <ChartSvg points={points} label={label} height={height} ySuffix={ySuffix} expanded={false} />
      </button>

      <Modal isOpen={expanded} onClose={() => setExpanded(false)} title={label} maxWidth="xl">
        <ChartSvg points={points} label={label} height={420} ySuffix={ySuffix} expanded />
      </Modal>
    </div>
  );
});
