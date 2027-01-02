/**
 * Shared parity fixtures (repo `shared/parity/`): the PWA runs the same cases in
 * `frontend/src/utils/parity.test.ts`, so both clients must keep identical behaviour.
 */
import { readFileSync } from "fs";
import { resolveTheme } from "@/theme/ThemeProvider";
import { join } from "path";
import { barOf, isBarbell, drawnPlates, platesLabel } from "./plates";
import { ARTICLES, nextArticle, parseShownArticle, startArticle } from "./articles";
import { CHART_RANGES, dateLabelFormat, filterByRange, formatScrubDate, nearestPointIndex, niceTicks, timeTicks, toViewX } from "./chartScale";
import { filterExercises, doneExercises, lastWorkoutLabel, lastWorkoutPicks, RECENT_LIMIT, splitRecent } from "./exerciseFilter";
import { planCompletion } from "./completionPlan";
import { daySeconds, exerciseSeconds, userPace } from "./planTime";
import { aliasMatch, exerciseAliases } from "./exerciseAliases";
import { exactMatch, fuzzyMatch } from "./fuzzyMatch";
import { emptyWeightError, validateSet } from "./validation";
import { fmtDuration, fmtTimer } from "./formatters";
import { formatNumber } from "./numberFormat";
import { isFormDirty } from "./formDirty";
import { newPasswordError } from "./newPassword";
import { phoneError } from "./phone";
import { canAddAllFromPlan, nextFromPlan, planChecklist, planSlotOf, remainingFromPlan, remainingPlanExerciseIds } from "./planNext";
import { MAX_PLAN_EXERCISES, appendExercise, planDraftError } from "./planDraft";
import { diffVersions } from "./planHistory";
import { setCountLabel, versionRangeLabel, versionSummaries, workoutCountLabel, workoutPlanVersionOf } from "./planVersion";
import { planSideChanges, samePlan, savedAtLabel } from "./planChanged";
import { photoUrlsToCache, resolvePhotoUrl } from "./photoCache";
import { sortPhotosByStage } from "./photoOrder";
import { polishServerMessage } from "./serverMessages";
import { INITIAL_SHAKE_STATE, stepShake } from "./shake";
import { computePreviousSets } from "./previousSets";
import { editorValues, setChoices } from "./readySet";
import { coachFirst, coachSetTip, parseTip, waitingTips } from "./coachTip";
import { newMachineTip, progressTip } from "./progressTip";
import { typedGyms } from "./typedGyms";
import { exerciseHistory, exerciseRepRange, exerciseTargetSets, parseProgressionSettings, progressionAdvice, progressionSettingDescription, suggestedSet, usedStep } from "./progression";
import { swipeIntent, swipeRelease } from "./swipeDelete";
import { bestE1RM, bodyweightRecord, estimate1RM, exerciseInsights, sessionSeries } from "./strengthMetrics";
import { loadOpacity, muscleLoad, parseBodyGender, planMuscleLoad, recentMuscleLoad } from "./muscleLoad";
import { computeWorkoutSummary, planResult, planResultText, recordSetIndex, recordsLine, recordText, summaryCheer, summaryRecords, workoutRecords } from "./workoutSummary";
import { bannerAfter, currentItem, doneCount, finishQuestion, nextOpenItem, progressParts, screenOf } from "./nextExercise";
import { choicesInUnit, fromKg, looksLikePounds, parsePoundKeys, parseStatsUnit, pickedUnit, pointsInUnit, settableWeight, toKg, stepWeight, unitKey, unitsFromHistory, unitStep, weightText, withPickedUnit } from "./weightUnit";
import { mainSets, repSets, setPlaces, shownTimes, timedResult, timedStats, timeGoal, withOwnMeasure } from "./timedSets";
import { workoutLine } from "./workoutLine";
import { doubts, withoutMistakes } from "./doubtfulSet";
import { openPlans, otherPlans, planToolsShown, programLastDone, shelfOrder } from "./planShelf";
import { ownCopyOf, starterDays } from "./starterPlans";
import { aboutPlan, matchPlans, offeredPlans, togglePart, type FocusPart, type PlanAnswers } from "./planMatch";
import { fittedCopy, fittedDays, tailorNote, tailorPlan } from "./planTailor";
import { familyDays, planFamilies, shownVariant, ownPlanName } from "./planFamilies";
import { bigWeight, compareLifted, liftedFact, liftedKg, liftedLast30, liftedTotals } from "./liftedKg";
import { builtInCopy } from "./starterPlans";
import { bubbleTop, isLastStep, parseTourSeen, pressedByNext, tourCount, tourStep, TOUR_TEXT, type TourStepId } from "./tour";
import { primaryMuscles, resolvePrimary } from "./primaryMuscles";
import { bodyParts, exerciseMuscles, exercisePrimaryMuscles, fromLegacy, similarExercises, toLegacy } from "./muscles";
import { formatDistance, nearestGyms } from "./gymNear";
import { gymAddress, gymNamesById, sameChain, searchGyms, type GymLike } from "./gymSearch";
import { weeklyMuscleSets } from "./weeklyCharts";
import { changeGoal, parseGoalHistory, parseWeeklyGoal, streakHint, weeklyHistory, weeklyStreak } from "./weeklyStreak";
import { parseWeightStep, pressPadKey, stepSetValue, WEIGHT_STEPS } from "./setStep";
import { canLinkWithNext, exercisesToAdd, isPlanSuperset, linkWithNext, linkWithPartner, moveSupersetBlock, normalizeSupersets, planSupersetGroup, startsRestAfterSet, supersetCandidates, supersetDisplayOrder, supersetLabels, supersetPartner, unlinkSuperset } from "./superset";
import { adjustRestEnd, DEFAULT_REST_SECONDS, formatRest, MAX_REST_SECONDS, parseRestEnabled, parseRestSeconds, parseStoredTimer, parseTimerInput, REST_DURATIONS, REST_GRACE_MS, restPhase, restRemaining, shouldOfferRest, TIMER_PRESET_MINUTES } from "./restTimer";
import { countedSeconds, countView, firstGoal, goalFieldError, MIN_GOAL_SECONDS, parseStoredSetCount, pressTimeKey, secondsToDigits, stepTime, timeFieldError, timeFieldSeconds, timeFieldText } from "./setCount";
import { syncStatus } from "./syncStatus";
import { csvFileName, workoutsCsv } from "./workoutsCsv";
import { copyName, copyNameError, defaultPlanTab, planSections, planTabs } from "./planList";
import { activeGroup, dayOrderChanges, dayRowName, dayTitle, editSteps, groupPlanDays, lastDoneDate, planKey, programRename, programVersion, programVersionHistory, versionBumps, recommendedDayId, startDays, ownProgramNames, programChoice, programCopyError, programCopyName, newProgramError, type DayFields } from "./planDays";
import { localDayString, mainWorkouts, movedWorkoutDate, nextWorkoutName, parseDay, startOn, startPlans, trainedToday, workoutDateIso } from "./workoutDates";
import { customThemeColors, hexToHsv, hsvToHex, parseCustomTheme } from "./customTheme";
import { computeWorkoutElapsed, computeWorkoutLastActivity } from "./workoutTimer";
import { LOOSE_NOISE, MAX_MARGIN, PRIOR_NOISE, REPS_APART, SAMPLE_NOISE, strengthElsewhere, bestMatchingSetup, convertSeries, homeGymId, isMachineExercise, JUMP_HEAVIER, JUMP_LIGHTER, lastSetupFor, machineHint, machineRatios, OUTLIER_SHARE, OWN_HISTORY_DAYS, RATIO_WINDOW_DAYS, ratioSessions, REFERENCE_RECENT_DAYS, ROUGH_RANGE, setupKey, SURE_SAMPLES, SURE_SPREAD, weightJump, withMachinePriors, type RatioResult } from "./machineRatio";
import { exerciseGyms, gymSetupResults, resultGyms, workoutsAtGym } from "./gymResults";
import { applyBodyWeight, MAX_KG, MIN_KG, parseBodyWeightInput, parseBodyWeights, parseWeightTracking, STALE_DAYS, weightOn } from "./bodyWeight";
import { asksSame, exerciseMachines, machineContext, newMachineLine, setupPlace, statsForDefaults } from "./machineSetups";
import { brandedName, brandIdeas, brandMatches, brandName, defaultReady, exercisesToPick, machineOfWorkout, myMachines, readyMachines, stationOf } from "./myMachines";
import { dayCards, lastMonth, linePath, weekTile, type ProgressLine } from "./dayCard";
import { dipNote, planAdvices, quickStartPlans, todayTarget } from "./homeHints";
import { SETUP_QUESTIONS, setupDue } from "./firstSetup";
import { shareCard, shareFileName } from "./shareCard";
import { exerciseResult } from "./exerciseResult";
import { themeInMode } from "./themeMode";
import { filterChips, filterHistory, historyMonths, historyOptions, resultsLabel, searchOptions } from "./historyFilter";
import { foldSets, sessionTimeline } from "./sessionTimeline";
import { noticeText } from "./coachNotice";
import { planChanges } from "./planChanges";
import { DEFAULT_PROGRESSION } from "./progression";
import { hintChange, hintSettingsOf, missingHints } from "./hintSettings";
import { goalChange, settingsLines, withChange } from "./personSettings";
import { adoptTraining } from "./trainingSettings";

 
const fixture = (name: string): any => JSON.parse(readFileSync(join(__dirname, "../../../shared/parity", `${name}.json`), "utf8"));

