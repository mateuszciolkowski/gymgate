import { memo, useRef, useState, type PointerEvent } from "react";
import { Modal } from "@/components/ui";
import type { SessionPoint } from "@/utils/strengthMetrics";
import { dateLabelFormat, formatAxisDate, formatScrubDate, nearestPointIndex, niceTicks, timeTicks, toViewX } from "@/utils/chartScale";
import { formatNumber } from "@/utils/numberFormat";

/** A workout on a setup whose ratio is unknown (ADR 037): drawn unconverted as a hollow dot, off the line. */
export type UnknownTrendPoint = SessionPoint & { label: string };

interface StatsProgressChartProps {
  points: SessionPoint[];
  /** Points on a setup without a known ratio (ADR 037). */
  unknown?: UnknownTrendPoint[];
  label: string;
  height?: number;
  ySuffix?: string;
  /** Text of a value in place of the number and `ySuffix`, e.g. "0:45" (ADR 128). */
  formatter?: (value: number) => string;
  emptyText?: string;
}

const LEFT = 18;
const RIGHT = 96;
const TOP = 8;
// Expanded view shows point values when there are few enough points to keep them legible.
const MAX_VALUE_LABELS = 15;

function ChartSvg({
  points,
  unknown,
  label,
  height,
  tickLabel,
  pointLabel,
  expanded,
  formatValue,
}: {
  points: SessionPoint[];
  unknown: UnknownTrendPoint[];
  label: string;
  height: number;
  tickLabel: (value: number) => string;
  pointLabel: (value: number) => string;
  expanded: boolean;
  formatValue: (value: number) => string;
}) {
  const [scrub, setScrub] = useState<number | null>(null);
  const pressed = useRef(false);
  const moved = useRef(false);
  const viewHeight = expanded ? 80 : 60;
  const bottom = viewHeight - 14;
  // Unknown points only widen the axes; the line and its dots are the converted points.
  const shown: (SessionPoint & { label?: string })[] = [...points, ...unknown];
  const values = shown.map((p) => p.value);
  const yTicks = niceTicks(Math.min(...values), Math.max(...values));
  const yMin = yTicks[0]!;
  const yMax = yTicks[yTicks.length - 1]!;
  const allTimes = shown.map((p) => Date.parse(p.workoutDate));
  const times = allTimes.slice(0, points.length);
  const t0 = Math.min(...allTimes);
  const t1 = Math.max(...allTimes);
  const xTicks = timeTicks(t0, t1, expanded ? 5 : 4);
  const dateFormat = dateLabelFormat(t1 - t0);

  const plotY = (value: number) => bottom - ((value - yMin) / (yMax - yMin || 1)) * (bottom - TOP);
  const plotX = (time: number) => (t0 === t1 ? (LEFT + RIGHT) / 2 : LEFT + ((time - t0) / (t1 - t0)) * (RIGHT - LEFT));
  const anchor = (i: number, n: number) => (n === 1 ? "middle" : i === 0 ? "start" : i === n - 1 ? "end" : "middle");

  const xs = allTimes.map(plotX);
  const scrubTo = (e: PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setScrub(nearestPointIndex(xs, toViewX(e.clientX - rect.left, rect.width, rect.height, viewHeight)));
  };
  const hide = () => {
    pressed.current = false;
    setScrub(null);
  };
  const scrubPoint = scrub === null ? null : shown[scrub]!;
  const scrubX = scrub === null ? 0 : xs[scrub]!;

  return (
    <svg
      viewBox={`0 0 100 ${viewHeight}`}
      role="img"
      aria-label={label}
      // pan-y: a vertical swipe still scrolls the page, a horizontal drag scrubs.
      style={{ width: "100%", height, touchAction: "pan-y" }}
      onPointerDown={(e) => {
        pressed.current = true;
        moved.current = false;
        e.currentTarget.setPointerCapture?.(e.pointerId);
        scrubTo(e);
      }}
      onPointerMove={(e) => {
        if (e.pointerType === "mouse" || pressed.current) {
          if (pressed.current) moved.current = true;
          scrubTo(e);
        }
      }}
      onPointerUp={hide}
      onPointerCancel={hide}
      onPointerLeave={() => {
        if (!pressed.current) hide();
      }}
      // A scrub that ends on the chart must not count as the tap that opens the enlarged view.
      onClick={(e) => {
        if (moved.current) {
          moved.current = false;
          e.stopPropagation();
        }
      }}
    >
      {yTicks.map((tick) => (
        <g key={tick}>
          <line
            x1={LEFT} y1={plotY(tick)} x2={RIGHT} y2={plotY(tick)}
            stroke="var(--gg-border)" strokeWidth="0.45" strokeDasharray="1.5 1.5"
          />
          <text x="1" y={plotY(tick) + 1.2} fontSize="3.4" fill="var(--gg-text-muted)">
            {tickLabel(tick)}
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
      {unknown.map((point) => (
        <circle
          key={`${point.workoutId}-unknown`}
          data-testid="chart-unknown-point"
          cx={plotX(Date.parse(point.workoutDate))} cy={plotY(point.value)} r="1.4"
          fill="var(--gg-surface)" stroke="var(--gg-text-muted)" strokeWidth="0.5"
        />
      ))}
      {expanded && points.length <= MAX_VALUE_LABELS &&
        points.map((point, i) => (
          <text
            key={`${point.workoutId}-value`}
            x={plotX(times[i]!)} y={plotY(point.value) - 2.5}
            fontSize="3" fill="var(--gg-text)" textAnchor={anchor(i, points.length)}
          >
            {pointLabel(point.value)}
          </text>
        ))}
      {scrubPoint && (
        <g data-testid="chart-scrub" pointerEvents="none">
          <line x1={scrubX} y1={TOP} x2={scrubX} y2={bottom} stroke="var(--gg-a1)" strokeWidth="0.5" />
          <circle cx={scrubX} cy={plotY(scrubPoint.value)} r="2" fill="var(--gg-a1)" />
          <text
            data-testid="chart-scrub-readout"
            x={scrubX} y="4.5" fontSize="3.4" fill="var(--gg-text)" fontWeight="700"
            textAnchor={scrubX > 57 ? "end" : "start"}
          >
            {`${formatScrubDate(allTimes[scrub!]!)} · ${formatValue(scrubPoint.value)}`}
          </text>
          {scrubPoint.label && (
            <text
              data-testid="chart-scrub-unknown"
              x={scrubX} y="8.5" fontSize="3" fill="var(--gg-text-muted)"
              textAnchor={scrubX > 57 ? "end" : "start"}
            >
              {`${scrubPoint.label} · przelicznik nieznany`}
            </text>
          )}
        </g>
      )}
    </svg>
  );
}

export const StatsProgressChart = memo(function StatsProgressChart({
  points,
  unknown = [],
  label,
  height = 200,
  ySuffix = "",
  formatter,
  emptyText = "Wykres pojawi się po pierwszych treningach",
}: StatsProgressChartProps) {
  const [expanded, setExpanded] = useState(false);

  if (points.length === 0 && unknown.length === 0) {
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

  const latestValue = points.at(-1)?.value;
  const formatValue = (value: number) => (formatter ? formatter(value) : `${formatNumber(value, 1)}${ySuffix}`);
  const svg = {
    points,
    unknown,
    label,
    formatValue,
    tickLabel: formatter ?? ((value: number) => `${formatNumber(value, 2)}${ySuffix}`),
    pointLabel: formatter ?? ((value: number) => formatNumber(value, 1)),
  };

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
        <span className="text-[12px] font-bold" style={{ color: "var(--gg-text-muted)" }}>
          {label}
        </span>
        {latestValue !== undefined && (
          <span data-testid="chart-latest" className="font-barlow font-extrabold text-[17px] num-tabular" style={{ color: "var(--gg-a2)" }}>
            {formatValue(latestValue)}
          </span>
        )}
      </div>

      <button
        type="button"
        aria-label={`Powiększ wykres: ${label}`}
        onClick={() => setExpanded(true)}
        className="block w-full p-0 bg-transparent border-none cursor-zoom-in"
      >
        <ChartSvg {...svg} height={height} expanded={false} />
      </button>

      <Modal isOpen={expanded} onClose={() => setExpanded(false)} title={label} maxWidth="xl">
        <ChartSvg {...svg} height={420} expanded />
      </Modal>
    </div>
  );
});
