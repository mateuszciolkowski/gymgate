/**
 * The first settings of a new user (#540, ADR 103), asked on Start once the first plan is there: one tap keeps the defaults, or a
 * few questions set them. The other client has the same module (`frontend/src/utils/firstSetup.ts`, `mobile/src/domain/firstSetup.ts`);
 * both are checked by `shared/parity/firstSetup.json`.
 */
export const SETUP_QUESTIONS = [
  { id: "goal", title: "Ile treningów w tygodniu chcesz robić?", hint: "Policzymy, ile tygodni z rzędu Ci się udało.", options: [
    { value: "1", label: "1 trening" },
    { value: "2", label: "2 treningi" },
    { value: "3", label: "3 treningi" },
    { value: "4", label: "4 treningi" },
    { value: "5", label: "5 treningów" },
    { value: "6", label: "6 treningów" },
  ] },
  { id: "suggestions", title: "Podpowiadać, kiedy dołożyć ciężar?", hint: "Na podstawie Twoich poprzednich treningów.", options: [
    { value: "1", label: "Tak" },
    { value: "0", label: "Nie" },
  ] },
  { id: "rest", title: "Odliczać przerwę między seriami?", hint: "Rusza sama po zapisaniu serii.", options: [
    { value: "0", label: "Nie" },
    { value: "60", label: "60 s" },
    { value: "90", label: "90 s" },
    { value: "120", label: "120 s" },
    { value: "180", label: "180 s" },
  ] },
  { id: "step", title: "O ile zmieniać ciężar jednym dotknięciem?", hint: "Przyciski − i + przy wpisywaniu serii.", options: [
    { value: "1", label: "1 kg" },
    { value: "2.5", label: "2,5 kg" },
    { value: "5", label: "5 kg" },
  ] },
  { id: "weight", title: "Chcesz zapisywać swoją wagę?", hint: "Na Starcie pojawi się kafelek z wagą.", options: [
    { value: "1", label: "Tak" },
    { value: "0", label: "Nie" },
  ] },
  { id: "body", title: "Jaką sylwetkę pokazać na mapie mięśni?", hint: "Mapa jest w podsumowaniu treningu.", options: [
    { value: "female", label: "Kobieta" },
    { value: "male", label: "Mężczyzna" },
  ] },
] as const;

export type SetupId = (typeof SETUP_QUESTIONS)[number]["id"];

/** The answer is kept on the device, separately for each account. */
export const setupStorageKey = (userId: string): string => `firstSetup:${userId}`;

/** Asked once, with a plan chosen and before the first workout: someone who has trained here has settings that work. */
export const setupDue = ({ hasPlan, workouts, answered }: { hasPlan: boolean; workouts: number; answered: boolean }): boolean => hasPlan && workouts === 0 && !answered;