describe("shared parity fixtures", () => {
  it("coachChanges: noticeText (ADR 074)", () => {
    for (const c of fixture("coachChanges").noticeText) expect([c.name, noticeText(c.notice)]).toEqual([c.name, c.expected]);
  });

  it("coachChanges: planChanges (ADR 074)", () => {
    for (const c of fixture("coachChanges").changes) expect([c.name, planChanges(c.before, c.after)]).toEqual([c.name, c.expected]);
  });

  it("shake", () => {
    const f = fixture("shake");
    for (const c of f.cases) {
      let state = INITIAL_SHAKE_STATE;
      const shakes: number[] = [];
      for (const [t, x, y, z] of c.samples) {
        const r = stepShake(state, t, x, y, z, f.options);
        state = r.state;
        if (r.shake) shakes.push(t);
      }
      expect([c.name, shakes]).toEqual([c.name, c.expected]);
    }
  });

  it("fuzzyMatch", () => {
    for (const c of fixture("fuzzyMatch").cases) expect([c.text, c.query, fuzzyMatch(c.text, c.query)]).toEqual([c.text, c.query, c.expected]);
  });

  it("exerciseSearch: other names of every built-in exercise", () => {
    const f = fixture("exerciseSearch");
    const names = Object.keys(f.tags);
    for (const [name, query] of Object.entries<string>(f.tags)) {
      expect([name, exerciseAliases(name).length > 0, filterExercises([{ id: name, name, muscleGroups: [] }], { userId: "u", query }).length === 1]).toEqual([name, true, true]);
    }
    for (const [name, queries] of Object.entries<string[]>(f.moreTags)) {
      expect([name, queries.filter((q) => !aliasMatch(name, q) && !exactMatch(name, q))]).toEqual([name, []]);
    }
    for (const [query, expected] of Object.entries<string[]>(f.tagSearch)) expect([query, names.filter((n) => aliasMatch(n, query)).sort()]).toEqual([query, [...expected].sort()]);
  });

  it("exerciseSearch", () => {
    for (const c of fixture("exerciseSearch").cases) {
      const ex = { id: "1", name: c.name, muscleGroups: c.muscleGroups, muscles: c.muscles };
      expect([c.name, c.query, filterExercises([ex], { userId: "u", query: c.query }).length === 1]).toEqual([c.name, c.query, c.expected]);
    }
    for (const c of fixture("exerciseSearch").ranking) {
      const all = c.exercises.map((ex: object, i: number) => ({ ...ex, id: String(i) }));
      const listed = filterExercises(all, { userId: "u", query: c.query, muscles: c.muscles, uses: new Map(all.map((ex: { id: string; name: string }) => [ex.id, c.uses?.[ex.name] ?? 0])) });
      expect([c.name, listed.map((ex: { name: string }) => ex.name)]).toEqual([c.name, c.expected]);
    }
  });

  it("recentExercises", () => {
    const f = fixture("recentExercises");
    expect(RECENT_LIMIT).toBe(f.limit);
    for (const c of f.cases) {
      const { recent, rest } = splitRecent(c.ids.map((id: string) => ({ id })), new Map(Object.entries<string>(c.stats)));
      expect([c.name, recent.map((e) => (e as { id: string }).id), rest.map((e) => (e as { id: string }).id)]).toEqual([c.name, c.recent, c.rest]);
    }
    for (const c of f.done)
      expect([c.name, doneExercises(c.ids.map((id: string) => ({ id })), new Map(Object.entries<string>(c.stats))).map((e) => (e as { id: string }).id)]).toEqual([c.name, c.expected]);
  });

  it("lastWorkoutPicks", () => {
    for (const c of fixture("recentExercises").lastWorkout)
      expect([c.name, lastWorkoutPicks(c.workouts, new Set<string>(c.bodyweight), new Set<string>(c.exclude))]).toEqual([c.name, c.expected]);
  });

  it("lastWorkoutLabel", () => {
    for (const c of fixture("recentExercises").lastWorkoutLabel) expect([c.name, lastWorkoutLabel(c.workouts, c.timeZone)]).toEqual([c.name, c.expected]);
  });

  it("setValidation", () => {
    for (const c of fixture("setValidation").emptyWeight) expect(emptyWeightError(c.weight, c.bodyweight)).toBe(c.expected);
    for (const c of fixture("setValidation").cases) {
      let ok = true;
      try {
        validateSet(c.weight, c.reps === null ? NaN : c.reps);
      } catch {
        ok = false;
      }
      expect([c.weight, c.reps, ok]).toEqual([c.weight, c.reps, c.valid]);
    }
  });

  it("planChecklist", () => {
    const f = fixture("planChecklist");
    for (const c of f.cases) expect(planChecklist(f.plan, c.added, c.skipped).map((r) => `${r.exerciseId}:${r.state}`)).toEqual(c.expected);
  });

  it("planNext", () => {
    const f = fixture("planNext");
    for (const c of f.cases) {
      expect([c.added, c.skipped, nextFromPlan(f.plan, c.added, c.skipped)?.exerciseId ?? null, remainingFromPlan(f.plan, c.added, c.skipped)]).toEqual([c.added, c.skipped, c.expectedNext, c.expectedRemaining]);
      expect(remainingPlanExerciseIds(f.plan, c.added, c.skipped)).toEqual(c.expectedRemainingIds);
    }
    expect([nextFromPlan(null, [], []), remainingFromPlan(undefined, [], []), remainingPlanExerciseIds(undefined, [], [])]).toEqual([f.noPlan.expectedNext, f.noPlan.expectedRemaining, f.noPlan.expectedRemainingIds]);
  });

  it("planNext slots", () => {
    const f = fixture("planNext");
    for (const c of f.slots) expect([c.exerciseId, planSlotOf(f.plan, c.exerciseId)]).toEqual([c.exerciseId, c.expected]);
    expect(planSlotOf(undefined, "a")).toBeNull();
  });

  it("planNext addAll", () => {
    const f = fixture("planNext");
    for (const c of f.addAll) expect([c.name, canAddAllFromPlan(c.itemCount, c.remaining, c.completed)]).toEqual([c.name, c.expected]);
  });

  it("planDraft", () => {
    const f = fixture("planDraft");
    for (const c of f.appendExercise) expect([c.name, appendExercise(c.draft, c.exercise).items.map((i: { exerciseId: string }) => i.exerciseId)]).toEqual([c.name, c.expectedIds]);
    for (const c of f.planDraftError) expect([c.name, planDraftError(c.draft, (id) => f.creators[id])]).toEqual([c.name, c.expected]);
    expect(MAX_PLAN_EXERCISES).toBe(50);
  });

  it("planChanged", () => {
    for (const c of fixture("planChanged").cases) expect([c.name, samePlan(c.a, c.b)]).toEqual([c.name, c.expected]);
    for (const c of fixture("planChanged").changes) expect([c.name, planSideChanges(c.from, c.to)]).toEqual([c.name, c.expected]);
    for (const c of fixture("planChanged").savedAt) expect(savedAtLabel(c.iso, new Date(c.now), "Europe/Warsaw")).toBe(c.expected);
  });

  it("planHistory", () => {
    for (const c of fixture("planHistory").cases) expect([c.name, diffVersions(c.prev, c.next)]).toEqual([c.name, c.expected]);
  });

  it("planWorkoutVersion", () => {
    for (const c of fixture("planWorkoutVersion").cases) expect([c.name, workoutPlanVersionOf(c.workout, c.versions)]).toEqual([c.name, c.expected]);
  });

  it("planVersionSummary", () => {
    const f = fixture("planVersionSummary");
    for (const c of f.summaries) expect([c.name, versionSummaries(c.versions)]).toEqual([c.name, c.expected]);
    for (const c of f.plurals) expect([c.n, workoutCountLabel(c.n), setCountLabel(c.n)]).toEqual([c.n, c.workouts, c.sets]);
    for (const c of f.ranges) expect([c.name, versionRangeLabel(c.from, c.to, (iso: string) => iso.slice(0, 10))]).toEqual([c.name, c.expected]);
  });

  it("workoutTimer", () => {
    const f = fixture("workoutTimer");
    for (const c of f.cases) {
      const r = computeWorkoutElapsed(c.workout, Date.parse(c.now), f.staleMs);
      expect([c.name, r.elapsed, r.isStale, computeWorkoutLastActivity(c.workout)]).toEqual([
        c.name, c.expected.elapsed, c.expected.isStale, Date.parse(c.expected.lastActivity),
      ]);
    }
  });

  it("muscleLoad", () => {
    const f = fixture("muscleLoad");
    for (const c of f.cases) expect([c.name, muscleLoad(c.items)]).toEqual([c.name, c.expected]);
    for (const [sets, expected] of f.opacity) expect([sets, loadOpacity(sets)]).toEqual([sets, expected]);
    for (const [sets, full, expected] of f.opacityFull) expect([sets, full, loadOpacity(sets, full)]).toEqual([sets, full, expected]);
    expect(planMuscleLoad(f.plan.items, f.plan.exercises).parts).toEqual(f.plan.expected);
    for (const [days, chest] of f.recent.chest) expect([days, recentMuscleLoad(f.recent.workouts, new Date(f.recent.now), days).parts]).toEqual([days, { chest }]);
    for (const [raw, expected] of f.bodyGender) expect([raw, parseBodyGender(raw)]).toEqual([raw, expected]);
  });

  it("liftedKg (ADR 119)", () => {
    const f = fixture("liftedKg");
    for (const c of f.items) expect([c.name, liftedKg(c.items)]).toEqual([c.name, c.expected]);
    for (const c of f.compare) {
      const got = compareLifted(c.kg, c.unit);
      expect([c.name, got.thing, got.text, got.note]).toEqual([c.name, ...c.expected]);
    }
    for (const c of f.big) expect(bigWeight(c.kg, c.unit)).toBe(c.expected);
    for (const c of f.fact) {
      const got = liftedFact(c.workouts.map(([workoutDate, kg, status = "COMPLETED"]: [string, number, string?]) => ({ status, workoutDate, items: [{ sets: [{ weight: kg, repetitions: 1 }] }] })), new Date(c.now));
      expect([c.name, got && [got.thing, got.kg, got.period, got.text]]).toEqual([c.name, c.expected]);
    }
    expect(liftedTotals(f.totals.workouts, new Date(f.totals.now))).toEqual(f.totals.expected);
    expect(liftedLast30(f.last30.workouts, new Date(f.last30.now))).toBe(f.last30.expected);
  });

  it("names and finds the user's copy of a ready plan (#593)", () => {
    const f = fixture("planFamilies");
    for (const [name, days, expected] of f.ownName) expect(ownPlanName(name, days)).toBe(expected);
    const row = ([programId, programName, dayName, audience]: string[]) => ({ id: `${programId}${dayName}`, name: `${programName} - ${dayName}`, creatorUserId: "u", programId: programId!, programName: programName!, dayName: dayName!, audience: audience! });
    for (const c of f.builtInCopy) {
      const days = ["A", "B"].map((d) => row(["t", c.audience === "MALE" ? "FBW Mężczyzna 2 dni" : "FBW Kobieta 2 dni", d, c.audience]));
      const got = builtInCopy((c.own as string[][]).map(row), days[0]!, days);
      expect([c.name, got.programId, got.programName, got.have.map((p) => p.dayName)]).toEqual([c.name, ...c.expected]);
    }
  });

  it("workoutSummary", () => {
    for (const c of fixture("workoutSummary").cases) expect([c.name, computeWorkoutSummary(c.items, c.durationSeconds)]).toEqual([c.name, c.expected]);
  });

  it("summaryCheer", () => {
    for (const c of fixture("summaryCheer").cases) expect([c.name, summaryCheer(c.totals, c.plan)]).toEqual([c.name, c.expected]);
    for (const c of fixture("summaryCheer").plan) {
      const result = planResult(c.plan, c.items);
      expect([c.name, result, result && planResultText(result)]).toEqual([c.name, c.expected, c.text]);
    }
  });

  it("gymSearch", () => {
    const f = fixture("gymSearch");
    for (const c of f.search) expect([c.name, searchGyms(f.gyms as GymLike[], c.query, c.firstIds).map((g) => g.id)]).toEqual([c.name, c.expected]);
    for (const c of f.address) expect([c.name, gymAddress(c.gym)]).toEqual([c.name, c.expected]);
    expect(gymNamesById(f.names.gyms)).toEqual(f.names.expected);
    for (const [x, y, same] of f.sameChain) expect([x, y, sameChain(x ?? undefined, y ?? undefined)]).toEqual([x, y, same]);
    for (const name of fixture("gymSearch").chains) expect([name, sameChain(`${name} Arkadia`, `${name} Mokotów`)]).toEqual([name, true]);
    const many = Array.from({ length: 40 }, (_, i) => ({ id: String(i), name: `Gym ${i}` }));
    expect(searchGyms(many, "gym", [])).toHaveLength(30);
  });

  it("gymNear", () => {
    const f = fixture("gymNear");
    expect(nearestGyms(f.gyms as GymLike[], f.position).map((r) => ({ id: r.gym.id, distance: r.distance }))).toEqual(f.nearest);
    for (const c of f.format) expect([c.metres, formatDistance(c.metres)]).toEqual([c.metres, c.expected]);
  });

  it("primaryMuscles", () => {
    const f = fixture("primaryMuscles");
    for (const c of f.primaryMuscles) expect([c.name, primaryMuscles(c.exercise)]).toEqual([c.name, c.expected]);
    for (const c of f.resolvePrimary) expect([c.name, resolvePrimary(c.groups, c.requested, c.current)]).toEqual([c.name, c.expected]);
  });

  it("muscles", () => {
    const f = fixture("muscles");
    for (const c of f.toLegacy) expect([c.name, toLegacy(c.muscles)]).toEqual([c.name, c.expected]);
    for (const c of f.fromLegacy) expect([c.name, fromLegacy(c.groups)]).toEqual([c.name, c.expected]);
    for (const c of f.bodyParts) expect([c.name, bodyParts(c.muscles)]).toEqual([c.name, c.expected]);
    for (const c of f.exerciseMuscles)
      expect([c.name, exerciseMuscles(c.exercise), exercisePrimaryMuscles(c.exercise)]).toEqual([c.name, c.muscles, c.primary]);
    for (const c of f.similarExercises) {
      const ex = f.similarAll.find((e: { id: string }) => e.id === c.exercise);
      expect([c.name, similarExercises(ex, f.similarAll, c.limit).map((e: { id: string }) => e.id)]).toEqual([c.name, c.expected]);
    }
  });

  it("starterPlans", () => {
    const f = fixture("starterPlans");
    for (const c of f.starterDays) {
      const template = c.plans.find((p: { id: string }) => p.id === c.template);
      expect([c.name, starterDays(c.plans as Parameters<typeof starterDays>[0], template).map((p) => p.id)]).toEqual([c.name, c.expected]);
    }
    for (const c of f.ownCopyOf) {
      const template = f.plans.find((p: { id: string }) => p.id === c.template);
      expect([c.name, ownCopyOf(c.plans, template, c.userId)?.id ?? null]).toEqual([c.name, c.expected]);
    }
  });

  it("planMatch (ADR 100)", () => {
    const f = fixture("planMatch");
    for (const c of f.toggle) expect(togglePart(c.parts as FocusPart[], c.part as FocusPart)).toEqual(c.expected);
    for (const c of f.cases) {
      expect([c.name, matchPlans(c.answers as PlanAnswers)]).toEqual([c.name, c.expected]);
      for (const name of c.expected) expect([name, aboutPlan(name)]).toEqual([name, { week: expect.any(String), why: expect.any(String) }]);
    }
    for (const c of f.offered) expect([c.name, offeredPlans(f.plans as Parameters<typeof offeredPlans>[0], c.answers).map((g) => g.days.map((d) => d.id))]).toEqual([c.name, c.expected]);
    for (const c of f.about) expect([c.name, aboutPlan(c.name)?.week]).toEqual([c.name, c.week]);
  });

  it("planTailor (ADR 115)", () => {
    const f = fixture("planTailor");
    const known = f.exercises as Record<string, { name: string; primaryMuscleGroups: string[] }>;
    const catalog = Object.entries(known).map(([id, e]) => ({ id, ...e, muscleGroups: e.primaryMuscleGroups, creatorUserId: null }));
    for (const c of f.cases) {
      const days = (c.days as string[][]).map((d, n) => ({ id: String(n), items: d.map((id) => ({ exerciseId: id, exercise: { name: known[id]!.name, muscleGroups: known[id]!.primaryMuscleGroups } })) }));
      const answers = c.answers as PlanAnswers;
      const got = tailorPlan(days.map((d) => d.items), answers, catalog.filter((e) => !(c.without as string[]).includes(e.id)));
      expect([c.name, got.map((d) => d.map((i) => (i.why ? [i.exerciseId, i.why] : i.exerciseId)))]).toEqual([c.name, c.expected]);
      expect(got.flat().every((i) => i.name === known[i.exerciseId]!.name)).toBe(true);
      expect([c.name, tailorNote(answers, got, days.map((d) => d.items.length))]).toEqual([c.name, c.note]);
      expect(fittedDays(days, got) === null).toBe(c.note === null);
    }
    const items = (ids: string) => ids.split(",").map((exerciseId) => ({ exerciseId }));
    const days = f.copyDays as string[][];
    const fitted = new Map(days.map(([id, , ids]) => [id!, ids!.split(",")]));
    for (const c of f.copies) {
      const own = (c.own as string[][]).map(([programId, programName, dayName, ids]) => ({ programId, programName, dayName, items: items(ids!) }));
      const got = fittedCopy(own, c.program ?? "FBW", days.map(([id, dayName]) => ({ id: id!, dayName })), fitted);
      expect([c.name, { ...got, have: got.have.map((p) => p.dayName) }]).toEqual([c.name, c.expected]);
    }
  });

  it("articles (ADR 112): the same texts and sources; Start proposes the first unread one", () => {
    const f = fixture("articles");
    expect(ARTICLES).toEqual(f.articles);
    for (const c of f.next) expect([c.name, nextArticle((id) => c.read.includes(id))?.id ?? null]).toEqual([c.name, c.expected]);
    for (const c of f.start) expect([c.name, startArticle((id) => c.read.includes(id), parseShownArticle(c.shown), c.today)?.id ?? null]).toEqual([c.name, c.expected]);
  });
  it("warm-up sets do not count (ADR 154)", () => {
    const f = fixture("warmUp");
    const { sets, expected: e } = f;
    const w = (id: string, day: string, own: unknown[]) => ({ id, status: "COMPLETED", workoutDate: `${day}T10:00:00.000Z`, createdAt: `${day}T10:00:00.000Z`, items: [{ exerciseId: "e1", orderInWorkout: 1, exercise: { name: "Przysiad", muscleGroups: ["QUADS"], primaryMuscleGroups: ["QUADS"] }, sets: own }] }) as any;
    const done = w("w2", "2026-12-20", sets);
    expect(setPlaces(sets)).toEqual(e.places);
    expect(repSets(sets).map((s: any) => s.setNumber)).toEqual(e.repSets);
    expect(mainSets(sets).map((s: any) => s.setNumber)).toEqual(e.mainSets);
    const summary = computeWorkoutSummary(done.items, 60);
    expect(summary.exercises[0]).toMatchObject(e.summary);
    expect([summary.lifted, summary.muscles.groups[0]!.sets]).toEqual([e.liftedKg, e.muscleSets]);
    expect(workoutLine({ parts: "Nogi", sets, target: 2, open: false })).toBe(e.line);
    expect(workoutLine({ parts: "Nogi", sets, target: 3, open: true })).toBe(e.lineOpen);
    expect(sessionTimeline([done], "e1", { order: "desc", limit: 5, gymOf: () => null }).months[0]!.sessions[0]!.sets).toBe(e.timeline);
    expect(recordSetIndex({ exerciseId: "e1", sets }, { id: "now", workoutDate: "2026-12-20T10:00:00Z" }, [w("w1", "2026-12-10", [{ setNumber: 1, weight: "90", repetitions: 5 }])])).toBe(e.recordIndex);
    expect(workoutsCsv([done]).trim().split("\r\n").slice(1).map((r: string) => r.split(";")[3])).toEqual(e.csvNumbers);
    expect(computePreviousSets([done], "x").previousSetsByExerciseId.get("e1")).toHaveLength(2);
    expect(workoutLine({ parts: "Nogi", sets: f.warmUpOnly.sets, target: 3, open: false })).toBe(f.warmUpOnly.line);
    expect(planResult({ items: [{ exerciseId: "e1" }] }, [{ exerciseId: "e1", sets: f.warmUpOnly.sets }])!.done).toBe(f.warmUpOnly.planDone);
  });
  it("plates (ADR 153)", () => {
    const f = fixture("plates");
    for (const c of f.barbell) expect([c.name, isBarbell(c)]).toEqual([c.name, c.expected]);
    for (const c of f.bar) expect([c.name, barOf(c.name, c.stored)]).toEqual([c.name, c.expected]);
    for (const c of f.text) expect([c.weight, platesLabel(c.weight, c.bar)]).toEqual([c.weight, c.expected]);
    for (const c of f.drawn) expect(Math.round(drawnPlates(c.plates).reduce((_, p) => p.x + p.w, 0))).toBeLessThanOrEqual(c.right);
  });
  it("planFamilies (ADR 113, 117)", () => {
    const f = fixture("planFamilies");
    const families = planFamilies(groupPlanDays(f.plans as Parameters<typeof groupPlanDays>[0]));
    expect(families.map((x) => [x.key, x.name, x.who, x.variants.map((v) => v.days.length)])).toEqual(f.expected);
    for (const c of f.shown) expect([c.name, shownVariant(families.find((x) => x.name === c.family)!, c.who, c.picked ?? undefined).name]).toEqual([c.name, c.expected]);
    for (const c of f.days) expect(familyDays((c.counts as number[]).map((n) => ({ days: Array(n).fill(0) })))).toBe(c.expected);
  });

  it("tour (ADR 100)", () => {
    const f = fixture("tour");
    for (const c of f.cases) expect([c.name, tourStep(c.context, c.seen)]).toEqual([c.name, c.expected]);
    for (const c of f.parse) expect(parseTourSeen(c.raw)).toEqual(c.expected);
    for (const c of f.bubbles) expect([c.name, bubbleTop(c.target, c.bubble, f.screen)]).toEqual([c.name, c.expected]);
    for (const c of f.counts) expect([c.step, tourCount(c.step, c.seen), isLastStep(c.step, c.seen)]).toEqual([c.step, c.count, c.last]);
    expect(Object.keys(TOUR_TEXT).filter((id) => pressedByNext(id as TourStepId))).toEqual(f.pressed);
  });

  it("planTemplates (#402)", () => {
    const f = fixture("planTemplates");
    for (const c of f.copyName) expect([c.name, copyName(c.template, c.own)]).toEqual([c.name, c.expected]);
    for (const c of f.copyNameError) expect([c.name, copyNameError(c.typed, c.own)]).toEqual([c.name, c.expected]);
  });

  it("summaryRecords", () => {
    for (const c of fixture("summaryRecords").cases) expect([c.name, summaryRecords(c.exercises, c.workout, c.workouts, c.place)]).toEqual([c.name, c.expected]);
  });

  it("recordSet", () => {
    for (const c of fixture("recordSet").cases) expect([c.name, recordSetIndex({ exerciseId: "a", sets: c.sets, ...c.item }, { id: "now", workoutDate: "2026-12-20T10:00:00Z", ...c.workout }, c.workouts, c.place)]).toEqual([c.name, c.expected]);
  });

  it("workoutRecords", () => {
    const f = fixture("workoutRecords");
    for (const c of f.cases) expect([c.name, Object.fromEntries(workoutRecords(c.workouts, c.place))]).toEqual([c.name, c.expected]);
    for (const c of f.texts) expect(recordText({ exerciseId: "x", ...c }, c.bodyweight)).toBe(c.expected);
    for (const c of f.lines) expect(recordsLine(c.records, c.items)).toBe(c.expected);
  });

  it("previousSets", () => {
    const f = fixture("previousSets");
    const r = computePreviousSets(f.workouts, f.excludeWorkoutId);
    expect(Object.fromEntries(r.previousSetsByExerciseId)).toEqual(f.expected.previous);
    expect([...r.latestSetsByExerciseId.keys()].sort()).toEqual(f.expected.latestKeys);
    for (const c of f.setupCases) {
      const s = computePreviousSets(c.workouts, c.excludeWorkoutId, (_w, i) => (i as unknown as { setup: string }).setup, (id) => c.currentSetups[id]);
      expect([c.name, Object.fromEntries(s.previousSetsByExerciseId)]).toEqual([c.name, c.expected.previous]);
      expect([c.name, [...s.latestSetsByExerciseId.keys()].sort()]).toEqual([c.name, c.expected.latestKeys]);
    }
  });

  it("exerciseInsights", () => {
    for (const c of fixture("exerciseInsights").cases) expect([c.name, exerciseInsights(c.series, new Date(c.now), "Europe/Warsaw")]).toEqual([c.name, c.expected]);
  });

  it("strengthMetrics", () => {
    const f = fixture("strengthMetrics");
    for (const c of f.estimate) expect([c.weight, c.reps, estimate1RM(c.weight, c.reps)]).toEqual([c.weight, c.reps, c.expected]);
    for (const m of ["weight", "e1rm"] as const) {
      const s = sessionSeries(f.workouts, f.exerciseId, m);
      expect([m, s.map((p) => p.workoutId)]).toEqual([m, f.expected.order]);
      expect([m, s.map((p) => p.value)]).toEqual([m, f.expected[m]]);
    }
    expect(bestE1RM(f.workouts, f.exerciseId)).toBe(f.expected.best);
    expect(bestE1RM(f.workouts, "nope")).toBe(f.expected.bestWithoutData);
  });

  it("photoOrder", () => {
    for (const c of fixture("photoOrder").cases) {
      const photos = c.stages.map((s: string, i: number) => ({ id: String(i), photoStage: s }));
      expect([c.name, sortPhotosByStage(photos).map((p) => p.photoStage)]).toEqual([c.name, c.expected]);
      expect(photos.map((p: { photoStage: string }) => p.photoStage)).toEqual(c.stages); // input not mutated
    }
  });

  it("readySet", () => {
    const f = fixture("readySet");
    for (const c of f.cases) {
      expect([c.name, setChoices(c.input)]).toEqual([c.name, c.choices]);
      expect([c.name, editorValues(c.input)]).toEqual([c.name, c.editor]);
    }
  });

  it("typedGyms", () => {
    for (const c of fixture("typedGyms").cases) expect([c.name, typedGyms(c.workouts)]).toEqual([c.name, c.expected]);
  });

  it("coachTip", () => {
    const f = fixture("coachTip");
    for (const c of f.waiting) expect([c.name, Object.keys(waitingTips(c.tips, c.workouts))]).toEqual([c.name, c.expected]);
    for (const c of f.set) expect([c.name, coachSetTip(c.tip ?? undefined, c.last, c.unit, c.stepKg, c.lastSession ?? null)]).toEqual([c.name, c.expected]);
    for (const c of f.coachFirst) expect([c.name, coachFirst({ muted: c.muted }, c.tips).muted]).toEqual([c.name, c.expected]);
    for (const c of f.parse) expect([c.input, parseTip(c.input[0], c.input[1], c.input[2])]).toEqual([c.input, c.expected]);
  });

  it("progressTip", () => {
    for (const c of fixture("progressTip").cases) expect([c.name, progressTip(c.input)]).toEqual([c.name, c.expected]);
    for (const c of fixture("progressTip").newMachine) expect([c.name, newMachineTip(c.input)]).toEqual([c.name, c.expected]);
  });

  it("trainingSettings", () => {
    for (const c of fixture("trainingSettings").adopt) expect([c.name, adoptTraining(c.account, c.waiting, c.stored)]).toEqual([c.name, { use: c.use, waiting: c.send }]);
  });

  it("hintSettings", () => {
    const f = fixture("hintSettings");
    for (const c of f.changes) expect([c.name, hintChange({ ...DEFAULT_PROGRESSION, ...c.before }, { ...DEFAULT_PROGRESSION, ...c.after })]).toEqual([c.name, c.change]);
    for (const c of f.settings) expect([c.name, hintSettingsOf(c.account, c.waiting)]).toEqual([c.name, { ...DEFAULT_PROGRESSION, ...c.expected }]);
    for (const c of f.missing) expect([c.name, missingHints(c.account, { ...DEFAULT_PROGRESSION, ...c.device })]).toEqual([c.name, c.expected]);
  });

  it("personSettings (ADR 174)", () => {
    const f = fixture("personSettings");
    for (const c of f.lines) expect([c.name, settingsLines(c.changes)]).toEqual([c.name, c.expected]);
    for (const c of f.goal) expect([c.name, goalChange(c.goals, c.goal, new Date(c.now), c.timeZone)]).toEqual([c.name, c.expected]);
    for (const c of f.join) expect([c.name, withChange(c.settings, c.change)]).toEqual([c.name, c.expected]);
  });

  it("progression", () => {
    const f = fixture("progression");
    for (const c of f.advice) {
      const settings = { ...f.settings, repMin: c.repMin ?? f.settings.repMin, repMax: c.repMax ?? f.settings.repMax, extraSets: c.extraSets ?? f.settings.extraSets, ...Object.fromEntries(["addWeight", "addReps", "lighter", "pace"].filter((k) => k in c).map((k) => [k, c[k]])), ...(c.targetSets !== undefined && { targetSets: c.targetSets }) };
      expect([c.name, progressionAdvice(c.history, settings, c.step ?? f.step, c.bodyKg ?? null)]).toEqual([c.name, c.expected]);
    }
    for (const c of f.suggestedSet) expect([c.name, suggestedSet(c.advice, c.last, c.setNumber, f.settings)]).toEqual([c.name, c.expected]);
    expect(Object.fromEntries(exerciseHistory(f.history.workouts, f.history.current))).toEqual(f.history.expected);
    const hs = f.historySetups;
    for (const c of hs.cases) {
      const h = exerciseHistory(hs.workouts, hs.current, (_w, i) => (i as unknown as { setup: string }).setup, (id: string) => c.currentSetups[id]);
      expect([c.name, Object.fromEntries(h)]).toEqual([c.name, c.expected]);
    }
    for (const c of f.settingDescriptions) expect([c.name, progressionSettingDescription(c.key, c.settings)]).toEqual([c.name, c.expected]);
    for (const c of f.parse) expect([c.raw, parseProgressionSettings(c.raw)]).toEqual([c.raw, c.expected]);
    for (const c of f.usedStep) expect([c.name, usedStep(c.weights)]).toEqual([c.name, c.expected]);
    for (const c of f.targetSets) expect([c.name, exerciseTargetSets(c.exerciseId, c.settings)]).toEqual([c.name, c.expected]);
    for (const c of f.repRange) expect([c.name, exerciseRepRange(c.exercise, { ranges: c.ranges, commonRange: c.commonRange ?? null }, c.usualReps)]).toEqual([c.name, c.expected]);
  });

  it("chartScale", () => {
    const f = fixture("chartScale");
    for (const c of f.niceTicks) expect([c.min, c.max, niceTicks(c.min, c.max)]).toEqual([c.min, c.max, c.expected]);
    for (const c of f.timeTicks) {
      expect(timeTicks(Date.parse(c.start), Date.parse(c.end)).map((t) => new Date(t).toISOString())).toEqual(c.expected);
    }
    for (const c of f.dateLabelFormat) expect([c.days, dateLabelFormat(c.days * 86_400_000)]).toEqual([c.days, c.expected]);
    const r = f.filterByRange;
    for (const range of CHART_RANGES.map((x) => x.key)) {
      expect([range, filterByRange<{ workoutId: string; workoutDate: string }>(r.points, range, Date.parse(r.now)).map((p) => p.workoutId)]).toEqual([range, r.expected[range]]);
    }
  });
  it("chartScrub", () => {
    const f = fixture("chartScrub");
    for (const c of f.nearestPointIndex) expect([c.xs, c.x, nearestPointIndex(c.xs, c.x)]).toEqual([c.xs, c.x, c.expected]);
    for (const c of f.toViewX) expect([c, toViewX(c.localX, c.width, c.height, c.viewHeight)]).toEqual([c, c.expected]);
    expect(formatScrubDate(Date.parse("2026-03-08T12:00:00.000Z"))).toMatch(/8 mar.* 2026/);
  });
  it("photoCache", () => {
    const f = fixture("photoCache");
    for (const r of f.resolve) expect([r.photoUrl, resolvePhotoUrl(r.photoUrl, f.apiBase)]).toEqual([r.photoUrl, r.expected]);
    for (const c of f.cases) {
      const urls = photoUrlsToCache({ plans: c.plans, activeExerciseIds: c.activeExerciseIds, exercises: f.exercises }, f.apiBase);
      expect([c.name, urls]).toEqual([c.name, c.expected]);
    }
  });
  it("phone", () => {
    for (const c of fixture("phone").cases) expect([c.value, phoneError(c.value, c.saved) === null]).toEqual([c.value, c.valid]);
  });
  it("newPassword", () => {
    const f = fixture("newPassword");
    for (const c of f.cases) expect([c.name, newPasswordError(c.value)]).toEqual([c.name, c.expected]);
  });
  it("formDirty", () => {
    for (const c of fixture("formDirty").cases) expect([c.name, isFormDirty(c.initial, c.current)]).toEqual([c.name, c.expected]);
  });

  it("duration", () => {
    const f = fixture("duration");
    for (const c of f.duration) expect([c.seconds, fmtDuration(c.seconds)]).toEqual([c.seconds, c.expected]);
    for (const c of f.clock) expect([c.seconds, fmtTimer(c.seconds)]).toEqual([c.seconds, c.expected]);
  });

  it("planTime (#612)", () => {
    const f = fixture("planTime");
    type Item = { exercise: string; supersetGroup?: string; sets?: number };
    const items = (list: Item[]) => list.map((i) => ({ ...i, exercise: f.exercises[i.exercise], sets: Array(i.sets ?? 0).fill({}) }));
    for (const c of f.exercise) expect([c.exercise, exerciseSeconds(f.exercises[c.exercise], f.targets)]).toEqual([c.exercise, c.expected]);
    for (const c of f.pace) expect([c.name, userPace(c.workouts.map((w: { items: Item[] }) => ({ ...w, items: items(w.items) })))]).toEqual([c.name, c.expected]);
    for (const c of f.day) expect([c.name, daySeconds(items(c.items), f.targets, c.pace)]).toEqual([c.name, c.expected]);
  });

  it("numberFormat", () => {
    for (const c of fixture("numberFormat").cases) expect([c.value, formatNumber(c.value, c.maxDecimals)]).toEqual([c.value, c.expected]);
  });

  it("serverMessages", () => {
    for (const c of fixture("serverMessages").cases) expect([c.input, polishServerMessage(c.input)]).toEqual([c.input, c.expected]);
  });

  it("setStep", () => {
    const f = fixture("setStep");
    for (const c of f.step) expect([c, stepSetValue(c.raw, c.delta, c.min, c.base)]).toEqual([c, c.expected]);
    for (const c of f.parse) expect([c.raw, parseWeightStep(c.raw)]).toEqual([c.raw, c.expected]);
    for (const c of f.pad) expect([c, pressPadKey(c.text, c.key, c.start, c.end, c.decimal)]).toEqual([c, c.expected]);
  });

  it("superset", () => {
    const f = fixture("superset");
    const items = (groups: Array<string | null>) => groups.map((supersetGroup) => ({ supersetGroup }));
    for (const c of f.labels) expect([c.name, supersetLabels(items(c.groups))]).toEqual([c.name, c.expected]);
    for (const c of f.rest) expect([c.name, startsRestAfterSet(items(c.groups), c.index)]).toEqual([c.name, c.expected]);
    for (const c of f.canLink) expect([c.name, canLinkWithNext(items(c.groups), c.index)]).toEqual([c.name, c.expected]);
    for (const c of f.link) expect([c.name, linkWithNext(c.groups, c.index, c.group)]).toEqual([c.name, c.expected]);
    for (const c of f.linkWith) expect([c.name, linkWithPartner(c.groups, c.index, c.partner, c.group)]).toEqual([c.name, { order: c.expectedOrder, groups: c.expectedGroups }]);
    for (const c of f.moveBlock) expect([c.name, moveSupersetBlock(c.groups, c.from, c.to)]).toEqual([c.name, c.expected]);
    for (const c of f.unlink) expect([c.name, unlinkSuperset(c.groups, c.index)]).toEqual([c.name, c.expected]);
    for (const c of f.normalize) expect([c.name, normalizeSupersets(c.groups)]).toEqual([c.name, c.expected]);
    for (const c of f.fromPlan)
      for (const [exerciseId, expected] of c.cases) expect([c.name, exerciseId, planSupersetGroup(c.items, exerciseId)]).toEqual([c.name, exerciseId, expected]);
    for (const c of f.displayOrder) expect([c.name, supersetDisplayOrder(items(c.groups))]).toEqual([c.name, c.expected]);
    for (const c of f.partner) expect([c.name, supersetPartner(items(c.groups), c.index)]).toEqual([c.name, c.expected]);
    for (const c of f.candidates) expect([c.name, supersetCandidates(items(c.groups), c.index)]).toEqual([c.name, c.expected]);
    for (const c of f.toAdd.cases) expect([c.name, exercisesToAdd(f.toAdd.items, c.exerciseId, c.inWorkout)]).toEqual([c.name, c.expected]);
    for (const [group, expected] of f.isPlanSuperset.cases) expect([group, isPlanSuperset(f.isPlanSuperset.items, group)]).toEqual([group, expected]);
  });

  it("nextExercise", () => {
    for (const c of fixture("nextExercise").cases) {
      expect([c.name, nextOpenItem(c.items, c.after), doneCount(c.items), progressParts(c.items)]).toEqual([c.name, c.expected, c.done, c.parts]);
    }
    for (const c of fixture("nextExercise").finish) expect([c.name, finishQuestion(c.items, c.notAdded)]).toEqual([c.name, c.expected]);
    for (const c of fixture("nextExercise").banner) expect([c.name, bannerAfter(c.items, c.open)]).toEqual([c.name, c.expected]);
    for (const c of fixture("nextExercise").current) {
      const current = currentItem(c.items, c.open);
      expect([c.name, current, screenOf(c.items, current)]).toEqual([c.name, c.expected, c.screen]);
    }
  });

  it("weightUnit", () => {
    const f = fixture("weightUnit");
    for (const [v, u, kg] of f.toKg) expect([v, u, toKg(v, u)]).toEqual([v, u, kg]);
    for (const [kg, u, v] of f.fromKg) expect([kg, u, fromKg(kg, u)]).toEqual([kg, u, v]);
    for (const [kg, u, text] of f.text) expect(weightText(kg, u)).toBe(text);
    for (const [s, u, step] of f.step) expect([s, u, unitStep(s, u)]).toEqual([s, u, step]);
    for (const [kg, u, s, out] of f.settable) expect([kg, u, settableWeight(kg, u, s)]).toEqual([kg, u, out]);
    for (const [raw, d, base, u, out] of f.tap) expect([raw, d, base, u, stepWeight(raw, d, base, u)]).toEqual([raw, d, base, u, out]);
    for (const c of f.choices) expect([c.name, choicesInUnit(c.in, c.unit, 2.5)]).toEqual([c.name, c.expected]);
    for (const [raw, unit] of f.statsUnit) expect(parseStatsUnit(raw)).toBe(unit);
    for (const [kg, unit, out] of f.points) expect(pointsInUnit(kg.map((value: number) => ({ value })), unit).map((p) => p.value)).toEqual(out);
    for (const [e, m, g, key] of f.keys) expect(unitKey(e, m, g)).toBe(key);
    for (const [raw, keys] of f.stored) expect(parsePoundKeys(raw)).toEqual(keys);
    for (const [v, before, yes] of f.looksLikePounds) expect([v, before, looksLikePounds(v, before)]).toEqual([v, before, yes]);
    // Every half pound a stack can show survives the way to kg and back.
    for (let lb = 0; lb <= 1000; lb += 0.5) expect(fromKg(toKg(lb, "lb"), "lb")).toBe(lb);
  });
  it("weightUnit: history and choices", () => {
    const f = fixture("weightUnit");
    for (const c of f.history) expect([c.name, Object.fromEntries(unitsFromHistory(c.workouts, "home"))]).toEqual([c.name, c.expected]);
    for (const [raw, key, unit] of f.picked) {
      expect(pickedUnit(raw, key)).toBe(unit);
      for (const next of ["kg", "lb"] as const) expect(pickedUnit(withPickedUnit(raw, key, next), key)).toBe(next);
    }
  });
  it("doubtfulSet (ADR 185)", () => {
    const f = fixture("doubtfulSet");
    for (const c of f.doubts) expect([c.name, doubts(c.sets, c.sessions, c.unit, c.machine)]).toEqual([c.name, c.expected]);
    for (const c of f.withoutMistakes) expect([c.name, withoutMistakes(c.sessions)]).toEqual([c.name, c.expected]);
  });
  it("workoutLine", () => {
    for (const c of fixture("workoutLine").cases) expect([c.name, workoutLine(c.in)]).toEqual([c.name, c.expected]);
  });

  it("planShelf", () => {
    const f = fixture("planShelf");
    for (const c of f.order) expect([c.note, shelfOrder(c.groups as { key: string; days: { isFavorite?: boolean }[] }[], c.activeKey).map((g) => g.key)]).toEqual([c.note, c.expected]);
    for (const c of f.open) expect([c.note, openPlans(c.keys, c.activeKey, c.picked)]).toEqual([c.note, c.expected]);
    for (const c of f.other) expect([c.note, otherPlans(c.groups as { key: string; days: { isFavorite?: boolean }[] }[], c.activeKey).map((g) => g.key)]).toEqual([c.note, c.expected]);
    for (const c of f.tools) expect([c.count, planToolsShown(c.count)]).toEqual([c.count, c.expected]);
    for (const c of f.lastDone) expect(programLastDone(c.days.map((id: string) => ({ id })), c.workouts)).toBe(c.expected);
  });

  it("restTimer", () => {
    const f = fixture("restTimer");
    expect([[...REST_DURATIONS], DEFAULT_REST_SECONDS, REST_GRACE_MS, MAX_REST_SECONDS]).toEqual([f.durations, f.defaultSeconds, f.graceMs, f.maxSeconds]);
    for (const [raw, expected] of f.parseSeconds) expect([raw, parseRestSeconds(raw)]).toEqual([raw, expected]);
    for (const [raw, expected] of f.parseEnabled) expect([raw, parseRestEnabled(raw)]).toEqual([raw, expected]);
    for (const c of f.remaining) expect([c.name, restRemaining(c.endAt, c.now)]).toEqual([c.name, c.expected]);
    for (const c of f.offer) expect([c.name, shouldOfferRest(c.stored, c.offered)]).toEqual([c.name, c.expected]);
    for (const c of f.phase) expect([c.name, restPhase(c.endAt, c.now)]).toEqual([c.name, c.expected]);
    for (const [seconds, expected] of f.format) expect([seconds, formatRest(seconds)]).toEqual([seconds, expected]);
    for (const c of f.adjust) expect([c.name, adjustRestEnd(c.endAt, c.now, c.deltaSeconds)]).toEqual([c.name, c.expected]);
    expect([...TIMER_PRESET_MINUTES]).toEqual(f.timerPresets);
    for (const [minutes, seconds, expected] of f.timerInput) expect([minutes, seconds, parseTimerInput(minutes, seconds)]).toEqual([minutes, seconds, expected]);
    for (const [raw, expected] of f.storedTimer) expect([raw, parseStoredTimer(raw)]).toEqual([raw, expected]);
  });

  it("syncStatus", () => {
    for (const c of fixture("syncStatus").cases) {
      expect([c.pending, c.online, syncStatus(c.pending, c.online)]).toEqual([c.pending, c.online, c.expected]);
    }
  });

  it("weeklyCharts", () => {
    const f = fixture("weeklyCharts");
    const now = new Date(f.now);
    expect(weeklyMuscleSets(f.workouts, now, f.timeZone)).toEqual(f.muscles);
    expect(weeklyMuscleSets(f.workouts, now, f.timeZone, 1)).toEqual(f.musclesOneWeek);
    expect(weeklyMuscleSets([], now, f.timeZone)).toEqual(f.empty.muscles);
  });

  it("weeklyStreak", () => {
    const goalsOf = (c: { goal?: number; goals?: [] }) => c.goals ?? [{ week: 0, goal: c.goal ?? 1 }];
    for (const c of fixture("weeklyStreak").cases) {
      expect([c.name, weeklyStreak(c.workouts, new Date(c.now), c.timeZone, goalsOf(c))]).toEqual([c.name, c.expected]);
    }
    for (const c of fixture("weeklyStreak").history) expect([c.name, weeklyHistory(c.workouts, new Date(c.now), c.timeZone, goalsOf(c))]).toEqual([c.name, c.expected]);
    for (const c of fixture("weeklyStreak").changeGoal) expect([c.name, changeGoal(c.goals, c.goal, new Date(c.now), c.timeZone)]).toEqual([c.name, c.expected]);
    for (const [raw, goal, expected] of fixture("weeklyStreak").parseGoalHistory) expect([raw, parseGoalHistory(raw, goal)]).toEqual([raw, expected]);
    for (const h of fixture("weeklyStreak").hints) expect(streakHint(h.streak, h.goal)).toBe(h.expected);
    for (const p of fixture("weeklyStreak").parse) expect([p.raw, parseWeeklyGoal(p.raw)]).toEqual([p.raw, p.expected]);
  });

  it("workoutDates", () => {
    const f = fixture("workoutDates");
    for (const c of f.localDay) expect([c.name, localDayString(new Date(c.instant), c.timeZone)]).toEqual([c.name, c.expected]);
    for (const c of f.workoutDateIso) expect([c.name, workoutDateIso(parseDay(c.day), new Date(c.now), c.timeZone)]).toEqual([c.name, c.expected]);
    for (const c of f.startOn) expect([c.name, startOn(parseDay(c.day), c.time, new Date(c.now), c.timeZone)]).toEqual([c.name, c.expected]);
    for (const c of f.movedWorkoutDate) expect([c.name, movedWorkoutDate(c.original, parseDay(c.day), c.timeZone)]).toEqual([c.name, c.expected]);
    for (const c of f.nextWorkoutName) expect([c.name, nextWorkoutName(c.current, c.plan)]).toEqual([c.name, c.expected]);
    for (const c of f.mainWorkouts) {
      const all = c.workouts as { workoutPlanId: string | null }[];
      expect([c.name, mainWorkouts(all, c.activeDays.map((id: string) => ({ id }))).map((w) => all.indexOf(w))]).toEqual([c.name, c.expected]);
    }
    for (const c of f.trainedToday) expect([c.name, trainedToday(c.workouts, new Date(c.now), c.timeZone)]).toEqual([c.name, c.expected]);
  });

  it("swipeDelete", () => {
    const f = fixture("swipeDelete");
    for (const c of f.intent) expect([c.name, swipeIntent(c.startX, c.dx, c.dy, c.open)]).toEqual([c.name, c.expected]);
    for (const c of f.release) expect([c.name, swipeRelease(c.dx, c.width)]).toEqual([c.name, c.expected]);
  });

  it("completionPlan", () => {
    for (const c of fixture("completionPlan").cases) {
      expect([c.name, planCompletion(c.items)]).toEqual([c.name, c.expected]);
    }
  });

  it("workoutsCsv", () => {
    const f = fixture("workoutsCsv");
    for (const c of f.cases) expect([c.name, workoutsCsv(c.workouts, c.timeZone)]).toEqual([c.name, c.expected]);
    for (const c of f.fileName) expect(csvFileName(new Date(c.now), c.timeZone)).toBe(c.expected);
  });

  it("themeMode", () => {
    for (const c of fixture("themeMode").cases) expect([c.id, c.mode, themeInMode(c.id, c.mode)]).toEqual([c.id, c.mode, c.expected]);
  });

  it("themeFallback", () => {
    for (const c of fixture("themeFallback").cases) expect([c.stored, resolveTheme(c.stored)]).toEqual([c.stored, c.expected]);
  });

  it("planDays", () => {
    const f = fixture("planDays");
    const groups = groupPlanDays(f.group.plans as DayFields[]).map((g) => ({ programId: g.programId, name: g.name, days: g.days.map((d) => d.id) }));
    expect(groups).toEqual(f.group.expected);
    for (const c of f.title) expect(dayTitle(c.plan)).toBe(c.expected);
    for (const c of f.rowName) expect(dayRowName(c.program, c.day)).toBe(c.expected);
    for (const c of f.choice.cases) expect([c.programName, programChoice(f.choice.own, c.programName, c.planId, () => "NEW")]).toEqual([c.programName, c.expected]);
    expect(ownProgramNames(f.choice.own)).toEqual(f.programs.expected);
    for (const c of f.copyName) expect(programCopyName(c.program, c.days, c.own)).toBe(c.expected);
    for (const c of f.copyError) expect(programCopyError(c.name, c.days, c.own)).toBe(c.expected);
    const a = f.active;
    for (const c of a.keys) expect(activeGroup(a.plans as DayFields[], c.key)?.days.map((d) => d.id) ?? null).toEqual(c.expected);
    for (const c of a.planKey) expect(planKey(c.plan)).toBe(c.expected);
    for (const c of a.lastDone) expect([c.note, lastDoneDate(c.planId, c.workouts)]).toEqual([c.note, c.expected]);
    for (const c of a.recommended) expect([c.note, recommendedDayId(c.days.map((d: string | { id: string }) => (typeof d === "string" ? { id: d } : d)), c.workouts)]).toEqual([c.note, c.expected]);
    for (const c of f.newProgram) expect([c.name, newProgramError(c.name, c.own)]).toEqual([c.name, c.expected]);
    for (const c of a.startDays) expect(startDays(c.days as { id: string; dayOptional?: boolean }[]).map((d) => d.id)).toEqual(c.expected);
    for (const c of a.orderChanges) expect(dayOrderChanges(a.plans as DayFields[], c.order)).toEqual(c.expected);
    for (const c of f.rename.cases) expect(programRename(f.rename.days as DayFields[], c.name, c.own)).toEqual(c.expected);
    const v = f.versions;
    for (const c of v.programVersion) expect(programVersion(c.days)).toBe(c.expected);
    for (const c of v.bumps) expect(versionBumps(c.days, c.target)).toEqual(c.expected);
    expect(programVersionHistory(v.history.days, v.history.histories)).toEqual(v.history.expected);
    for (const c of v.edits) expect(editSteps(c.edits)).toEqual(c.expected);
  });

  it("planTabs", () => {
    const f = fixture("planTabs");
    const t = planTabs(f.tabs.plans as never[], f.tabs.userId) as unknown as Record<"mine" | "builtin", { id: string }[]>;
    expect({ mine: t.mine.map((p) => p.id), builtin: t.builtin.map((p) => p.id) }).toEqual(f.tabs.expected);
    for (const c of f.defaultTab) expect([c.name, defaultPlanTab(c.counts)]).toEqual([c.name, c.expected]);
    for (const c of f.sections) {
      const s = planSections(c.ids.map((id: string) => ({ id, isFavorite: c.favorites.includes(id) as boolean })) as { id: string; isFavorite: boolean }[]);
      expect([c.name, { favorites: s.favorites.map((p) => p.id), others: s.others.map((p) => p.id) }]).toEqual([c.name, c.expected]);
    }
  });

  it("timedSets", () => {
    const f = fixture("timedSets");
    expect(Object.fromEntries(timedStats(f.workouts))).toEqual(f.stats);
    for (const c of f.result) expect(timedResult({ ...c.stats, workouts: 1, points: [] }, c.unit)).toEqual(c.expected);
    for (const c of f.shown) expect([c, !!shownTimes(f.stats.plank, c.timed, c.hasReps)]).toEqual([c, c.expected]);
    const measured = withOwnMeasure(f.measure.exercises as { id: string; timed?: boolean }[], f.measure.own);
    expect(measured.filter((e) => e.timed).map((e) => e.id)).toEqual(f.measure.expected);
    expect(withOwnMeasure(f.measure.exercises, null)).toBe(f.measure.exercises);
    for (const c of f.goal) expect([c, timeGoal(c.previous?.map((seconds: number) => ({ seconds })), c.n)]).toEqual([c, c.expected]);

    // Every calculation on the same history.
    const previous = computePreviousSets(f.workouts, "now");
    expect(Object.fromEntries(previous.previousTimesByExerciseId)).toEqual(f.previousTimes);
    expect(Object.fromEntries(previous.previousSetsByExerciseId)).toEqual(f.previousReps);
    for (const [id, ids] of Object.entries(f.weightSeries)) expect([id, sessionSeries(f.workouts, id, "weight").map((p) => p.workoutId)]).toEqual([id, ids]);
    const history = exerciseHistory(f.workouts, { id: "now", workoutDate: "2026-12-10T10:00:00.000Z" });
    expect(Object.fromEntries([...history].map(([id, h]) => [id, h.sessions.map((sets) => sets.length)]))).toEqual(f.historySets);
    for (const [id, expected] of Object.entries(f.timeline)) {
      const { months } = sessionTimeline(f.workouts, id, { order: "desc", limit: 9, gymOf: () => null, timeZone: f.timeZone });
      expect([id, months.flatMap((m) => m.sessions.map((s) => [s.workoutId, s.sets, s.change]))]).toEqual([id, expected]);
    }
    for (const c of f.line) expect(workoutLine(c.in)).toBe(c.expected);
    expect(Object.fromEntries(workoutRecords(f.workouts))).toEqual(f.records);
    for (const c of f.recordTexts) expect(recordText({ exerciseId: "x", reps: 0, ...c }, c.bodyweight)).toBe(c.expected);
    const summary = computeWorkoutSummary(f.workouts.find((w: { id: string }) => w.id === f.summary.workout).items, 600);
    expect(summary.exercises.map((e) => ({ ...e, name: undefined }))).toEqual(f.summary.best);
    expect([summary.totals.reps, summary.lifted]).toEqual([f.summary.reps, f.summary.lifted]);
    const beaten = summaryRecords(summary.exercises, f.workouts.find((w: { id: string }) => w.id === f.summary.workout), f.workouts);
    expect(Object.keys(beaten).filter((id) => beaten[id]!.record)).toEqual(f.summary.records);
    expect(lastWorkoutPicks(f.workouts, new Set(["plank"]), new Set())).toEqual(f.picks);
    const csv = workoutsCsv(f.workouts, f.timeZone).split("\r\n");
    for (const row of f.csvRows) expect(csv).toContain(row);
    expect(exerciseSeconds({ id: "plank", muscleGroups: ["ABS"], timed: true }, { defaultSets: 3, sets: {} })).toBe(f.planSeconds);
  });

  it("setCount", () => {
    const f = fixture("setCount");
    for (const c of f.stored) expect([c.raw, parseStoredSetCount(c.raw)]).toEqual([c.raw, c.expected]);
    for (const c of f.view) {
      const count = { workoutId: "w", exerciseId: "x", startedAt: 1_000_000, goal: c.goal, weight: 0 };
      const { fill, ...view } = countView(count, 1_000_000 + c.ms);
      expect([c.ms, { ...view, fill: Math.round(fill * 1e4) / 1e4 }]).toEqual([c.ms, c.expected]);
      expect([c.ms, countedSeconds(count, 1_000_000 + c.ms)]).toEqual([c.ms, c.seconds]);
    }
    for (const c of f.typed) {
      const digits = c.keys.reduce((d: string, key: string) => pressTimeKey(d, key, false), "");
      expect([c.keys, timeFieldText(digits), timeFieldSeconds(digits), timeFieldError(digits)]).toEqual([c.keys, c.text, c.seconds, c.error]);
    }
    expect(timeFieldText(pressTimeKey(secondsToDigits(f.replaced.from), f.replaced.key, true))).toBe(f.replaced.text);
    for (const c of f.step) expect(timeFieldText(stepTime(secondsToDigits(c.from), c.delta))).toBe(c.text);
    for (const c of f.firstGoal) expect([c.last, firstGoal(c.last)]).toEqual([c.last, c.expected]);
    for (const c of f.goalStep) expect([c.from, timeFieldText(stepTime(secondsToDigits(c.from), c.delta, MIN_GOAL_SECONDS))]).toEqual([c.from, c.text]);
    for (const c of f.goalError) expect([c.digits, goalFieldError(c.digits)]).toEqual([c.digits, c.error]);
  });

  it("sessionTimeline", () => {
    const f = fixture("sessionTimeline");
    for (const c of f.cases) {
      const gymOf = (id: string) => (c.oneGym ? "Zdrofit" : (f.gyms[id] ?? null));
      expect([c.name, sessionTimeline(f.workouts, f.exerciseId, { order: c.order, limit: c.limit, gymOf, timeZone: f.timeZone })]).toEqual([c.name, c.expected]);
    }
    for (const c of f.fold) expect([c.sets, foldSets(c.sets, c.unit)]).toEqual([c.sets, c.expected]);
  });

  it("historyFilter", () => {
    const f = fixture("historyFilter");
    for (const c of f.cases)
      expect([c.name, filterHistory<{ id: string; status: string; workoutDate: string; items: [] }>(f.workouts, c.filter, new Date(f.now), f.timeZone).map((w) => w.id)]).toEqual([c.name, c.expected]);
    expect(historyOptions(f.workouts, f.planNames)).toEqual(f.options);
    for (const c of f.months) {
      const list: Array<{ id: string; workoutDate: string }> = c.workouts ?? c.order.map((id: string) => f.workouts.find((w: { id: string }) => w.id === id));
      const goal = c.goals && { all: [...(c.order ? f.workouts : c.workouts), ...(c.drafts ?? [])], goals: c.goals };
      const months = historyMonths(list, new Date(f.now), goal, f.timeZone).map((m) => ({
        ...m,
        weeks: m.weeks.map((w) => ({ ...w, rows: w.rows.map(({ workout, ...r }) => ({ id: (workout as { id: string }).id, ...r })) })),
      }));
      expect([c.name, months]).toEqual([c.name, c.expected]);
    }
    for (const c of f.chips) expect(filterChips(c.filter, f.options)).toEqual(c.expected);
    for (const c of f.search.cases) expect([c.query, searchOptions(f.search.items, c.query).map((o) => o.id)]).toEqual([c.query, c.expected]);
    for (const c of f.resultsLabel) expect(resultsLabel(c.n)).toBe(c.expected);
  });

  it("exerciseResult", () => {
    for (const c of fixture("exerciseResult").cases) expect([c.name, exerciseResult(c.stats, c.unit)]).toEqual([c.name, c.expected]);
  });

  it("shareCard", () => {
    const f = fixture("shareCard");
    const labels = ["GymGate", "Podniesione kilogramy", "Czas", "Ćwiczenia", "Serie"];
    for (const c of f.cases) {
      const { shapes, height } = shareCard(c.workout, c.summary);
      expect([c.name, shapes.flatMap((s) => (s.kind === "text" && !labels.includes(s.text) ? [s.text] : []))]).toEqual([c.name, c.texts]);
      expect(shapes.every((s) => s.y >= 0 && s.y < height)).toBe(true);
      expect([c.name, height]).toEqual([c.name, c.height]);
    }
    expect(shareFileName(f.fileName.date)).toBe(f.fileName.expected);
  });

  it("firstSetup", () => {
    const f = fixture("firstSetup");
    expect(SETUP_QUESTIONS.map((q) => [q.id, q.options.map((o) => o.value)])).toEqual(f.questions);
    for (const c of f.due) expect([c.name, setupDue(c.input)]).toEqual([c.name, c.expected]);
    // Every answer is one the settings know.
    const values = (id: string) => SETUP_QUESTIONS.find((q) => q.id === id)!.options.map((o) => Number(o.value));
    expect(values("rest").slice(1)).toEqual([...REST_DURATIONS]);
    expect(values("step")).toEqual([...WEIGHT_STEPS]);
  });

  it("dayCards (ADR 172)", () => {
    const f = fixture("dayCard");
    const names: Record<string, string> = { bench: "Wyciskanie leżąc", squat: "Przysiad", press: "Wypychanie nóg" };
    const line = (l: ProgressLine) => [l.exerciseId, l.points[0]!.kg, l.points.at(-1)!.kg];
    for (const c of f.cases) {
      const workouts = c.workouts.map(([id, workoutDate, items, status, gymId]: [string, string, [string, number, number][], string, string | null]) => ({
        id, status, workoutDate, createdAt: workoutDate, gymId,
        items: items.map(([exerciseId, kg, repetitions]) => ({
          exerciseId,
          exercise: { id: exerciseId, name: names[exerciseId]!, muscleGroups: [], equipment: exerciseId === "press" ? "MACHINE" : "FREE_WEIGHT" },
          sets: [1, 2, 3].map((setNumber) => ({ setNumber, weight: String(kg), repetitions })),
        })),
      }));
      const planned: string[] = c.plan ?? ["bench", "squat"];
      const plan = planned.length ? { items: planned.map((exerciseId, orderInPlan) => ({ exerciseId, orderInPlan, exercise: { name: names[exerciseId]! } })) } : null;
      const cards = dayCards({
        workouts, now: new Date(c.now), plan, doneToday: c.doneToday ?? false, settings: { ...DEFAULT_PROGRESSION, enabled: c.suggestions ?? false },
        step: 2.5, bodyKg: null, unitOf: () => "kg", defaultGymId: "g1", place: { home: "g1", machineGym: {} }, goals: null,
      });
      expect([c.name, cards.map((card) => (card.kind === "progress" ? { kind: card.kind, lines: card.lines.map(line) } : card))]).toEqual([c.name, c.expected]);
    }
    // Every card gets its turn within a few weeks, also next to the fun fact.
    const all = f.everyCard;
    const workouts = all.days.map((workoutDate: string, i: number) => ({
      id: `w${i}`, status: "COMPLETED", workoutDate, createdAt: workoutDate,
      items: [["bench", 60 + 2.5 * i], ["squat", 80 + 2.5 * i]].map(([exerciseId, kg]) => ({ exerciseId: String(exerciseId), exercise: { id: String(exerciseId), name: names[exerciseId!]!, muscleGroups: [], equipment: "FREE_WEIGHT" }, sets: [{ setNumber: 1, weight: String(kg), repetitions: 5 }] })),
    }));
    const shown = new Set<string>();
    for (const day of all.shownOn) {
      const cards = dayCards({ workouts, now: new Date(day), plan: null, doneToday: false, settings: DEFAULT_PROGRESSION, step: 2.5, bodyKg: null, unitOf: () => "kg", defaultGymId: null, place: { home: null, machineGym: {} }, goals: null });
      for (const card of cards) shown.add(card.kind === "progress" ? card.lines[0]!.exerciseId : card.kind === "stat" ? card.label : card.kind);
    }
    expect([...shown].sort()).toEqual(all.expected);
    for (const c of f.week) expect([c.name, weekTile(c.workouts.map((workoutDate: string) => ({ status: "COMPLETED", workoutDate })), new Date(c.now), c.goals, c.planDays)]).toEqual([c.name, c.expected]);
    expect(linePath({ exerciseId: "x", name: "", points: f.path.kg.map((kg: number) => ({ date: "", kg })) }, 100, 50, 5)).toEqual(f.path.expected);
    for (const c of f.month) {
      const month = lastMonth({ exerciseId: "x", name: "", points: c.points.map(([date, kg]: [string, number]) => ({ date, kg })) }, new Date(c.now));
      expect([c.name, month && line(month).slice(1)]).toEqual([c.name, c.expected]);
    }
  });

  it("homeHints", () => {
    const f = fixture("homeHints");
    for (const c of f.quickStart) expect([c.name, quickStartPlans(c.plans, c.workouts, c.userId).map((p: { id: string }) => p.id)]).toEqual([c.name, c.expected]);
    for (const c of f.dip) expect([c.name, dipNote(c.workouts, new Date(c.now), c.defaultGymId ?? null)]).toEqual([c.name, c.expected]);
    for (const c of f.gyms) {
      const plan = { items: [{ exerciseId: "press", orderInPlan: 0, exercise: { name: "Wypychanie nóg" } }] };
      const run = (workouts: Parameters<typeof planAdvices>[0]) => todayTarget(planAdvices(workouts, new Date(c.now), plan, { ...DEFAULT_PROGRESSION, enabled: true }, 2.5, null), 2.5);
      const hint = run(c.workouts);
      if (c.expected !== undefined) expect([c.name, hint]).toEqual([c.name, c.expected]);
      if (c.sameAsWithout) {
        expect(hint).not.toBeNull();
        expect([c.name, hint]).toEqual([c.name, run(c.workouts.filter((w: { id: string }) => w.id !== c.sameAsWithout))]);
      }
    }
    for (const c of f.hints.cases) {
      const workouts = c.workoutIds ? f.hints.workouts.filter((w: { id: string }) => c.workoutIds.includes(w.id)) : f.hints.workouts;
      const items = f.hints.plan.items.filter((i: { exerciseId: string }) => !c.planItems || c.planItems.includes(i.exerciseId));
      const plan = c.withPlan ? { items } : null;
      const hint = todayTarget(planAdvices(workouts, new Date(c.now), plan, { ...DEFAULT_PROGRESSION, enabled: c.progression }, f.hints.step, null), f.hints.step);
      expect([c.name, hint]).toEqual([c.name, c.expected]);
    }
  });

  it("startPlans", () => {
    const f = fixture("startPlans");
    const { favorites, others } = startPlans(f.plans as { id: string; creatorUserId: string | null; isFavorite: boolean }[], f.userId);
    expect({ favorites: favorites.map((p) => p.id), others: others.map((p) => p.id) }).toEqual(f.expected);
  });

  it("weightTracking", () => {
    for (const t of fixture("bodyWeight").tracking) expect([t, parseWeightTracking(t.raw, t.hasLog)]).toEqual([t, t.expected]);
  });
});

