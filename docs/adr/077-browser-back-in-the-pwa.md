---
paths: [frontend/src/utils/backStack.ts, frontend/src/hooks/useBackLayer.ts, frontend/src/hooks/useDialogBehavior.ts, frontend/src/hooks/useViewScroll.ts, frontend/src/components/app/AuthenticatedApp.tsx, frontend/src/components/ui/Modal.tsx]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-22
---

# ADR-077 – The Browser's Back Closes One Step in the PWA

## Context

The PWA keeps its screens in React state, without URLs. The audit of December 2026 measured that the browser's or phone's "back" left the app from any screen, also with a dialog open or a form half filled, and that a new screen opened at the scroll position of the previous one. The native app has a navigation stack and does not have either problem.

## Decision

1. Every open step registers a layer (`useBackLayer`) and owns one history entry: a tab other than Start, each level of a sub-screen, and each dialog. Back closes the top layer with that step's own "Wróć" or dismiss action, so a form with unsaved input still asks. On Start with nothing open, back leaves the app, like the native app on Android.
2. A step closed with a button removes its entry. "Forward" reopens nothing.
3. The address does not change; there are still no links to single screens.
4. Every dialog uses `useDialogBehavior`: focus goes in, Tab stays inside, Escape and back dismiss it, focus returns to the trigger.
5. A screen opened forward starts at its top; going back returns to the place it was left at (`useViewScroll`).

## Alternative considered

A router with a URL per screen would also give links and "forward", but it means rewriting how every screen gets its data and origin. It can still be added later. One extra history entry restored after each back is simpler, but browsers skip entries added without a tap, so a second back in a row would leave the app.

## Consequences

- A new sub-screen adds its case to `goBack` and `screenDepth` in `AuthenticatedApp`; a new dialog uses `Modal` or `useDialogBehavior`.
- **Guardrail:** `AuthenticatedApp.test.tsx` walks back step by step and checks the unsaved-input question; `dialogs.test.tsx` checks the dialogs that do not use `Modal`.

---

<!-- PL -->

# ADR-077 – „Wstecz” przeglądarki zamyka w PWA jeden krok

## Kontekst

PWA trzyma ekrany w stanie Reacta, bez adresów. Audyt z grudnia 2026 zmierzył, że „wstecz” przeglądarki albo telefonu wychodziło z aplikacji z każdego ekranu, także z otwartym oknem lub do połowy wypełnionym formularzem, a nowy ekran otwierał się w miejscu przewinięcia poprzedniego. Apka natywna ma stos nawigacji i nie ma żadnego z tych problemów.

## Decyzja

1. Każdy otwarty krok rejestruje warstwę (`useBackLayer`) i ma jeden wpis w historii: zakładka inna niż Start, każdy poziom podekranu i każde okno. „Wstecz” zamyka najwyższą warstwę jej własną akcją „Wróć” albo zamknięcia, więc formularz z niezapisanymi danymi nadal pyta. Na Starcie, gdy nic nie jest otwarte, „wstecz” wychodzi z aplikacji, tak jak w apce na Androidzie.
2. Krok zamknięty przyciskiem usuwa swój wpis. „Dalej” niczego nie otwiera ponownie.
3. Adres się nie zmienia; nadal nie ma linków do pojedynczych ekranów.
4. Każde okno używa `useDialogBehavior`: fokus wchodzi do środka, Tab w nim zostaje, Escape i „wstecz” je zamykają, fokus wraca do przycisku, który je otworzył.
5. Ekran otwarty do przodu zaczyna się od góry; powrót przywraca miejsce, w którym został zostawiony (`useViewScroll`).

## Rozważana alternatywa

Router z adresem dla każdego ekranu dałby też linki i „dalej”, ale oznacza przepisanie sposobu, w jaki każdy ekran dostaje dane i miejsce powrotu. Można go dodać później. Jeden dodatkowy wpis odtwarzany po każdym „wstecz” jest prostszy, ale przeglądarki pomijają wpisy dodane bez dotknięcia, więc drugie „wstecz” z rzędu wychodziłoby z aplikacji.

## Konsekwencje

- Nowy podekran dostaje swój przypadek w `goBack` i `screenDepth` w `AuthenticatedApp`; nowe okno używa `Modal` albo `useDialogBehavior`.
- **Zabezpieczenie:** `AuthenticatedApp.test.tsx` cofa się krok po kroku i sprawdza pytanie o niezapisane dane; `dialogs.test.tsx` sprawdza okna, które nie używają `Modal`.
