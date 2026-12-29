---
paths: [frontend/src/features/menu/components/MenuScreen.tsx, frontend/src/features/menu/components/TrainingSettingsScreen.tsx, frontend/src/features/menu/components/SettingsRow.tsx, frontend/src/features/menu/components/StatsUnitRow.tsx, frontend/src/utils/endSignal.ts, mobile/src/features/settings/SettingsScreen.tsx, mobile/src/features/settings/TrainingSettingsScreen.tsx, mobile/src/features/settings/AccountScreen.tsx, mobile/src/ui/rowGroup.ts, mobile/src/ui/haptics.ts]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-29
---

# ADR 139 — Settings in Three Short Screens, Vibration Only When Switched On

## Context

Settings had one row "Trening" with everything behind it, so the list did not say what is inside, and that screen was long (#636). At the end of a countdown the phone vibrated for everyone who used one, without a way to switch it off (#639).

## Decision

1. The main list has the groups "Trening", "Aplikacja", "Trener", "Twoje dane" (and "Administracja" for an admin in the PWA).
2. "Trening" has three rows, each with its own short screen: "Podpowiedzi i przerwa", "Cel i waga", "Siłownia i jednostki". A row shows what is set now.
3. Rows of one group are one card with lines between them.
4. The profile card opens the account in both clients: name, password, e-mail, deletion.
5. "Gdy czas się skończy" has "Dźwięk na koniec" (PWA) and "Wibracja na koniec". The vibration is off until the user switches it on, belongs to the device, and works for the rest, the timer and a timed set. Switching it on vibrates once as a sample.
6. Where the browser cannot vibrate, such as Safari on iPhone, the settings show nothing about vibration.
7. Partly supersedes ADR 054 (groups in points 1 and 2), ADR 106 (the names "Trening i wygląd" and "Pozostałe", the group order), ADR 086 (the section "Jednostki") and ADR 127 (point 4: the vibration is no longer always on).

## Alternative considered

One long list with everything on it: nothing is hidden, but it is several screens long on a phone. A disabled vibration switch with an explanation on iPhone: the owner wants nothing there.

## Consequences

- People who had the vibration without asking have to switch it on once.
- Older ADRs and notes say "Ustawienia → Trening"; the settings are now one of the three rows of the group "Trening". `UnitsSection` is now `StatsUnitRow`.
- API and account data do not change; the new device key is `gymgate-rest-vibration`.
- **Guardrail:** `MenuScreen.test.tsx`, `TrainingSettingsScreen.test.tsx` (PWA) and `settings.test.tsx` (app).

<!-- PL -->

# ADR 139 — Ustawienia w trzech krótkich ekranach, wibracja tylko po włączeniu

## Kontekst

Ustawienia miały jeden wiersz „Trening”, a za nim wszystko, więc lista nie mówiła, co jest w środku, a ten ekran był długi (#636). Na końcu odliczania telefon wibrował każdemu, kto z niego korzystał, i nie dało się tego wyłączyć (#639).

## Decyzja

1. Główna lista ma grupy „Trening”, „Aplikacja”, „Trener”, „Twoje dane” (i „Administracja” dla admina w PWA).
2. „Trening” ma trzy wiersze, każdy z własnym krótkim ekranem: „Podpowiedzi i przerwa”, „Cel i waga”, „Siłownia i jednostki”. Wiersz pokazuje, co jest teraz ustawione.
3. Wiersze jednej grupy to jedna karta z liniami między nimi.
4. Karta profilu otwiera konto w obu klientach: imię, hasło, e-mail, usunięcie.
5. „Gdy czas się skończy” ma „Dźwięk na koniec” (PWA) i „Wibrację na koniec”. Wibracja jest wyłączona, dopóki użytkownik jej nie włączy, należy do urządzenia i działa dla przerwy, timera i serii na czas. Włączenie wibruje raz na próbę.
6. Gdzie przeglądarka nie umie wibrować, jak Safari na iPhonie, ustawienia nic o wibracji nie pokazują.
7. Częściowo zastępuje ADR 054 (grupy z punktów 1 i 2), ADR 106 (nazwy „Trening i wygląd” i „Pozostałe”, kolejność grup), ADR 086 (sekcja „Jednostki”) i ADR 127 (punkt 4: wibracja nie jest już zawsze włączona).

## Rozważona alternatywa

Jedna długa lista ze wszystkim: nic nie jest schowane, ale na telefonie ma kilka ekranów. Nieaktywny przełącznik wibracji z wyjaśnieniem na iPhonie: właściciel nie chce tam niczego.

## Konsekwencje

- Kto miał wibrację bez pytania, musi ją raz włączyć.
- Starsze ADR i notatki mówią „Ustawienia → Trening”; te ustawienia są teraz w jednym z trzech wierszy grupy „Trening”. `UnitsSection` to teraz `StatsUnitRow`.
- API i dane konta się nie zmieniają; nowy klucz na urządzeniu to `gymgate-rest-vibration`.
- **Guardrail:** `MenuScreen.test.tsx`, `TrainingSettingsScreen.test.tsx` (PWA) i `settings.test.tsx` (apka).