describe("customTheme (ADR 033)", () => {
  const f = fixture("customTheme");
  it("parses the stored settings", () => {
    for (const c of f.parse) expect(parseCustomTheme(c.raw)).toEqual(c.expected);
  });
  it("derives every colour token", () => {
    for (const c of f.colors) expect([c.settings, customThemeColors(c.settings)]).toEqual([c.settings, c.expected]);
  });
  it("converts picker positions to colours and back", () => {
    for (const c of f.hsvToHex) expect(hsvToHex(c.h, c.s, c.v)).toBe(c.expected);
    for (const c of f.hexToHsv) {
      const { h, s, v } = hexToHsv(c.hex);
      expect({ h: Math.round(h * 100) / 100, s: Math.round(s * 1e4) / 1e4, v: Math.round(v * 1e4) / 1e4 }).toEqual(c.expected);
    }
  });
});

describe("machineRatio (#304)", () => {
  const f = fixture("machineRatio");
  const round4 = (x: number | null) => (x === null ? null : Math.round(x * 1e4) / 1e4);
  const rounded = (r: RatioResult) => ({
    reference: r.reference,
    ...(r.same && { same: r.same }),
    setups: Object.fromEntries(Object.entries(r.setups).map(([k, s]) => [k, { ...s, factor: round4(s.factor), ...(s.margin !== undefined && { margin: round4(s.margin) }) }])),
  });
  it("exports the constants", () => {
    expect({ RATIO_WINDOW_DAYS, REFERENCE_RECENT_DAYS, OUTLIER_SHARE, SURE_SPREAD, SURE_SAMPLES, OWN_HISTORY_DAYS, JUMP_HEAVIER, JUMP_LIGHTER, ROUGH_RANGE, SAMPLE_NOISE, LOOSE_NOISE, PRIOR_NOISE, REPS_APART, MAX_MARGIN }).toEqual(f.constants);
    for (const c of f.machineExercise) expect([c.equipment, isMachineExercise(c.equipment)]).toEqual([c.equipment, c.expected]);
  });
  it("picks the home gym and the setup key", () => {
    for (const c of f.homeGym) expect([c.name, homeGymId(c.defaultGymId, c.workouts)]).toEqual([c.name, c.expected]);
    for (const c of f.setupKey) expect([c.name, setupKey(c.item, c.workoutGymId, c.home, c.machineGym)]).toEqual([c.name, c.expected]);
  });
  it("builds sessions and ratios", () => {
    const s = f.sessions;
    expect(ratioSessions(s.workouts, s.exerciseId, s.home, s.machineGym)).toEqual(s.expected);
    for (const c of f.ratios) expect([c.name, rounded(machineRatios(c.sessions, c.now))]).toEqual([c.name, c.expected]);
  });
  it("fills machine priors from other exercises", () => {
    const out = withMachinePriors(f.priors.input);
    expect(Object.fromEntries(Object.entries(out).map(([k, r]) => [k, rounded(r)]))).toEqual(f.priors.expected);
  });
  it("one cable station helps every exercise on it (ADR 166)", () => {
    const { input, stations, expected } = f.stationPriors;
    expect(Object.fromEntries(Object.entries(withMachinePriors(input, stations)).map(([k, r]) => [k, rounded(r)]))).toEqual(expected);
  });
  it("converts a series to the reference", () => {
    const c = f.convert;
    const out = convertSeries(c.points, c.sessions, c.ratios);
    expect({ points: out.points.map((p) => ({ ...p, value: round4(p.value) })), unknown: out.unknown, skipped: out.skipped }).toEqual(c.expected);
  });
  it("hints a weight on another machine", () => {
    for (const c of f.hint.cases) {
      const hint = machineHint({ current: c.current, usualRatio: c.usualRatio, sessions: c.sessions ?? f.hint.sessions, ratios: f.hint.ratios, referenceWeight: c.referenceWeight, step: c.step, now: c.now });
      expect([c.name, hint]).toEqual([c.name, c.expected]);
    }
  });
  it("reads the strength shown in another gym (ADR 114)", () => {
    for (const c of f.elsewhere.cases) {
      const e = strengthElsewhere(c.sessions, f.elsewhere.ratios, c.current, c.now);
      expect([c.name, e && { ...e, change: round4(e.change), margin: round4(e.margin) }]).toEqual([c.name, c.expected]);
    }
  });
  it("asks about a weight jump and matches a setup", () => {
    for (const c of f.jump) expect([c.name, weightJump(c.sets, c.lastBest)]).toEqual([c.name, c.expected]);
    for (const c of f.match.cases) expect([c.name, bestMatchingSetup(c.currentValue, c.referenceLevel, f.match.ratios, c.candidates)]).toEqual([c.name, c.expected]);
  });
  it("reads the last setup at a gym", () => {
    const l = f.lastSetup;
    for (const c of l.cases) expect([c.name, lastSetupFor(l.workouts, l.exerciseId, c.gymKey, c.excludeWorkoutId, l.machineGym, l.home, (id: string) => (c.branches ?? []).includes(id))]).toEqual([c.name, c.expected]);
  });
});

