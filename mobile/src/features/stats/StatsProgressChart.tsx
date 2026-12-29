import { memo, useState } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import {
  GestureDetector,
  GestureHandlerRootView,
  usePanGesture,
} from "react-native-gesture-handler";
import Svg, { Circle, G, Line, Polyline, Text as SvgText } from "react-native-svg";
import {
  dateLabelFormat,
  formatAxisDate,
  formatScrubDate,
  nearestPointIndex,
  niceTicks,
  timeTicks,
  toViewX,
} from "@/domain/chartScale";
import type { SessionPoint } from "@/domain/strengthMetrics";
import { fonts, pwaBarlow, tabularNums, toBoxShadow, useTheme, type ThemeColors } from "@/theme";
import { Modal } from "@/ui";
import { formatNumber } from "@/domain/numberFormat";

const LEFT = 18;
const RIGHT = 96;
const TOP = 8;
// Expanded view shows point values when there are few enough points to keep them legible.
const MAX_VALUE_LABELS = 15;
// Press and hold this long before a drag scrubs, so a vertical swipe still scrolls the screen and a tap still opens the chart.
const SCRUB_HOLD_MS = 200;

/** A workout on a setup whose ratio is unknown (ADR 037): drawn unconverted as a hollow dot, off the line. */
export type UnknownTrendPoint = SessionPoint & { label: string };

const anchor = (i: number, n: number) =>
  n === 1 ? "middle" : i === 0 ? "start" : i === n - 1 ? "end" : "middle";

/** Same geometry as the PWA StatsProgressChart: time-proportional X axis, round Y ticks. */
function ChartSvg({
  points,
  unknown,
  label,
  height,
  tickLabel,
  pointLabel,
  expanded,
  formatValue,
  c,
}: {
  points: SessionPoint[];
  unknown: UnknownTrendPoint[];
  label: string;
  height: number;
  tickLabel: (value: number) => string;
  pointLabel: (value: number) => string;
  expanded: boolean;
  formatValue: (value: number) => string;
  c: ThemeColors;
}) {
  const [scrub, setScrub] = useState<number | null>(null);
  const [box, setBox] = useState({ width: 0, height });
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
  const plotY = (v: number) => bottom - ((v - yMin) / (yMax - yMin || 1)) * (bottom - TOP);
  const plotX = (t: number) =>
    t0 === t1 ? (LEFT + RIGHT) / 2 : LEFT + ((t - t0) / (t1 - t0)) * (RIGHT - LEFT);

  const xs = allTimes.map(plotX);
  const scrubTo = (localX: number) =>
    setScrub(nearestPointIndex(xs, toViewX(localX, box.width, box.height, viewHeight)));
  const pan = usePanGesture({
    runOnJS: true,
    activateAfterLongPress: SCRUB_HOLD_MS,
    onActivate: (e) => scrubTo(e.x),
    onUpdate: (e) => scrubTo(e.x),
    onFinalize: () => setScrub(null),
  });
  const scrubPoint = scrub === null ? null : shown[scrub]!;
  const scrubX = scrub === null ? 0 : xs[scrub]!;

  return (
    <GestureHandlerRootView>
      <GestureDetector gesture={pan}>
        <View
          testID={expanded ? "chart-scrub-area-expanded" : "chart-scrub-area"}
          onLayout={(e) => setBox(e.nativeEvent.layout)}
        >
          <Svg
            testID={expanded ? "chart-svg-expanded" : "chart-svg"}
            viewBox={`0 0 100 ${viewHeight}`}
            width="100%"
            height={height}
            accessibilityLabel={label}
          >
            {yTicks.map((v) => (
              <G key={v}>
                <Line
                  x1={LEFT}
                  y1={plotY(v)}
                  x2={RIGHT}
                  y2={plotY(v)}
                  stroke={c.border}
                  strokeWidth={0.45}
                  strokeDasharray="1.5 1.5"
                />
                <SvgText
                  x={1}
                  y={plotY(v) + 1.2}
                  fontSize={3.4}
                  fill={c.textMuted}
                >
                  {tickLabel(v)}
                </SvgText>
              </G>
            ))}
            <Line x1={LEFT} y1={TOP} x2={LEFT} y2={bottom} stroke={c.borderMed} strokeWidth={0.8} />
            <Line
              x1={LEFT}
              y1={bottom}
              x2={RIGHT}
              y2={bottom}
              stroke={c.borderMed}
              strokeWidth={0.8}
            />
            {xTicks.map((t, i) => (
              <SvgText
                key={t}
                testID="chart-date"
                x={plotX(t)}
                y={bottom + 7}
                fontSize={3.4}
                fill={c.textMuted}
                fontFamily={fonts.dmSans[400]}
                textAnchor={anchor(i, xTicks.length)}
              >
                {formatAxisDate(t, dateFormat)}
              </SvgText>
            ))}
            <Polyline
              points={points.map((p, i) => `${plotX(times[i]!)},${plotY(p.value)}`).join(" ")}
              fill="none"
              stroke={c.a1}
              strokeWidth={1.4}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {points.map((p, i) => (
              <Circle
                key={p.workoutId}
                cx={plotX(times[i]!)}
                cy={plotY(p.value)}
                r={1.4}
                fill={c.a2}
              />
            ))}
            {unknown.map((p) => (
              <Circle
                key={`${p.workoutId}-unknown`}
                testID="chart-unknown-point"
                cx={plotX(Date.parse(p.workoutDate))}
                cy={plotY(p.value)}
                r={1.4}
                fill={c.surface}
                stroke={c.textMuted}
                strokeWidth={0.5}
              />
            ))}
            {expanded && points.length <= MAX_VALUE_LABELS
              ? points.map((p, i) => (
                  <SvgText
                    key={`${p.workoutId}-value`}
                    testID="chart-value"
                    x={plotX(times[i]!)}
                    y={plotY(p.value) - 2.5}
                    fontSize={3}
                    fill={c.text}
                    fontFamily={fonts.dmSans[700]}
                    textAnchor={anchor(i, points.length)}
                  >
                    {pointLabel(p.value)}
                  </SvgText>
                ))
              : null}
            {scrubPoint ? (
              <G testID="chart-scrub">
                <Line
                  x1={scrubX}
                  y1={TOP}
                  x2={scrubX}
                  y2={bottom}
                  stroke={c.a1}
                  strokeWidth={0.5}
                />
                <Circle cx={scrubX} cy={plotY(scrubPoint.value)} r={2} fill={c.a1} />
                <SvgText
                  testID="chart-scrub-readout"
                  x={scrubX}
                  y={4.5}
                  fontSize={3.4}
                  fill={c.text}
                  fontFamily={fonts.dmSans[700]}
                  textAnchor={scrubX > 57 ? "end" : "start"}
                >
                  {`${formatScrubDate(allTimes[scrub!]!)} · ${formatValue(scrubPoint.value)}`}
                </SvgText>
                {scrubPoint.label ? (
                  <SvgText
                    testID="chart-scrub-unknown"
                    x={scrubX}
                    y={8.5}
                    fontSize={3}
                    fill={c.textMuted}
                    fontFamily={fonts.dmSans[400]}
                    textAnchor={scrubX > 57 ? "end" : "start"}
                  >
                    {`${scrubPoint.label} · przelicznik nieznany`}
                  </SvgText>
                ) : null}
              </G>
            ) : null}
          </Svg>
        </View>
      </GestureDetector>
    </GestureHandlerRootView>
  );
}

