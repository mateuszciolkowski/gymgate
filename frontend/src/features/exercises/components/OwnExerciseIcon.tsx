import type { Exercise } from "@/types";

/** A small person before the name of an exercise somebody added, nothing for the built-in ones. */
export function OwnExerciseIcon({ exercise }: { exercise: Exercise }) {
  const creatorId = exercise.creator?.id ?? exercise.creatorUserId;
  if (creatorId == null || creatorId === "1") return null;
  return (
    <svg className="gg-icon"
      width="13" height="13" viewBox="0 0 24 24" fill="none"
      stroke="var(--gg-a2)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
      style={{ display: "inline", marginRight: 6, marginBottom: 2, verticalAlign: "middle" }}
    >
      <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/>
      <circle cx="12" cy="7" r="4"/>
    </svg>
  );
}