describe("bodyWeight (ADR 038)", () => {
  const f = fixture("bodyWeight");
  it("exports the constants", () => expect({ STALE_DAYS, MIN_KG, MAX_KG }).toEqual(f.constants));
  it("parses, applies and reads the log", () => {
    for (const c of f.parse) expect([c.name, parseBodyWeights(c.raw)]).toEqual([c.name, c.expected]);
    for (const c of f.apply) expect([c.name, applyBodyWeight(c.log, c.change)]).toEqual([c.name, c.expected]);
    for (const c of f.weightOn) expect([c.name, weightOn(c.log, c.date)]).toEqual([c.name, c.expected]);
  });
  it("parses a typed weight", () => {
    for (const c of f.input) expect([c.text, parseBodyWeightInput(c.text)]).toEqual([c.text, c.expected]);
  });
});

describe("strengthMetrics: bodyweight exercises (ADR 039)", () => {
  const b = fixture("strengthMetrics").bodyweight;
  const bodyKgOn = (d: string): number | null => b.bodyKg[d] ?? null;
  it("e1rm counts the body weight of the day; no point without it", () => {
    expect(sessionSeries(b.workouts, b.exerciseId, "e1rm", bodyKgOn)).toEqual(b.expectedE1rm);
    expect(bestE1RM(b.workouts, b.exerciseId, bodyKgOn)).toBe(b.expectedBest);
  });
  it("record: heaviest added load, more reps on a tie", () => expect(bodyweightRecord(b.workouts, b.exerciseId)).toEqual(b.expectedRecord));
});

