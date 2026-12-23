/**
 * Local check of a set before it is saved or queued, so the server does not reject it after a sync.
 * Same rules and message as the app (`mobile/src/domain/validation.ts`, `validateSet`); fixture
 * `shared/parity/setValidation.json`. Any step is fine: a set typed in lb is 61.23 kg (ADR 085).
 */
export const SET_MESSAGE = "Wpisz ciężar od 0 do 9999,99 kg i co najmniej 1 powtórzenie";

export const MAX_WEIGHT = 9999.99; // Decimal(6,2)
export const MAX_REPS = 10_000;

export type SetParse = { ok: true; weight: number; reps: number } | { ok: false; message: string };

/** Weight text ("" counts as 0; the editor asks first, see `emptyWeightError`) and reps text from the form inputs. */
export function parseSetInput(weight: string, reps: string): SetParse {
  const w = weight.trim() === "" ? 0 : Number(weight);
  const r = reps.trim() === "" ? NaN : Number(reps);
  if (!Number.isFinite(w) || w < 0 || w > MAX_WEIGHT || !Number.isInteger(r) || r < 1 || r > MAX_REPS) {
    return { ok: false, message: SET_MESSAGE };
  }
  return { ok: true, weight: w, reps: r };
}

/** An empty weight is asked for, not saved as 0 kg; the added load of a bodyweight exercise may stay empty (ADR 091). Null = OK. */
export const emptyWeightError = (weight: string, bodyweight: boolean): string | null =>
  weight.trim() === "" && !bodyweight ? "Wpisz ciężar. Jeśli bez obciążenia, wpisz 0" : null;
