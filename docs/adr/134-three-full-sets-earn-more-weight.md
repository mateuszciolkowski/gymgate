---
paths: [frontend/src/utils/progression.ts, mobile/src/domain/progression.ts, shared/parity/progression.json]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-29
---

# ADR 134 — Three Full Sets Earn More Weight at Once

Supersedes ADR 114 for more weight (point 1 waited for two sessions) and removes the choice of counted sets from ADR 020.

## Context

The owner asked to rethink "Które serie liczyć" and to suggest more weight by default after three sets at the top of the range (#638).

## Decision

1. Three working sets at the top of the rep range in one session are enough for more weight, also at the pace "Tylko pewne". With fewer sets planned, all the planned ones.
2. Fewer sets than that still need two sessions, as before. The next step must still leave the bottom of the range within reach.
3. Working sets are those with the heaviest weight of the session. "Które serie liczyć" is gone: with "Wszystkie serie" a warm-up only blocked the suggestion. A stored choice is ignored.
4. The other kinds of advice keep the rules of ADR 114.

## Alternatives considered

- Counting every set and asking the user to mark warm-ups: waits for warm-up sets (#587).
- The rule only at the pace "Częściej": the owner wants it by default.

## Consequences

- More weight is suggested a session earlier. Someone who had an unusually good day may get it too soon; two weak sessions then lead back, as before.
- Installed app builds keep the old rule until they are updated.
- **Guardrail:** `shared/parity/progression.json` in both parity suites.

---

<!-- PL -->

# ADR 134 — Trzy pełne serie od razu dają większy ciężar

Zastępuje ADR 114 w sprawie większego ciężaru (punkt 1 czekał na dwa treningi) i usuwa wybór liczonych serii z ADR 020.

## Kontekst

Właściciel poprosił, żeby przemyśleć „Które serie liczyć” i domyślnie podpowiadać większy ciężar po trzech seriach u górnej granicy (#638).

## Decyzja

1. Trzy serie robocze u góry zakresu powtórzeń w jednym treningu wystarczą do większego ciężaru, także w tempie „Tylko pewne”. Gdy w planie jest mniej serii, wystarczą wszystkie zaplanowane.
2. Mniejsza liczba serii nadal wymaga dwóch treningów. Następny krok nadal musi zostawiać dolną granicę zakresu w zasięgu.
3. Serie robocze to te z największym ciężarem treningu. „Które serie liczyć” znika: przy „Wszystkie serie” rozgrzewka tylko blokowała podpowiedź. Zapisany wybór jest pomijany.
4. Pozostałe podpowiedzi działają według ADR 114.

## Rozważone alternatywy

- Liczenie wszystkich serii i oznaczanie rozgrzewki przez użytkownika: czeka na serie rozgrzewkowe (#587).
- Ta reguła tylko w tempie „Częściej”: właściciel chce jej domyślnie.

## Konsekwencje

- Większy ciężar pojawia się o trening wcześniej. Po wyjątkowo dobrym dniu może przyjść za szybko; dwa słabsze treningi prowadzą wtedy z powrotem, jak dotąd.
- Zainstalowane wersje apki mają starą regułę do czasu aktualizacji.
- **Zabezpieczenie:** `shared/parity/progression.json` w obu zestawach parytetu.
