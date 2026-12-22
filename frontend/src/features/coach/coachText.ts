export const shortDate = (iso: string) => new Date(iso).toLocaleDateString("pl-PL", { day: "numeric", month: "short" });
export const message = (e: unknown) => (e instanceof Error ? e.message : "Coś poszło nie tak. Spróbuj ponownie.");