describe("gymResults (#304, #335, #351)", () => {
  const f = fixture("gymResults");
  it("lists the gyms of an exercise, newest first", () => {
    for (const c of f.exerciseGyms) expect([c.exerciseId, exerciseGyms(f.workouts, c.exerciseId, f.home, f.machineGym)]).toEqual([c.exerciseId, c.expected]);
  });
  it("keeps only the exercise's items at a gym", () => {
    for (const c of f.workoutsAtGym) {
      const out = workoutsAtGym(f.workouts, c.exerciseId, c.gym, f.home, f.machineGym) as unknown as Array<{ id: string; items: Array<{ id: string }> }>;
      expect([c.exerciseId, c.gym, Object.fromEntries(out.map((w) => [w.id, w.items.map((i) => i.id)]))]).toEqual([c.exerciseId, c.gym, c.expected]);
    }
  });
  it("gives the last and best set per exercise and setup", () => {
    const isMachine = (id: string) => f.machineExercises.includes(id);
    expect(gymSetupResults(f.workouts, f.home, f.machineGym, isMachine)).toEqual(f.results);
    expect(resultGyms(f.results)).toEqual(f.resultGyms);
  });
  it("uses the workout's gym, else none, without a home gym", () => {
    const isMachine = (id: string) => f.machineExercises.includes(id);
    const out = gymSetupResults(f.workouts, f.noHome.home, f.machineGym, isMachine).filter((r) => r.exerciseId === "press" || r.exerciseId === "squat");
    expect(out.map((r) => ({ exerciseId: r.exerciseId, gym: r.gym, setup: r.setup }))).toEqual(f.noHome.expected);
  });
});

