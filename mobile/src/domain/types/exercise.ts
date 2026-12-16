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