/** Port of StatsProgressChart.tsx; tapping the chart opens it enlarged in a Modal. */
export const StatsProgressChart = memo(function StatsProgressChart({
  points,
  unknown = [],
  label,
  height = 180,
  ySuffix = " kg",
  formatter,
  emptyText = "Wykres pojawi się po pierwszych treningach",
}: {
  points: SessionPoint[];
  /** Points on a setup without a known ratio (ADR 037). */
  unknown?: UnknownTrendPoint[];
  label: string;
  height?: number;
  ySuffix?: string;
  /** Text of a value in place of the number and `ySuffix`, e.g. "0:45" (ADR 128). */
  formatter?: (value: number) => string;
  emptyText?: string;
}) {
  const { theme, display } = useTheme();
  const c = theme.colors;
  const [expanded, setExpanded] = useState(false);
  if (points.length === 0 && unknown.length === 0) {
    return (
      <View
        testID="chart-empty"
        style={[styles.empty, { backgroundColor: c.surface, borderColor: c.border }]}
      >
        <Text style={[styles.emptyText, { color: c.textMuted }]}>{emptyText}</Text>
      </View>
    );
  }
  const latest = points.at(-1)?.value;
  const formatValue = formatter ?? ((value: number) => `${formatNumber(value, 1)}${ySuffix}`);
  const labels = {
    formatValue,
    tickLabel: formatter ?? ((value: number) => `${formatNumber(value, 2)}${ySuffix}`),
    pointLabel: formatter ?? ((value: number) => formatNumber(value, 1)),
  };
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: c.surface, borderColor: c.border, boxShadow: toBoxShadow(theme.shadow) },
      ]}
    >
      <View style={styles.top}>
        <Text style={[styles.label, { color: c.textMuted }]}>{label}</Text>
        {latest !== undefined ? (
          <Text
            testID="chart-latest"
            style={[styles.latest, display(800), { color: c.a2 }, tabularNums]}
          >{formatValue(latest)}</Text>
        ) : null}
      </View>
      <Pressable
        testID="chart-open"
        accessibilityRole="button"
        accessibilityLabel={`Powiększ wykres: ${label}`}
        onPress={() => setExpanded(true)}
      >
        <ChartSvg
          points={points}
          unknown={unknown}
          label={label}
          height={height}
          {...labels}
          expanded={false}
          c={c}
        />
      </Pressable>
      <Modal isOpen={expanded} onClose={() => setExpanded(false)} title={label} maxWidth="xl">
        <ChartSvg
          points={points}
          unknown={unknown}
          label={label}
          height={320}
          {...labels}
          expanded
          c={c}
        />
      </Modal>
    </View>
  );
});

const styles = StyleSheet.create({
  empty: {
    height: 120,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 32,
  },
  emptyText: { fontFamily: fonts.dmSans[400], fontSize: 13, lineHeight: 19.5, textAlign: "center" },
  card: { borderRadius: 16, borderWidth: 1, padding: 16 },
  top: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  label: {
    fontFamily: fonts.dmSans[700],
    fontSize: 12,
    lineHeight: 18,
    flexShrink: 1,
  },
  latest: { fontFamily: pwaBarlow[800], fontSize: 17, lineHeight: 25.5 },
});