describe("machineSetups (#304)", () => {
  const f = fixture("machineSetups");
  const { input } = f;
  const round4 = (x: number | null) => (x === null ? null : Math.round(x * 1e4) / 1e4);
  it("machineContext: item views and setups", () => {
    const ctx = machineContext({ ...input, workout: input.workout, workouts: input.workouts });
    const views = Object.fromEntries([...ctx.items].map(([id, view]) => [id, Object.fromEntries(Object.entries(view).filter(([k]) => k !== "ratios"))]));
    expect(views).toEqual(f.machineContext.items);
    const byId = new Map(input.workouts.map((w: { id: string }) => [w.id, w]));
    for (const [workoutId, itemId, expected] of f.machineContext.setupOf) {
      const w = byId.get(workoutId) as { items: Array<{ id: string }> };
      expect([itemId, ctx.setupOf(w as never, w.items.find((i) => i.id === itemId) as never)]).toEqual([itemId, expected]);
    }
    for (const [id, expected] of f.machineContext.currentSetupOf) expect([id, ctx.currentSetupOf(id)]).toEqual([id, expected]);
  });
  it("chain: another branch of the same chain (ADR 155)", () => {
    const done = (id: string, gymId: string, gymMachineId: string | null = null) => ({ id, status: "COMPLETED", gymId, workoutDate: `2026-06-0${id}T10:00:00.000Z`, items: [{ id: `i${id}`, exerciseId: "e", orderInWorkout: 1, gymMachineId, exercise: { equipment: "MACHINE" }, sets: [{ setNumber: 1, weight: "40", repetitions: 8 }] }] });
    for (const c of f.chain.cases) {
      const workout = { id: "now", status: "DRAFT", gymId: c.at, workoutDate: "2026-06-09T10:00:00.000Z", items: [{ id: "i", exerciseId: "e", orderInWorkout: 1, usualRatio: c.usualRatio ?? false, exercise: { equipment: "MACHINE" }, sets: [] }] };
      const workouts = [done("1", c.from, c.machine), done("2", c.from, c.machine), ...(c.home ?? []).map((n: string) => done(n, "c")), ...(c.alsoAt ? [done("3", c.alsoAt)] : [])];
      const ctx = machineContext({ workout, workouts, machines: f.chain.machines, gymNames: gymNamesById(f.chain.gyms), defaultGymId: c.from, step: 2.5, now: workout.workoutDate } as never);
      expect([c.name, ctx.items.get("i")!.chain]).toEqual([c.name, c.expected]);
    }
  });
  it("exerciseMachines: cards of the Maszyny tab", () => {
    for (const c of f.exerciseMachines) {
      const r = exerciseMachines({ ...input, step: c.step, exerciseId: c.exerciseId, equipmentOf: (id: string) => input.equipment[id], workouts: input.workouts });
      const got = r && { cards: r.cards.map((card) => ({ ...card, margin: round4(card.margin), factor: round4(card.factor) })), referenceLabel: r.referenceLabel };
      expect([c.exerciseId, c.step, got]).toEqual([c.exerciseId, c.step, c.expected]);
    }
  });
  it("a new machine: the line, the question after the first set and where the usual machine is (ADR 166)", () => {
    for (const c of f.newMachineLine) expect([c.name, newMachineLine(c.view, c.units, 2.5)]).toEqual([c.name, c.expected]);
    for (const c of f.asksSame) expect([c.name, asksSame(c.view, c.value)]).toEqual([c.name, c.expected]);
    for (const c of f.setupPlace) expect(setupPlace(c.key, c.machines, c.gymNames, c.exercise)).toBe(c.expected);
  });
  it("statsForDefaults", () => {
    for (const c of f.statsForDefaults) {
      expect([c.name, statsForDefaults(c.stats, c.previousSets, c.view ? ({ hint: c.view } as never) : undefined) ?? null]).toEqual([c.name, c.expected]);
    }
  });
});

