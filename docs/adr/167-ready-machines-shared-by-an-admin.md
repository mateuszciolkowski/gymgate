---
paths: [frontend/src/features/machines/ReadyMachines.tsx, mobile/src/features/machines/ReadyMachines.tsx, frontend/src/features/admin/Machines.tsx, backend/src/modules/gym-machine/**, backend/src/modules/admin/adminMachine*, frontend/src/utils/myMachines.ts, mobile/src/domain/myMachines.ts, shared/parity/myMachines.json]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-31
---

# ADR 167 — Ready Machines: an Admin Shares a User's Machine with Everybody

Carries out point 8 of [ADR 165](165-my-machines.md).

## Context

Naming and photographing machines is work each user repeats at the same gym. The owner wants users to add their own machines and an admin to make some of them available to everybody, who then pick a ready one or add their own. At the start there will be only a few.

## Decision

1. **The admin makes a copy** (`shared_machines`): name, photo, what it is for. It does not say who added it, and it stays when the author changes or deletes theirs. The panel shows the machines without the person, only those at shared gyms.
2. **The admin decides, the user is not asked to share.** The photo screen says an admin may do it and asks for a picture without people. Photos added before ADR 165, promised to be private, are never offered.
3. **Picking takes one tap** in "Na której maszynie?" and in the window of a machine without a photo. The machine becomes the user's own: they can rename it and change the photo.
4. **A gym with one machine keeps one.** The first ready machine picked names the ordinary one. When there are results here already, one question comes first: "Czy „…” to maszyna, na której ćwiczysz tu do tej pory?".
5. **Other branches of the chain are only a suggestion**, listed apart with the name of the branch.
6. **Nothing shows when there is nothing to pick,** also offline.
7. **The user's name and photo are never replaced** by a later change of the ready machine. Removing it takes its photo away from everybody, because a wrong photo is the likely reason; names and results stay.
8. Weights are never shared.

## Alternatives considered

- Marking the user's row as public: a rename, a deleted photo or a deleted account would change what others see.
- Sending ready machines with the sync: every phone would store photos from gyms it never visits.
- Merging the same machine added by two people automatically: names say too little; the admin sees both and shares one.

## Consequences

- Picking needs the network; a picked machine works offline.
- A machine whose only exercise is private, or an old row that does not say what it is for, cannot be shared.
- The server returns gyms whose name begins with the same word, and the clients keep those of one chain, so the list of chains stays in one place.
- The privacy policy (1.11) says an admin sees names and photos of machines and may share them.
- **Guardrail:** `myMachines.json` (`ready`), `adminMachine.itest.ts`, `machineUi.test.tsx`, `MyMachinesScreen.test.tsx`, `machines.test.tsx`, `adminPanel.test.tsx`.

---

<!-- PL -->

# ADR 167 — Gotowe maszyny: administrator udostępnia maszynę użytkownika wszystkim

Wykonuje punkt 8 z [ADR 165](165-my-machines.md).

## Kontekst

Nazywanie i fotografowanie maszyn każdy użytkownik powtarza na tej samej siłowni. Właściciel chce, żeby użytkownicy dodawali swoje maszyny, a administrator udostępniał niektóre wszystkim; każdy wybiera wtedy gotową albo dodaje swoją. Na początku będzie ich mało.

## Decyzja

1. **Administrator robi kopię** (`shared_machines`): nazwa, zdjęcie, do czego jest. Nie mówi, kto ją dodał, i zostaje, gdy autor zmieni albo usunie swoją. Panel pokazuje maszyny bez osoby, tylko te na wspólnych siłowniach.
2. **Decyduje administrator, użytkownik nie jest pytany o udostępnienie.** Ekran zdjęcia mówi, że administrator może to zrobić, i prosi o zdjęcie bez ludzi. Zdjęcia dodane przed ADR 165, obiecane jako prywatne, nigdy nie są pokazywane do udostępnienia.
3. **Wybór to jedno dotknięcie** w „Na której maszynie?” i w oknie maszyny bez zdjęcia. Maszyna staje się własną maszyną użytkownika: może zmienić jej nazwę i zdjęcie.
4. **Siłownia z jedną maszyną nadal ma jedną.** Pierwsza wybrana gotowa maszyna nazywa zwykłą. Gdy są tu już wyniki, najpierw pada jedno pytanie: „Czy „…” to maszyna, na której ćwiczysz tu do tej pory?”.
5. **Inne kluby sieci to tylko propozycja,** wymieniona osobno, z nazwą klubu.
6. **Gdy nie ma z czego wybrać, nic się nie pokazuje,** także bez internetu.
7. **Nazwa i zdjęcie użytkownika nigdy nie są podmieniane** przez późniejszą zmianę gotowej maszyny. Usunięcie jej zabiera zdjęcie wszystkim, bo powodem jest najpewniej złe zdjęcie; nazwy i wyniki zostają.
8. Ciężary nigdy nie są udostępniane.

## Rozważone alternatywy

- Oznaczenie wiersza użytkownika jako publicznego: zmiana nazwy, usunięte zdjęcie albo konto zmieniałyby to, co widzą inni.
- Wysyłanie gotowych maszyn w synchronizacji: każdy telefon trzymałby zdjęcia z siłowni, na których nigdy nie był.
- Automatyczne łączenie tej samej maszyny dodanej przez dwie osoby: nazwy mówią za mało; administrator widzi obie i udostępnia jedną.

## Konsekwencje

- Wybór wymaga internetu; wybrana maszyna działa offline.
- Nie da się udostępnić maszyny, której jedyne ćwiczenie jest prywatne, ani starego wiersza, który nie mówi, do czego jest.
- Serwer zwraca siłownie o nazwie zaczynającej się od tego samego słowa, a klienci zostawiają te z jednej sieci, więc lista sieci jest w jednym miejscu.
- Polityka prywatności (1.11) mówi, że administrator widzi nazwy i zdjęcia maszyn i może je udostępnić.
- **Zabezpieczenie:** `myMachines.json` (`ready`), `adminMachine.itest.ts`, `machineUi.test.tsx`, `MyMachinesScreen.test.tsx`, `machines.test.tsx`, `adminPanel.test.tsx`.
