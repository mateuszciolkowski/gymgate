import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useData, useStatsData } from "@/contexts/data";
import { ExercisePhotoButton } from "@/features/exercises/components/ExercisePhotoButton";
import { EquipmentBadge } from "@/features/exercises/components/EquipmentBadge";
import { ExerciseLinks, ExerciseMuscles } from "@/features/exercises/components/ExerciseMusclesInfo";
import { familyVersions, visibleTo } from "@/features/exercises/musclePick";
import { EditIcon, PhotoIcon } from "@/components/icons";
import { similarExercises } from "@/utils/muscles";
import type { Exercise, ExerciseStats } from "@/types";
import { bestE1RM, bodyweightRecord, exerciseInsights, localExerciseStats, sessionSeries, type ExerciseInsights, type StrengthMetric } from "@/utils/strengthMetrics";
import { daysAgo, plural } from "@/utils/plural";
import { CHART_RANGES, filterByRange, type ChartRange } from "@/utils/chartScale";
import { IconButton } from "@/components/ui";
import { StatsProgressChart } from "./StatsProgressChart";
import { formatNumber } from "@/utils/numberFormat";
import { exerciseRepRange, exerciseTargetSets } from "@/utils/progression";
import { loadProgressionSettings, saveExerciseRange, saveExerciseSets } from "@/utils/progressionStore";
import { RepRangeModal } from "@/features/menu/components/RepRangeModal";
import { ThemedIcon } from "@/components/icons/ThemedIcon";
import { exerciseMachines } from "@/utils/machineSetups";
import { useGymMachines } from "@/utils/gymMachines";
import { useGyms } from "@/utils/gyms";
import { convertSeries, homeGymId, isMachineExercise } from "@/utils/machineRatio";
import { exerciseGyms, gymLabel, gymSetupResults, itemGym, workoutsAtGym } from "@/utils/gymResults";
import { sessionTimeline } from "@/utils/sessionTimeline";
import { loadWeightStep } from "@/utils/progressionStore";
import { MachinesTab } from "./MachinesTab";
import { GymDropdown } from "./GymDropdown";
import { ExerciseGymResults } from "./ExerciseGymResults";
import { parseBodyWeights, weightOn } from "@/utils/bodyWeight";
import { localDayString } from "@/utils/workoutDates";

const METRICS: Array<{ key: StrengthMetric; button: string; label: string }> = [
  { key: "weight", button: "Ciężar", label: "Ciężar podnoszony w czasie" },
  { key: "e1rm", button: "1RM", label: "Szac. 1RM w czasie" },
];

/** Sessions of "Ostatnie sesje" per page; "Pokaż więcej" adds another page. */
const SESSIONS_PAGE = 12;
const TABS = ["Osiągnięcia", "Trend", "Historia", "Wersje"] as const;
/** Only for a machine-type exercise done on 2+ machines (#304). */
const MACHINES_TAB = "Maszyny";

/**
 * One hero tile: label, value, "Własne" under an own value. Tiles stretch to one height in the row.
 * `word` = a word value ("Wielostawowe"): slightly smaller and a wider tile, so it stays on one line.
 */
function HeroTile({ tile, label, value, own, word }: { tile: 1 | 2 | 3; label: string; value: string; own?: boolean; word?: boolean }) {
  // Theme tile tokens (ADR 032): tile1 = Serie, tile2 = Powtórzenia, tile3 = Rodzaj.
  return (
    <div
      data-testid={`hero-tile-${tile}`}
      className={`gg-stat gg-hero-tile ${word ? "gg-hero-tile-word" : ""} min-w-0 px-2.5 py-2 text-center flex flex-col items-center justify-center`}
      style={{
        background: `var(--gg-tile${tile}-bg)`,
        border: "1px solid var(--gg-border)",
        borderRadius: "var(--gg-radius-tile)",
        aspectRatio: "var(--gg-tile-aspect)",
        boxShadow: "var(--gg-tile-ring)",
      }}
    >
      <p className="m-0 text-label font-bold" style={{ color: `var(--gg-tile${tile}-label)` }}>{label}</p>
      <p
        className={`gg-stat-value m-0 font-barlow font-bold leading-tight num-tabular whitespace-nowrap ${word ? "text-value" : "text-[20px]"}`}
        style={{ color: `var(--gg-tile${tile}-fg)` }}
      >
        {value}
      </p>
      {own && <p className="gg-chip m-0 text-label font-bold" style={{ color: `var(--gg-tile${tile}-own)` }}>Własne</p>}
    </div>
  );
}