describe("myMachines (ADR 165)", () => {
  const f = fixture("myMachines");
  it("the equipment of every built-in machine exercise", () => {
    for (const s of f.stations) expect([s.name, stationOf({ id: "x", ...s })?.replace(/^ex:.*/, "ex") ?? null]).toEqual([s.name, s.station]);
  });
  it("machines per gym, for many exercises or for one", () => {
    for (const c of f.cases) expect([c.name, myMachines({ ...c, exercises: f.exercises })]).toEqual([c.name, c.expected]);
  });
  it("the machine a first item starts on, and what a machine can be used for", () => {
    for (const c of f.ofWorkout) expect([c.name, machineOfWorkout(c.items, f.machines, f.exercises.find((e: { id: string }) => e.id === c.exercise))]).toEqual([c.name, c.expected]);
    for (const c of f.pick) expect([c.name, exercisesToPick(c.machine, f.exercises).map((e) => (e as { id: string }).id)]).toEqual([c.name, c.expected]);
  });
  it("ready machines of the gym and of its chain (ADR 167)", () => {
    const { list, gymNames, cases } = f.ready;
    for (const c of cases) {
      const exercises = f.exercises.filter((e: { id: string }) => c.exercises.includes(e.id));
      const { here, chain } = readyMachines(list, { ...c, exercises, gymNames });
      expect([c.name, here.map((m) => m.id), chain.map((m) => m.id)]).toEqual([c.name, c.here, c.chain]);
    }
  });
  it("brands: ideas, one spelling, a name by itself, the same machine elsewhere (ADR 169)", () => {
    const b = f.brand;
    for (const [typed, used, expected] of b.ideas) expect(brandIdeas(typed, used)).toEqual(expected);
    for (const [typed, used, expected] of b.names) expect(brandName(typed, used)).toBe(expected);
    for (const [station, brand, taken, expected] of b.named) expect(brandedName(station, brand, taken)).toBe(expected);
    for (const c of b.matches) {
      const exercise = f.exercises.find((e: { id: string }) => e.id === c.exercise);
      expect([c.name, brandMatches(b.list, { ...c, exercise }).map((m) => m.id)]).toEqual([c.name, c.expected]);
    }
  });
  it("the ready machine an unnamed one turns out to be (ADR 168)", () => {
    for (const c of f.defaultReady) {
      const exercise = f.exercises.find((e: { id: string }) => e.id === c.exercise);
      const { here } = readyMachines(f.ready.list, { ...c, exercises: [exercise], gymNames: f.ready.gymNames });
      expect([c.name, defaultReady(here, { ...c, exercise })?.id ?? null]).toEqual([c.name, c.expected]);
    }
  });
});
