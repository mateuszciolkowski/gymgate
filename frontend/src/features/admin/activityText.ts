import type { Activity } from "./adminApi";

/** Words for the journal of what people do (ADR 140). The actions: backend/src/modules/activity/activity.actions.ts. */
const LABELS: Record<string, string> = {
  "app.open": "Otwarta aplikacja",
  "account.login": "Logowanie",
  "account.register": "Nowe konto",
  "account.profile": "Zmienione dane profilu",
  "account.password": "Zmienione hasło",
  "account.resetPassword": "Nowe hasło z linku",
  "account.email": "Prośba o zmianę e-maila",
  "account.confirmEmail": "Zmieniony e-mail",
  "account.export": "Pobrane dane konta",
  "workout.create": "Rozpoczęty trening",
  "workout.update": "Zmieniony trening",
  "workout.complete": "Zakończony trening",
  "workout.reopen": "Wznowiony trening",
  "workout.delete": "Usunięty trening",
  "workout.share": "Utworzony link do treningu",
  "workout.unshare": "Wyłączony link do treningu",
  "workout.leave": "Zamknięty bieżący trening",
  "workout.skipPlanExercise": "Pominięte ćwiczenie z planu",
  "item.add": "Dodane ćwiczenie do treningu",
  "item.update": "Zmienione ćwiczenie w treningu",
  "item.delete": "Usunięte ćwiczenie z treningu",
  "set.add": "Zapisana seria",
  "set.update": "Poprawiona seria",
  "set.delete": "Usunięta seria",
  "plan.create": "Nowy plan",
  "plan.update": "Zmieniony plan",
  "plan.newVersion": "Nowa wersja planu",
  "plan.delete": "Usunięty plan",
  "plan.duplicate": "Skopiowany plan",
  "plan.favorite": "Plan dodany do ulubionych",
  "plan.unfavorite": "Plan zdjęty z ulubionych",
  "exercise.create": "Nowe ćwiczenie",
  "exercise.update": "Zmienione ćwiczenie",
  "exercise.delete": "Usunięte ćwiczenie",
  "gym.create": "Nowa siłownia",
  "gym.update": "Zmieniona siłownia",
  "gym.delete": "Usunięta siłownia",
  "gymMachine.create": "Nowa maszyna",
  "gymMachine.update": "Zmieniona maszyna",
  "gymMachine.delete": "Usunięta maszyna",
  "gymPhoto.save": "Zdjęcie maszyny",
  "gymPhoto.delete": "Usunięte zdjęcie maszyny",
  "profile.setDefaultGym": "Domyślna siłownia",
  "profile.setWeeklyGoals": "Cel tygodniowy",
  "profile.setActivePlan": "Aktywny plan",
  "profile.setBodyWeight": "Zapisana waga",
  "profile.setExerciseTimed": "Ćwiczenie na czas albo na powtórzenia",
  "profile.setHintSettings": "Ustawienia podpowiedzi",
  "profile.setTrainingSettings": "Ustawienia treningu",
  "coach.invite": "Kod dla podopiecznego",
  "coach.accept": "Przyjęte zaproszenie trenera",
  "coach.share": "Trener widzi wagę i siłownię",
  "coach.unshare": "Trener nie widzi wagi i siłowni",
  "coach.end": "Koniec współpracy z trenerem",
  "coach.publish": "Plan wysłany podopiecznemu",
  "coach.removePlan": "Usunięty plan podopiecznego",
  "coach.activePlan": "Aktywny plan podopiecznego",
  "coach.settings": "Zmienione ustawienia podopiecznego",
  "coach.tip": "Wiadomość do ćwiczenia podopiecznego",
  "feedback.send": "Wysłana uwaga",
};

const kg = (n: number) => `${n.toLocaleString("pl-PL", { maximumFractionDigits: 2 })} kg`;

export const setText = ({ weight, repetitions, durationSeconds }: NonNullable<Activity["details"]>) =>
  [weight ? kg(weight) : "", durationSeconds ? `${durationSeconds} s` : repetitions ? `${repetitions} powt.` : ""].filter(Boolean).join(" × ");

export const activityText = ({ action, details }: Pick<Activity, "action" | "details">): string => {
  const about = details ? [details.name, action.startsWith("set.") ? setText(details) : ""].filter(Boolean).join(", ") : "";
  return `${LABELS[action] ?? action}${about && `: ${about}`}`;
};

export const CLIENT_NAMES = { PWA: "przeglądarkę", APP: "aplikację" } as const;