const pct = (v: number | null) => (v === null ? "—" : `${v > 0 ? "+" : ""}${formatNumber(v)}%`);

/** Trend tiles (same labels and texts as the app's StatsExerciseScreen). */
function insightCards(i: ExerciseInsights) {
  return [
    { id: "change4w", label: "1RM · 4 tyg.", value: pct(i.e1rmChange4w) },
    { id: "change12w", label: "1RM · 12 tyg.", value: pct(i.e1rmChange12w) },
    {
      id: "since-record",
      label: "Od rekordu",
      value: i.sessionsSinceRecord === null ? "—" : `${i.sessionsSinceRecord} ${plural(i.sessionsSinceRecord, "sesja", "sesje", "sesji")}`,
    },
    { id: "per-week", label: "Częstość", value: `${formatNumber(i.perWeek4w)}× / tydz.` },
    { id: "last", label: "Ostatni raz", value: i.daysSinceLast === null ? "—" : daysAgo(i.daysSinceLast), wide: true },
  ];
}

interface StatsExerciseDetailScreenProps {
  exerciseId: string;
  onBack: () => void;
  /** Shown to the author, and to an admin (same rule as before on the list). */
  onEdit?: (exercise: Exercise) => void;
  /** Opens another exercise ("Inne wersje") the way the list does. */
  onOpenExercise?: (exerciseId: string) => void;
  /** Opens the Waga screen (bodyweight exercise without a logged body weight, ADR 039). */
  onOpenBodyWeight?: () => void;
}

const getExerciseStat = (stats: ExerciseStats[], exerciseId: string) =>
  stats.find((entry) => entry.exerciseId === exerciseId) ?? null;

