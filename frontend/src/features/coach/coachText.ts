export const shortDate = (iso: string) => new Date(iso).toLocaleDateString("pl-PL", { day: "numeric", month: "short" });
export const message = (e: unknown) => (e instanceof Error ? e.message : "Coś poszło nie tak. Spróbuj ponownie.");

/** The same screens serve a coach and the admin panel (ADR 108); only these words differ. */
export const WORDS = {
  coach: {
    view: "Widok podopiecznego",
    settings: "Zmiany zapisują się od razu. Ta osoba zobaczy na Starcie, co się zmieniło, i może to cofnąć.",
    changed: "Zmieniony przez podopiecznego",
    empty: "Ułóż nowy albo użyj swojego.",
    copy: "Podopieczny dostanie własną kopię",
    submit: "Wyślij podopiecznemu",
    preview: "Tak zobaczy to podopieczny",
    discard: "Szkic zniknie, a plan wróci do tego, co ma teraz podopieczny.",
  },
  admin: {
    view: "Widok osoby",
    settings: "Zmiany zapisują się od razu, bez wiadomości do tej osoby. Zostaje wpis w dzienniku.",
    changed: "Zmieniony przez tę osobę",
    empty: "Ułóż nowy albo użyj gotowego.",
    copy: "Ta osoba dostanie własną kopię",
    submit: "Wyślij tej osobie",
    preview: "Tak zobaczy to ta osoba",
    discard: "Szkic zniknie, a plan wróci do tego, co ma teraz ta osoba.",
  },
} as const;
export type Role = keyof typeof WORDS;
