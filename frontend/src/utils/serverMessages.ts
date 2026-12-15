/**
 * Polish text for an English backend error. The backend answers in Polish since #182; this covers older
 * server versions and rejections stored by the app before that. Same table and cases as the app
 * (`mobile/src/domain/serverMessages.ts`, fixture `shared/parity/serverMessages.json`).
 * Unknown and already Polish texts are returned unchanged.
 */
const MESSAGES: [string, string][] = [
  ["Unauthorized: You can only edit your own exercises", "Możesz edytować tylko własne ćwiczenia"],
  ["Unauthorized: You can only delete your own exercises", "Możesz usuwać tylko własne ćwiczenia"],
  ["Cannot generate unique name for plan copy — please rename manually", "Nie można utworzyć unikalnej nazwy kopii planu — zmień nazwę ręcznie"],
  ["Plan was modified at the same time elsewhere, please retry", "Plan został w tym samym czasie zmieniony gdzie indziej, spróbuj ponownie"],
  ["Cannot make plan public: contains private exercises", "Nie można udostępnić planu: zawiera prywatne ćwiczenia"],
  ["You can only view history of your own plans", "Możesz przeglądać historię tylko własnych planów"],
  ["Global plan with this name already exists", "Plan globalny o tej nazwie już istnieje"],
  ["Only admins can create global plans", "Tylko administrator może tworzyć plany globalne"],
  ["You can only delete your own plans", "Możesz usuwać tylko własne plany"],
  ["Plan with this name already exists", "Plan o tej nazwie już istnieje"],
  ["You can only edit your own plans", "Możesz edytować tylko własne plany"],
  ["Name must be at least 3 characters", "Nazwa musi mieć co najmniej 3 znaki"],
  ["Name must be at most 100 characters", "Nazwa może mieć co najwyżej 100 znaków"],
  ["At least one muscle group is required", "Wybierz co najmniej jedną partię mięśni"],
  ["At least one operation is required", "Wymagana jest co najmniej jedna operacja"],
  ["At least one exercise is required", "Dodaj co najmniej jedno ćwiczenie"],
  ["At most 50 exercises are allowed", "Plan może zawierać co najwyżej 50 ćwiczeń"],
  ["At most 100 operations per request", "Co najwyżej 100 operacji w jednym żądaniu"],
  ["Exercise IDs must be unique", "Ćwiczenia w planie nie mogą się powtarzać"],
  ["Internal server error", "Wewnętrzny błąd serwera"],
  ["Exercises not found:", "Nie znaleziono ćwiczeń:"],
  ["Exercise not found", "Nie znaleziono ćwiczenia"],
  ["User ID is required", "Brak identyfikatora użytkownika"],
  ["Validation failed", "Nieprawidłowe dane"],
  ["Not allowed by CORS", "Niedozwolone źródło żądania (CORS)"],
  ["Plan not found", "Nie znaleziono planu"],
  ["User not found", "Użytkownik nie znaleziony"],
];

export function polishServerMessage(text: string): string {
  let out = text;
  for (const [en, pl] of MESSAGES) if (out.includes(en)) out = out.split(en).join(pl);
  return out;
}

/** Text to show for a failed API response body: the first validation detail, else `error`, in Polish; `fallback` when neither exists. */
export function serverErrorText(body: unknown, fallback: string): string {
  const b = body as { details?: { message?: unknown }[]; error?: unknown } | null | undefined;
  const detail = b?.details?.[0]?.message;
  const text = typeof detail === "string" && detail ? detail : typeof b?.error === "string" ? b.error : "";
  return text ? polishServerMessage(text) : fallback;
}