export const StatsExerciseDetailScreen = memo(function StatsExerciseDetailScreen({
  exerciseId,
  onBack,
  onEdit,
  onOpenExercise,
  onOpenBodyWeight,
}: StatsExerciseDetailScreenProps) {
  const { stats } = useStatsData();
  const { workouts, exercises } = useData();
  const { user } = useAuth();
  const exercise = exercises.find((e) => e.id === exerciseId) ?? null;
  const creatorId = exercise?.creator?.id ?? exercise?.creatorUserId;
  const canEdit = !!exercise && !!user && (user.isAdmin || (creatorId != null && creatorId === user.id));
  const versions = useMemo(() => familyVersions(exercises, exercise ?? undefined, user?.id), [exercises, exercise, user?.id]);
  const alternatives = useMemo(
    () => (exercise ? similarExercises(exercise, exercises.filter((e) => visibleTo(e, user?.id))) : []),
    [exercises, exercise, user?.id],
  );
  const [tab, setTab] = useState(0);
  const pagesRef = useRef<HTMLDivElement>(null);
  // The pager takes the active page's height, so a short page leaves no empty space under it.
  const sectionRefs = useRef<Array<HTMLElement | null>>([]);
  const [pageHeight, setPageHeight] = useState<number | undefined>(undefined);
  useEffect(() => {
    const el = sectionRefs.current[tab];
    if (!el) return;
    const measure = () => setPageHeight(el.offsetHeight || undefined);
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [tab]);
  const goTo = (i: number) => {
    setTab(i);
    const el = pagesRef.current;
    el?.scrollTo?.({ left: i * el.clientWidth, behavior: "smooth" });
  };
  const [dateSort, setDateSort] = useState<"desc" | "asc">("desc");
  const [metric, setMetric] = useState<StrengthMetric>("weight");
  const [range, setRange] = useState<{ key: ChartRange; now: number }>(() => ({ key: "ALL", now: Date.now() }));
  const [progression, setProgression] = useState(loadProgressionSettings);
  const [editRange, setEditRange] = useState(false);
  const repRange = exercise ? exerciseRepRange(exercise, progression) : null;
  const defaultRange = exercise ? exerciseRepRange(exercise, { ...progression, ranges: {} }) : null;
  const target = exerciseTargetSets(exerciseId, progression);

  // Bodyweight exercise (ADR 039): 1RM counts the body weight logged for the workout's day; sets hold the added load.
  const bodyweight = exercise?.equipment === "BODYWEIGHT";
  const log = useMemo(() => parseBodyWeights(user?.bodyWeights), [user?.bodyWeights]);
  const bodyKgOn = useMemo(
    () => (bodyweight ? (iso: string) => weightOn(log, localDayString(new Date(iso)))?.kg ?? null : undefined),
    [bodyweight, log],
  );

  const exerciseStat = useMemo(() => getExerciseStat(stats, exerciseId), [stats, exerciseId]);

  const gymMachines = useGymMachines();
  const gyms = useGyms();
  const defaultGymId = user?.defaultGymId ?? null;
  const gymNames = useMemo(() => Object.fromEntries(gyms.map((g) => [g.id, g.name])), [gyms]);
  const machineNames = useMemo(() => Object.fromEntries(gymMachines.map((m) => [m.id, m.name])), [gymMachines]);
  const machineGym = useMemo(() => Object.fromEntries(gymMachines.map((m) => [m.id, m.gymId])), [gymMachines]);
  const home = useMemo(() => homeGymId(defaultGymId, workouts), [defaultGymId, workouts]);
  const equipmentById = useMemo(() => new Map(exercises.map((e) => [e.id, e.equipment])), [exercises]);
  const machinesOf = useCallback(
    (list: typeof workouts) =>
      exerciseMachines({
        exerciseId,
        equipmentOf: (id) => equipmentById.get(id),
        workouts: list,
        machines: gymMachines,
        gymNames,
        defaultGymId,
        step: loadWeightStep(),
        now: new Date().toISOString(),
      }),
    [exerciseId, equipmentById, gymMachines, gymNames, defaultGymId],
  );

  // Gym filter (#304): "Wszystkie" (null) or one gym; chart, records and history then use only the sessions there.
  // Shown for every exercise with sessions at 2+ gyms, free weights too (they are simply filtered by gym).
  const exerciseGymKeys = useMemo(() => exerciseGyms(workouts, exerciseId, home, machineGym), [workouts, exerciseId, home, machineGym]);
  const [pickedGym, setPickedGym] = useState<string | null>(null);
  const gym = pickedGym !== null && exerciseGymKeys.includes(pickedGym) ? pickedGym : null;
  const scoped = useMemo(() => workoutsAtGym(workouts, exerciseId, gym, home, machineGym), [workouts, exerciseId, gym, home, machineGym]);
  const gymResults = useMemo(
    () => gymSetupResults(workouts, home, machineGym, (id) => isMachineExercise(equipmentById.get(id))).filter((r) => r.exerciseId === exerciseId),
    [workouts, home, machineGym, equipmentById, exerciseId],
  );

  // The "Maszyny" tab compares every machine, so it reads all sessions; the gym filter narrows the rest (#304).
  const machinesAll = useMemo(() => machinesOf(workouts), [machinesOf, workouts]);
  const machines = useMemo(() => (gym === null ? machinesAll : machinesOf(scoped)), [gym, machinesAll, machinesOf, scoped]);
  const tabs = machinesAll ? [...TABS, MACHINES_TAB] : TABS;
  // Trend chart (#304): every point converted to the usual machine; points on an unknown machine stay unconverted
  // and are drawn apart, named after their machine (ADR 037).
  const trend = useMemo(() => {
    const points = sessionSeries(scoped, exerciseId, metric, bodyKgOn);
    if (!machines) return { points, unknown: [], skipped: 0 };
    const out = convertSeries(points, machines.sessions, machines.ratios);
    const label = (key: string) => machines.cards.find((c) => c.key === key)?.label ?? key;
    return { ...out, unknown: out.unknown.map((p) => ({ ...p, label: label(p.setup) })) };
  }, [scoped, exerciseId, metric, machines, bodyKgOn]);
  const allChartPoints = trend.points;
  // Converted like the chart (#304); "Ostatni raz" counts every session, also one on a machine without a ratio.
  const insights = useMemo(() => {
    const now = new Date();
    const raw = sessionSeries(scoped, exerciseId, "e1rm", bodyKgOn);
    const converted = machines ? convertSeries(raw, machines.sessions, machines.ratios).points : raw;
    // A session without a known body weight has no e1rm point, so "Ostatni raz" counts the weight series.
    const all = bodyKgOn ? sessionSeries(scoped, exerciseId, "weight") : raw;
    return insightCards({ ...exerciseInsights(converted, now), daysSinceLast: exerciseInsights(all, now).daysSinceLast });
  }, [scoped, exerciseId, machines, bodyKgOn]);
  const chartPoints = useMemo(() => filterByRange(allChartPoints, range.key, range.now), [allChartPoints, range]);
  const chartUnknown = useMemo(() => filterByRange(trend.unknown, range.key, range.now), [trend, range]);
  const e1rm = useMemo(() => bestE1RM(scoped, exerciseId, bodyKgOn), [scoped, exerciseId, bodyKgOn]);

  // Last 8 sessions from the workouts kept on the device (works offline; sessionSeries is oldest first).
  const sessions = useMemo(() => sessionSeries(scoped, exerciseId, "weight"), [scoped, exerciseId]);
  // "Ostatnie sesje" as a month timeline (ADR 064), the gym on each session when there were several.
  const [shownSessions, setShownSessions] = useState(SESSIONS_PAGE);
  const timeline = useMemo(() => {
    const byId = new Map(scoped.map((w) => [w.id, w]));
    const gymOf = (id: string) => {
      const w = byId.get(id);
      const item = w?.items.find((i) => i.exerciseId === exerciseId);
      return w && item ? gymLabel(itemGym(item, w.gymId, home, machineGym), gymNames) : null;
    };
    return sessionTimeline(scoped, exerciseId, { order: dateSort, limit: shownSessions, gymOf });
  }, [scoped, exerciseId, dateSort, shownSessions, home, machineGym, gymNames]);
  const hasHistory = sessions.length > 0;

  // From the device's workouts like the chart and history (the server's stats row lags offline and for a new exercise).
  const local = useMemo(() => localExerciseStats(scoped, exerciseId), [scoped, exerciseId]);
  const record = useMemo(() => (bodyweight ? bodyweightRecord(scoped, exerciseId) : null), [bodyweight, scoped, exerciseId]);
  const recordText = !record ? "—" : record.weight > 0 ? `+${formatNumber(record.weight)} kg × ${record.reps}` : `${record.reps} powt.`;
  // The body weight behind the newest session's 1RM, for the "rough" note.
  const lastBody = bodyweight && sessions.length > 0 ? weightOn(log, localDayString(new Date(sessions[sessions.length - 1]!.workoutDate))) : null;
  const statCards = [
    bodyweight
      ? { label: "Rekord", value: recordText, highlight: true }
      : { label: "Maks. ciężar", value: `${formatNumber(local?.maxWeight ?? 0)} kg`, highlight: true },
    { label: "Szac. 1RM", value: bodyweight && log.length === 0 ? "—" : `${formatNumber(e1rm)} kg` },
    { label: "Powt. przy PR", value: String((bodyweight ? record?.reps : local?.maxWeightReps) ?? 0) },
    { label: "Sesje", value: String(local?.totalWorkouts ?? 0) },
    { label: "Ostatnio", value: `${formatNumber(local?.lastWeight ?? 0)} kg × ${local?.lastReps ?? 0}`, wide: true },
  ];

  const noHistory = (
    <p data-testid="exercise-no-history" className="text-[13px] text-center py-6" style={{ color: "var(--gg-text-muted)" }}>
      Brak treningów z tym ćwiczeniem.
    </p>
  );

  return (
    <div className="px-5 pt-6 pb-28 screen-enter max-w-2xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-3 mb-5">
        <IconButton label="Wróć" onClick={onBack} title="Wróć">
          <ThemedIcon id="chevronLeft" size={18}>
            <svg className="gg-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M15 18l-6-6 6-6"/>
            </svg>
          </ThemedIcon>
        </IconButton>
        <div className="flex-1 min-w-0">
          {!exercise && (
            <h2 className="gg-screen-title font-barlow font-bold text-[20px] leading-tight" style={{ color: "var(--gg-text)" }}>
              {exerciseStat?.exercise?.name ?? "Szczegóły ćwiczenia"}
            </h2>
          )}
        </div>
        {canEdit && onEdit && (
          <IconButton label="Edytuj ćwiczenie" onClick={() => onEdit(exercise)} title="Edytuj">
            <ThemedIcon id="edit" size={15}>
              <svg className="gg-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/>
                <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4z"/>
              </svg>
            </ThemedIcon>
          </IconButton>
        )}
      </div>

      {exercise && (
        <div
          className="gg-card gg-look-card gg-band p-3.5 mb-4 flex flex-col gap-3 text-[13px]"
          style={{ color: "var(--gg-text)" }}
        >
          <div className="flex items-start gap-3">
            {exercise.photos?.length ? (
              <ExercisePhotoButton photos={exercise.photos} exerciseName={exercise.name} thumbnail size={64} />
            ) : (
              <div
                aria-hidden="true"
                className="gg-thumb gg-look-fill w-16 h-16 rounded-[10px] shrink-0 flex items-center justify-center"
                style={{ color: "var(--gg-text-muted)" }}
              >
                <PhotoIcon className="w-6 h-6" />
              </div>
            )}
            <div className="flex-1 min-w-0">
              <h2 className="gg-screen-title font-barlow font-bold text-[22px] leading-tight break-words m-0" style={{ color: "var(--gg-text)" }}>
                {exercise.name}
              </h2>
              <EquipmentBadge equipment={exercise.equipment} />
              {exercise.description && <p className="m-0 mt-1" style={{ color: "var(--gg-text-muted)" }}>{exercise.description}</p>}
            </div>
          </div>
          {repRange && (
            <button
              type="button"
              data-testid="exercise-rep-range"
              aria-label={`Serie i powtórzenia: ${target.sets} × ${repRange.repMin}–${repRange.repMax}, zmień`}
              onClick={() => setEditRange(true)}
              className="flex flex-col gap-1.5 p-0 border-none bg-transparent cursor-pointer text-left"
            >
              <span className="flex items-center justify-between text-label font-bold">
                <span className="gg-section-label" style={{ color: "var(--gg-text-sub)" }}>Twoje ustawienia treningowe</span>
                <span className="gg-link inline-flex items-center gap-1" style={{ color: "var(--gg-a2)" }}>
                  <EditIcon className="w-3.5 h-3.5" />
                  Zmień
                </span>
              </span>
              <span className="flex gap-2">
                <HeroTile tile={1} label="Serie" value={String(target.sets)} own={target.custom} />
                <HeroTile tile={2} label="Powtórzenia" value={`${repRange.repMin}–${repRange.repMax}`} own={repRange.custom} />
                <HeroTile tile={3} label="Rodzaj" value={repRange.compound ? "Wielostawowe" : "Izolowane"} word />
              </span>
            </button>
          )}
          <ExerciseMuscles exercise={exercise} />
        </div>
      )}
      {editRange && exercise && repRange && (
        <RepRangeModal
          initial={repRange}
          fallback={defaultRange!}
          initialSets={target.sets}
          fallbackSets={progression.defaultSets}
          onClose={() => setEditRange(false)}
          onSave={(next, sets) => {
            saveExerciseRange(exercise.id, next);
            saveExerciseSets(exercise.id, sets);
            setProgression(loadProgressionSettings());
            setEditRange(false);
          }}
        />
      )}

      {/* Sections: tabs (with the gym filter in the same row, #381) and pages swiped sideways (CSS scroll-snap) */}
      <div className="sticky top-0 z-10 flex items-center gap-2 mb-3" style={{ background: "var(--gg-bg)" }} data-testid="exercise-tabs-row">
        <div role="tablist" aria-label="Sekcje" className="gg-tabs flex flex-1 min-w-0">
          {tabs.map((t, i) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={tab === i}
              onClick={() => goTo(i)}
              className="gg-tab flex-1 min-w-0 min-h-9 px-1 text-label font-bold cursor-pointer transition-all truncate"
            >
              {t}
            </button>
          ))}
        </div>
        {exerciseGymKeys.length > 1 && <GymDropdown gyms={exerciseGymKeys} names={gymNames} selected={gym} onSelect={setPickedGym} />}
      </div>
      <div
        ref={pagesRef}
        data-testid="exercise-pages"
        onScroll={(e) => {
          const el = e.currentTarget;
          if (el.clientWidth > 0) setTab(Math.round(el.scrollLeft / el.clientWidth));
        }}
        className="flex items-start overflow-x-auto overflow-y-hidden scrollbar-hide"
        style={{ scrollSnapType: "x mandatory", height: pageHeight }}
      >
        <section ref={(el) => { sectionRefs.current[0] = el; }} aria-label="Osiągnięcia" className="min-w-full" style={{ scrollSnapAlign: "start" }}>
          {!hasHistory ? noHistory : (
            <div className="grid grid-cols-2 gap-2.5 mb-4">
              {statCards.map((card, i) => (
                <div
                  key={i}
                  className={`gg-card gg-stat gg-look-card p-3.5 transition-all${card.wide ? " col-span-2" : ""}${card.highlight ? " gg-stat-highlight" : ""}`}
                >
                  <p className="text-label font-bold mb-1" style={{ color: "var(--gg-text-muted)" }}>
                    {card.label}
                  </p>
                  <p
                    className="gg-stat-value font-barlow font-black text-[20px] leading-tight num-tabular"
                    style={{ color: card.highlight ? "var(--gg-a2)" : "var(--gg-text)" }}
                  >
                    {card.value}
                  </p>
                </div>
              ))}
            </div>
          )}
          {hasHistory && bodyweight && log.length === 0 && (
            <button
              type="button"
              data-testid="body-weight-hint"
              onClick={onOpenBodyWeight}
              className="gg-link block w-full mb-4 p-0 border-none bg-transparent cursor-pointer text-[13px] font-bold text-center"
              style={{ color: "var(--gg-a2)" }}
            >
              Dodaj wagę ciała, żeby liczyć 1RM
            </button>
          )}
          {hasHistory && lastBody?.stale && (
            <p data-testid="body-weight-stale" className="m-0 mb-4 text-[12px] text-center" style={{ color: "var(--gg-text-muted)" }}>
              1RM liczone z wagi sprzed {lastBody.gapDays} dni
            </p>
          )}
          {gymResults.length > 0 && <ExerciseGymResults results={gymResults} gymNames={gymNames} machineNames={machineNames} />}
        </section>
        <section ref={(el) => { sectionRefs.current[1] = el; }} aria-label="Trend" className="min-w-full" style={{ scrollSnapAlign: "start" }}>
          {!hasHistory ? noHistory : (
          <>
            <div className="grid grid-cols-2 gap-2.5 mb-4">
              {insights.map((card) => (
                <div
                  key={card.id}
                  data-testid={`insight-${card.id}`}
                  className={`gg-card gg-stat gg-look-card p-3.5${card.wide ? " col-span-2" : ""}`}
                >
                  <p className="text-label font-bold mb-1" style={{ color: "var(--gg-text-muted)" }}>
                    {card.label}
                  </p>
                  <p className="gg-stat-value font-barlow font-black text-[20px] leading-tight num-tabular" style={{ color: "var(--gg-text)" }}>
                    {card.value}
                  </p>
                </div>
              ))}
            </div>

            {/* Chart */}
            <div className="mb-4">
              <div className="flex rounded-lg overflow-hidden p-0.5 mb-2" style={{ background: "var(--gg-surface2)" }}>
                {METRICS.map((m) => (
                  <button
                    key={m.key}
                    type="button"
                    aria-pressed={metric === m.key}
                    onClick={() => setMetric(m.key)}
                    className="flex-1 px-2.5 py-1.5 text-label font-bold border-none cursor-pointer rounded-lg transition-all"
                    style={{
                      background: metric === m.key ? "var(--gg-a1)" : "transparent",
                      color: metric === m.key ? "var(--gg-on-accent)" : "var(--gg-text-muted)",
                    }}
                  >
                    {m.button}
                  </button>
                ))}
              </div>
              <div className="flex rounded-lg overflow-hidden p-0.5 mb-2" style={{ background: "var(--gg-surface2)" }}>
                {CHART_RANGES.map((r) => (
                  <button
                    key={r.key}
                    type="button"
                    aria-pressed={range.key === r.key}
                    onClick={() => setRange({ key: r.key, now: Date.now() })}
                    className="flex-1 px-2 py-1 text-label font-bold border-none cursor-pointer rounded-lg transition-all"
                    style={{
                      background: range.key === r.key ? "var(--gg-surface)" : "transparent",
                      color: range.key === r.key ? "var(--gg-a2)" : "var(--gg-text-muted)",
                    }}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
              <StatsProgressChart
                points={chartPoints}
                unknown={chartUnknown}
                label={METRICS.find((m) => m.key === metric)!.label}
                height={180}
                ySuffix=" kg"
                emptyText={allChartPoints.length + trend.unknown.length > 0 ? "Brak sesji w wybranym okresie" : undefined}
              />
              {trend.unknown.length > 0 && (
                <p data-testid="trend-unknown" className="m-0 mt-2 text-[12px] text-center" style={{ color: "var(--gg-text-muted)" }}>
                  Puste kropki: {trend.unknown.length} {plural(trend.unknown.length, "trening", "treningi", "treningów")} na maszynach bez znanego przełożenia, bez przeliczenia — patrz Maszyny.
                </p>
              )}
              {trend.skipped > 0 && (
                <p data-testid="trend-skipped" className="m-0 mt-2 text-[12px] text-center" style={{ color: "var(--gg-text-muted)" }}>
                  {trend.skipped} {plural(trend.skipped, "trening", "treningi", "treningów")} pominięto: ćwiczenie na kilku maszynach w jednym treningu.
                </p>
              )}
            </div>
          </>
          )}
        </section>
        <section ref={(el) => { sectionRefs.current[2] = el; }} aria-label="Historia" className="min-w-full" style={{ scrollSnapAlign: "start" }}>
          {!hasHistory ? noHistory : (
            <div className="gg-card gg-look-panel gg-look-shadow rounded-2xl overflow-hidden">
              <div
                className="flex items-center justify-between px-4 py-3 border-b"
                style={{ borderColor: "var(--gg-border)" }}
              >
                <p className="gg-section-label text-[12px] font-bold" style={{ color: "var(--gg-text-muted)" }}>
                  Ostatnie sesje
                </p>
                <div className="flex rounded-lg overflow-hidden p-0.5" style={{ background: "var(--gg-surface2)" }}>
                  {(["desc", "asc"] as const).map((dir) => (
                    <button
                      key={dir}
                      type="button"
                      aria-pressed={dateSort === dir}
                      onClick={() => setDateSort(dir)}
                      className="px-2.5 py-1 text-label font-bold border-none cursor-pointer rounded-lg transition-all"
                      style={{
                        background: dateSort === dir ? "var(--gg-a1)" : "transparent",
                        color: dateSort === dir ? "var(--gg-on-accent)" : "var(--gg-text-muted)",
                      }}
                    >
                      {dir === "desc" ? "Najnowsze" : "Najstarsze"}
                    </button>
                  ))}
                </div>
              </div>

              {timeline.months.map((month) => (
                <div key={month.key} data-testid="session-month">
                  <div className="flex items-center gap-2 px-4 pt-3 pb-1">
                    <span className="text-[12px] font-bold" style={{ color: "var(--gg-text-sub)" }}>
                      {month.label}
                    </span>
                    <span className="flex-1 h-px" style={{ background: "var(--gg-border)" }} />
                  </div>
                  <ol className="list-none m-0 px-4 pb-1">
                    {month.sessions.map((session, i) => (
                      <li key={session.workoutId} data-testid="session-row" className="relative flex gap-3 num-tabular">
                        <div className="relative flex flex-col items-center w-3 shrink-0" aria-hidden="true">
                          <span className="w-px flex-1" style={{ background: i === 0 ? "transparent" : "var(--gg-border-med)" }} />
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ background: session.change === "up" ? "var(--gg-a1)" : session.change === "down" ? "var(--gg-error)" : "var(--gg-border-med)" }}
                          />
                          <span className="w-px flex-1" style={{ background: i === month.sessions.length - 1 ? "transparent" : "var(--gg-border-med)" }} />
                        </div>
                        <div className="flex-1 min-w-0 py-2">
                          <div className="flex items-center gap-2">
                            <span className="text-[12px] font-semibold" style={{ color: "var(--gg-text-muted)" }}>
                              {session.day}
                            </span>
                            {session.change && session.change !== "same" && (
                              <span
                                className="text-[12px] font-bold"
                                aria-label={session.change === "up" ? "cięższa niż poprzednio" : "lżejsza niż poprzednio"}
                                style={{ color: session.change === "up" ? "var(--gg-a1)" : "var(--gg-error)" }}
                              >
                                {session.change === "up" ? "▲" : "▼"}
                              </span>
                            )}
                            {session.gym && (
                              <span data-testid="session-gym" className="gg-chip text-[12px] font-semibold px-2 py-0.5 rounded-full truncate" style={{ background: "var(--gg-surface2)", color: "var(--gg-text-sub)" }}>
                                {session.gym}
                              </span>
                            )}
                          </div>
                          <div className="text-[14px] font-bold" style={{ color: "var(--gg-text)" }}>
                            {session.sets}
                          </div>
                        </div>
                      </li>
                    ))}
                  </ol>
                </div>
              ))}
              {timeline.total > shownSessions && (
                <button
                  type="button"
                  onClick={() => setShownSessions((n) => n + SESSIONS_PAGE)}
                  className="w-full py-3 text-[13px] font-semibold bg-transparent border-none border-t cursor-pointer"
                  style={{ color: "var(--gg-a1)", borderTop: "1px solid var(--gg-border)" }}
                >
                  Pokaż więcej ({timeline.total - shownSessions})
                </button>
              )}
            </div>
          )}
        </section>
        <section ref={(el) => { sectionRefs.current[3] = el; }} aria-label="Wersje" className="min-w-full" style={{ scrollSnapAlign: "start" }}>
          <ExerciseLinks title="Inne wersje" subtitle="Ten sam ruch na innym sprzęcie" exercises={versions} onOpen={onOpenExercise} />
          <ExerciseLinks title="Alternatywy" subtitle="Inne ćwiczenia na te same mięśnie" exercises={alternatives} onOpen={onOpenExercise} />
          {versions.length + alternatives.length === 0 && (
            <p className="text-[13px] text-center py-6" style={{ color: "var(--gg-text-muted)" }}>Brak innych wersji i alternatyw.</p>
          )}
        </section>
        {machinesAll && (
          <section ref={(el) => { sectionRefs.current[4] = el; }} aria-label="Maszyny" className="min-w-full" style={{ scrollSnapAlign: "start" }}>
            <MachinesTab machines={machinesAll} />
          </section>
        )}
      </div>
    </div>
  );
});
