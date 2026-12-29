import { exercisesWord, setsWord } from "@/utils/plural";
import type { Activity } from "./adminApi";
import { activityText, setText } from "./activityText";

/** One person's activity without a longer break: a visit, usually one workout (ADR 140). */
export interface Session {
  id: string;
  userId: string;
  userName: string;
  /** ISO times of the first and the last entry. */
  from: string;
  to: string;
  clients: Activity["client"][];
  /** What happened, most important first. */
  lines: { title: string; detail?: string }[];
  /** Everything, from the first; the sets of one exercise are one step. */
  steps: { id: string; at: string; title: string; detail?: string }[];
}

const BREAK_MS = 45 * 60 * 1000;
const dayOf = (iso: string) => new Date(iso).toDateString();
const isWorkout = (e: Activity) => /^(workout|item|set)\./.test(e.action);
/** Only that somebody came; said when there is nothing else. */
const isEntry = (e: Activity) => e.action === "app.open" || e.action === "account.login";

const linesOf = (entries: Activity[]): Session["lines"] => {
  const lines: Session["lines"] = [];
  const workout = entries.filter(isWorkout);
  if (workout.length > 0) {
    const has = (action: string) => workout.some((e) => e.action === action);
    const title = has("workout.complete") ? "Zakończony trening" : has("workout.create") ? "Rozpoczęty trening" : has("workout.delete") ? "Usunięty trening" : "Zmiany w treningu";
    const name = workout.find((e) => e.action.startsWith("workout.") && e.details?.name)?.details?.name;
    const sets = workout.filter((e) => e.action === "set.add");
    const exercises = new Set(workout.filter((e) => e.action === "set.add" || e.action === "item.add").map((e) => e.details?.name)).size;
    lines.push({
      title: name ? `${title}: ${name}` : title,
      detail: [exercises && `${exercises} ${exercisesWord(exercises)}`, sets.length && `${sets.length} ${setsWord(sets.length)}`].filter(Boolean).join(", ") || undefined,
    });
  }
  const texts = new Map<string, number>();
  for (const e of entries) if (!isWorkout(e) && !isEntry(e)) texts.set(activityText(e), (texts.get(activityText(e)) ?? 0) + 1);
  for (const [text, times] of texts) lines.push({ title: times > 1 ? `${text} (${times} razy)` : text });
  return lines.length > 0 ? lines : [{ title: entries.some((e) => e.action === "account.login") ? "Logowanie" : "Otwarcie aplikacji" }];
};

const stepsOf = (entries: Activity[]): Session["steps"] => {
  const steps: Session["steps"] = [];
  let sets = "";
  for (const e of entries) {
    const name = e.details?.name;
    const last = steps.at(-1);
    if (e.action === "set.add" && name) {
      const result = setText(e.details!);
      if (last && sets === name) last.detail = [last.detail, result].filter(Boolean).join("  ·  ");
      else steps.push({ id: e.id, at: e.at, title: name, detail: result });
      sets = name;
      continue;
    }
    // Added and done at once: the sets say it.
    if (e.action === "item.add" && name && entries.some((s) => s.action === "set.add" && s.details?.name === name)) continue;
    sets = "";
    steps.push({ id: e.id, at: e.at, title: activityText(e) });
  }
  return steps;
};

/** `entries` the newest first, people mixed; sessions the newest first. */
export const sessionsOf = (entries: Activity[]): Session[] => {
  const all: Activity[][] = [];
  const open = new Map<string, Activity[]>();
  for (const e of entries) {
    const current = open.get(e.userId);
    const before = current?.at(-1);
    if (current && before && Date.parse(before.at) - Date.parse(e.at) <= BREAK_MS && dayOf(before.at) === dayOf(e.at)) current.push(e);
    else {
      const fresh = [e];
      open.set(e.userId, fresh);
      all.push(fresh);
    }
  }
  return all.map((newestFirst) => {
    const session = [...newestFirst].reverse();
    const first = session[0]!;
    const last = session.at(-1)!;
    return {
      id: `${first.userId}:${last.id}`,
      userId: first.userId,
      userName: first.userName,
      from: first.at,
      to: last.at,
      clients: [...new Set(session.map((e) => e.client))],
      lines: linesOf(session),
      steps: stepsOf(session),
    };
  });
};
