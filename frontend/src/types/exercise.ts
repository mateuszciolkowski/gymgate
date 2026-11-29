export interface Exercise {
  id: string;
  name: string;
  muscleGroups: string[];
  description?: string;
  creatorUserId?: string | null;
  creator?: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  } | null;
  videoUrl?: string | null;
  photos?: Array<{
    id: string;
    photoStage: string;
    photoUrl: string;
  }>;
}
