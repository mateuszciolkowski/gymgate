/**
 * The news of the privacy policy 1.9 on Start (ADR 142): the journal of activity begins on 7 January 2027 and people read about it
 * before. The other client has the same module; both must say the same.
 */
export const PRIVACY_NEWS = {
  title: "Od 7 stycznia zapisujemy, co robisz w GymGate",
  text: "Na przykład treningi, plany i logowania, przez 90 dni, żeby wykrywać błędy i sprawdzać, co się przydaje. Bez notatek, wagi i hasła. Możesz się temu sprzeciwić.",
} as const;

export const privacyNewsKey = (userId: string): string => `privacyNews:1.9:${userId}`;

/** Later it is no news any more, and everyone new accepts this policy when signing up. */
export const privacyNewsShown = (now: Date): boolean => now.getTime() < Date.parse("2027-04-01T00:00:00Z");
