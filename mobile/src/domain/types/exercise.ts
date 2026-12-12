export interface Exercise {
  id: string;
  name: string;
  muscleGroups: string[];
  /** Primary groups among muscleGroups (ADR 017); read through primaryMuscles(). */
  primaryMuscleGroups?: string[];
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
