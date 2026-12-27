---
paths: [frontend/src/utils/progression.ts, mobile/src/domain/progression.ts, frontend/src/utils/progressTip.ts, mobile/src/domain/progressTip.ts, frontend/src/utils/readySet.ts, mobile/src/domain/readySet.ts, frontend/src/utils/homeHints.ts, mobile/src/domain/homeHints.ts, frontend/src/utils/machineRatio.ts, mobile/src/domain/machineRatio.ts, frontend/src/features/menu/components/ProgressionSettingsModal.tsx, mobile/src/features/settings/ProgressionSettingsModal.tsx, frontend/src/features/menu/components/RepRangeModal.tsx, mobile/src/features/settings/RepRangeModal.tsx, shared/parity/progression.json, shared/parity/machineRatio.json]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-27
---

# ADR 114 — Suggestions Speak Only When the Data Is Clear, and Learn the Rest by Themselves

Partly supersedes ADR 020 (the rules), 030 and 035 (the range of a rough ratio), 072 (the default range) and 101 (what the card says after a missed try).

## Context

The owner asked for a much better suggestion mechanism: nothing where there is no certainty, accurate but subtle, configurable, based on research, joined with training in several gyms, and without anything extra to think about. The old rules reacted to one session, treated a workout cut short as a drop, knew only the weight step from the settings and stayed silent on a weight that did not work.

## Decision

1. **Two sessions must say the same.** This is the pace "Tylko pewne", the default. "Częściej" also accepts one clear session.
2. **The kinds of advice**, first match wins: start lighter after more than 28 days without training; go back from a raised weight that stayed below the range twice; return to the level before one clearly weaker session; more weight; one more set; one more rep. "Clearly weaker" means over 10% of the reps or 5% of the estimated 1RM. A workout cut short is not weaker.
3. **The app learns** the weight step from the weights used on that machine, and the rep range from at least six sessions. An own or a common range set by the user always wins. A 1RM formula sets no rep goal above 10 reps.
4. **Every kind has a switch**, and suggestions can be switched off for one exercise, where its rep range is set. The defaults need no change. The choices stay on the device, as before.
5. **Other gyms.** Each ratio carries its margin of error: twice the standard error of the paired sessions, mixed with the normal swing between sessions. The weight hint is as wide as the margin; above 20% no weight is named. Pairs with very different reps give only a rough ratio.
6. **A result from another gym never sets a weight here.** With a sure ratio it can only stop the advice, when it was clearly weaker, or show that there was no break.
7. **Subtle.** One line and the usual two buttons on the exercise card; no window, no badge, nothing pre-selected.

## Alternatives considered

- A percentage of the estimated 1RM: the formulas err by several percent, more above 10 reps, so it would name weights with false precision.
- Asking for effort (RIR) after a set: useful, but one more thing to enter in every set. Left for a separate, optional feature.
- A suggested next weight computed from every gym: the error of the ratio is usually larger than the step.

## Consequences

- The studies, our own assumptions and a simulation are in `docs/research/progression-suggestions.md`. The numbers without a study are listed there as assumptions.
- Older app builds keep the old rules; the new settings are optional fields on the device.
- **Guardrail:** fixtures `progression.json`, `progressTip.json`, `readySet.json`, `machineRatio.json`, `machineSetups.json`; the settings tests in both clients.

---

<!-- PL -->

# ADR 114 — Sugestie odzywają się tylko przy jasnych danych, a resztę ustalają same

Częściowo zastępuje ADR 020 (reguły), 030 i 035 (przedział przy przybliżonym przełożeniu), 072 (domyślny zakres) i 101 (co mówi karta po nieudanej próbie).

## Kontekst

Właściciel poprosił o dużo lepszy mechanizm sugestii: nic tam, gdzie nie ma pewności, trafnie, ale subtelnie, z ustawieniami, w oparciu o badania, razem z treningiem w kilku siłowniach i bez niczego dodatkowego do myślenia. Stare reguły reagowały na jeden trening, trening przerwany w połowie brały za spadek, znały tylko krok ciężaru z ustawień i milczały przy ciężarze, który nie szedł.

## Decyzja

1. **Dwa treningi muszą mówić to samo.** To tempo „Tylko pewne”, domyślne. „Częściej” przyjmuje też jeden wyraźny trening.
2. **Rodzaje podpowiedzi**, wygrywa pierwsza pasująca: lżejszy start po ponad 28 dniach bez treningu; powrót z podniesionego ciężaru, który dwa razy został poniżej zakresu; powrót do poziomu sprzed jednego wyraźnie słabszego treningu; większy ciężar; jedna seria więcej; jedno powtórzenie więcej. „Wyraźnie słabszy” to ponad 10% powtórzeń albo 5% szacowanego 1RM. Przerwany trening nie jest słabszy.
3. **Aplikacja uczy się** kroku ciężaru z ciężarów używanych na danej maszynie i zakresu powtórzeń z co najmniej sześciu treningów. Zakres ustawiony przez użytkownika, własny albo wspólny, zawsze wygrywa. Wzór na 1RM nie wyznacza celu powyżej 10 powtórzeń.
4. **Każdy rodzaj ma przełącznik**, a sugestie da się wyłączyć przy jednym ćwiczeniu, tam gdzie jego zakres powtórzeń. Ustawień domyślnych nie trzeba zmieniać. Wybór zostaje na urządzeniu, jak dotąd.
5. **Inne siłownie.** Każde przełożenie ma margines błędu: dwa błędy standardowe z par treningów, zmieszane ze zwykłym wahaniem między treningami. Podpowiedź ciężaru jest tak szeroka jak margines; powyżej 20% ciężaru nie podajemy. Pary o bardzo różnych powtórzeniach dają tylko przełożenie przybliżone.
6. **Wynik z innej siłowni nigdy nie ustala ciężaru tutaj.** Przy pewnym przełożeniu może tylko wstrzymać podpowiedź, gdy był wyraźnie słabszy, albo pokazać, że nie było przerwy.
7. **Subtelnie.** Jedna linijka i te same dwa przyciski na karcie ćwiczenia; bez okna, bez znaczka, nic nie jest zaznaczone.

## Rozważone alternatywy

- Procent szacowanego 1RM: wzory mylą się o kilka procent, a powyżej 10 powtórzeń bardziej, więc podawałyby ciężar z fałszywą dokładnością.
- Pytanie o wysiłek (RIR) po serii: przydatne, ale to kolejna rzecz do wpisania w każdej serii. Zostaje na osobną, opcjonalną funkcję.
- Następny ciężar liczony ze wszystkich siłowni: błąd przełożenia jest zwykle większy niż krok ciężaru.

## Konsekwencje

- Badania, nasze założenia i symulacja są w `docs/research/progression-suggestions.md`. Liczby bez badania są tam wypisane jako założenia.
- Starsze wersje apki mają stare reguły; nowe ustawienia to opcjonalne pola na urządzeniu.
- **Zabezpieczenie:** fixture `progression.json`, `progressTip.json`, `readySet.json`, `machineRatio.json`, `machineSetups.json`; testy ustawień w obu klientach.
