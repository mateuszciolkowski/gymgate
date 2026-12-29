export interface Exercise {
  id: string;
  name: string;
  muscleGroups: string[];
  /** Primary groups among muscleGroups (ADR 017); read through primaryMuscles(). */
  primaryMuscleGroups?: string[];
  /** Detailed muscles and their primary subset (ADR 029); read through exerciseMuscles() / exercisePrimaryMuscles(). */
  muscles?: string[];
  primaryMuscles?: string[];
  equipment?: string | null;
  familyId?: string | null;
  /** Multi-joint or single-joint (ADR 030); null = derived from muscles. */
  compound?: boolean | null;
  /** Measured in time (ADR 128); in `useData().exercises` with the person's own choice applied. */
  timed?: boolean;
  description?: string;
  creatorUserId?: string | null;
  creator?: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  } | null;
  photos?: Array<{
    id: string;
    photoStage: string;
    photoUrl: string;
  }>;
}
