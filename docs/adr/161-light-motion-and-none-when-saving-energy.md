---
paths: [frontend/src/utils/motion.ts, frontend/src/utils/calm.ts, frontend/src/index.css, frontend/src/components/ui/Modal.tsx, mobile/src/ui/motion.tsx, mobile/src/ui/still.ts]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-30
---

# ADR 161 — Light Motion, and None When the Phone Saves Energy

Adds to [ADR 138](138-motion-says-what-changed.md).

## Context

The owner wants the animations to be smooth on an iPhone, and none at all rather than a slow app when the phone saves energy. Safari does not play every animation on the compositor: `linear()` never ([WebKit 281429](https://bugs.webkit.org/show_bug.cgi?id=281429)), and curves going outside 0–1 only since threaded animations ([WebKit 250970](https://bugs.webkit.org/show_bug.cgi?id=250970)). Our springs used both, and windows faded in over a blur of the whole screen.

## Decision

1. **Every curve in the PWA stays within 0–1.** An overshoot is a frame of its own, only where it can be seen: a tick, a badge, the mark of the bottom bar.
2. **No background blur in the PWA.** The bars are 92% opaque, so it was hardly visible, and it was computed on every scroll. Windows darken the screen a little more instead.
3. **The PWA counts frames** at the start, on return to the app and once a minute. A page is not told about Low Power Mode, but Safari then draws 30 frames a second. When even the quicker quarter of the frames is that slow, animations are off; at a normal rate they come back. The last state is kept on the device for the next start.
4. **The app asks the system** (`expo-battery`) and changes at once.
5. Loading circles still turn, so waiting does not look like a crash.

## Alternatives considered

- A switch in the settings: one more thing to know about, and the phone has its own ("Low Power Mode", "Reduce Motion").
- Fewer animations for everybody: the owner likes them.

## Consequences

- A phone that is overloaded for other reasons also gets no animations, on purpose.
- The app needs a new native build; an older build behaves as before.
- **Guardrail:** `calm.test.ts` and `motion.test.tsx` (PWA, also reads the styles), `still.test.tsx` (app).

---

<!-- PL -->

# ADR 161 — Lekki ruch, a przy oszczędzaniu energii żaden

Uzupełnia [ADR 138](138-motion-says-what-changed.md).

## Kontekst

Właściciel chce płynnych animacji na iPhonie, a gdy telefon oszczędza energię, woli ich brak niż wolną aplikację. Safari nie każdą animację odtwarza na karcie graficznej: `linear()` nigdy ([WebKit 281429](https://bugs.webkit.org/show_bug.cgi?id=281429)), a krzywe wychodzące poza 0–1 dopiero od animacji w osobnym wątku ([WebKit 250970](https://bugs.webkit.org/show_bug.cgi?id=250970)). Nasze sprężyny używały obu, a okna pojawiały się na rozmyciu całego ekranu.

## Decyzja

1. **Każda krzywa w PWA mieści się w 0–1.** Przeskok jest osobną klatką i tylko tam, gdzie go widać: ptaszek, odznaka, znacznik dolnego paska.
2. **PWA nie rozmywa tła.** Paski są w 92% nieprzezroczyste, więc prawie nie było go widać, a liczyło się przy każdym przewinięciu. Okna zamiast tego trochę mocniej przyciemniają ekran.
3. **PWA liczy klatki** na starcie, po powrocie do aplikacji i co minutę. Strona nie dostaje informacji o trybie niskiego zużycia energii, ale Safari rysuje wtedy 30 klatek na sekundę. Gdy nawet szybsza ćwiartka klatek jest tak wolna, animacji nie ma; przy zwykłym tempie wracają. Ostatni stan zostaje na urządzeniu do następnego startu.
4. **Apka pyta system** (`expo-battery`) i zmienia się od razu.
5. Kółka ładowania nadal się kręcą, żeby czekanie nie wyglądało na zawieszenie.

## Rozważone alternatywy

- Przełącznik w ustawieniach: kolejna rzecz do poznania, a telefon ma własne („Tryb niskiego zużycia energii”, „Redukcja ruchu”).
- Mniej animacji dla wszystkich: właściciel je lubi.

## Konsekwencje

- Telefon przeciążony z innego powodu też nie ma animacji i tak ma być.
- Apka wymaga nowego natywnego builda; starszy działa jak dotąd.
- **Zabezpieczenie:** `calm.test.ts` i `motion.test.tsx` (PWA, czyta też style), `still.test.tsx` (apka).
