---
paths: [DESIGN.md, PRODUCT.md, mobile/PRODUCT.md, .impeccable/**, .claude/skills/impeccable/**, .claude/agents/impeccable-*.md]
owner: @mateuszciolkowski
---

# Design skill (impeccable)

## How it works

- Version 4.13.16 of [impeccable](https://impeccable.style) is installed for Claude Code in `.claude/skills/impeccable/`, with its helper agents in `.claude/agents/`. Useful here: `/impeccable critique`, `audit`, `polish`, `clarify`, `harden`, `adapt`, each with a screen or a file.
- It reads `PRODUCT.md` and `DESIGN.md`; for a file under `mobile/` it reads `mobile/PRODUCT.md` (platform `ios`) and the same `DESIGN.md`.
- `.impeccable/config.json` holds the settings: telemetry off, update check off, no automatic hook, and the exceptions for the crazy themes (ADR 032, 042).
- Scan by hand: `.claude/skills/impeccable/scripts/impeccable detect --changed` (or a path such as `frontend/src`). No output means nothing found.

## Fragile spots

- An accepted ADR and `DESIGN.md` win over the skill's advice. `bolder`, `overdrive`, `colorize` and a new visual world need the owner's request.
- The detector knows web code. A clean result for `mobile/src` says little; there use the tests and a phone.
- The first run on a machine downloads a 30 MB program to `~/.impeccable` and checks it against `scripts/engine-checksums.txt`. Without network the skill still works from its text files.
- The hook is off on purpose: it would run that program on every edit, and this repository already has several hooks. `/impeccable hooks on` turns it on.
- `/impeccable live` and `generate` do not work here: the owner did not want their 14,000-line browser script in the repository. Removed: `scripts/live-browser*.js`, `scripts/modern-screenshot.umd.js` and `.claude/agents/impeccable-manual-edit-applier.md`.
- Do not edit the files of the skill; an update replaces them. Put rules for GymGate in `DESIGN.md`.
- `.agent/skills/impeccable/` is a separate, older copy (4.1.1) for another tool. Claude Code does not read it.

## Where to look

- Update: `npx impeccable@<version> install -y --providers=claude --scope=project --no-hooks`, delete the `live` files listed above again (the installer brings them back), then `impeccable doctor` and the scan above.
- When the look changes, change `DESIGN.md` in the same branch.

---

<!-- PL -->

# Skill do projektowania (impeccable)

## Jak to działa

- [impeccable](https://impeccable.style) w wersji 4.13.16 jest zainstalowany dla Claude Code w `.claude/skills/impeccable/`, a jego agenci pomocniczy w `.claude/agents/`. Przydatne tutaj: `/impeccable critique`, `audit`, `polish`, `clarify`, `harden`, `adapt`, każde z nazwą ekranu albo pliku.
- Czyta `PRODUCT.md` i `DESIGN.md`; dla pliku z `mobile/` czyta `mobile/PRODUCT.md` (platforma `ios`) i ten sam `DESIGN.md`.
- `.impeccable/config.json` trzyma ustawienia: telemetria wyłączona, sprawdzanie aktualizacji wyłączone, bez automatycznego hooka, plus wyjątki dla motywów crazy (ADR 032, 042).
- Skan ręczny: `.claude/skills/impeccable/scripts/impeccable detect --changed` (albo ścieżka, na przykład `frontend/src`). Brak wyniku oznacza, że nic nie znalazł.

## Delikatne miejsca

- Przyjęty ADR i `DESIGN.md` wygrywają z radą skilla. `bolder`, `overdrive`, `colorize` i nowy świat wizualny wymagają prośby właściciela.
- Detektor zna kod webowy. Czysty wynik dla `mobile/src` mało znaczy; tam liczą się testy i telefon.
- Pierwsze uruchomienie na komputerze pobiera program 30 MB do `~/.impeccable` i sprawdza go z `scripts/engine-checksums.txt`. Bez sieci skill nadal działa ze swoich plików tekstowych.
- Hook jest wyłączony celowo: uruchamiałby ten program przy każdej edycji, a repo ma już kilka hooków. Włącza go `/impeccable hooks on`.
- `/impeccable live` i `generate` tu nie działają: właściciel nie chciał w repo ich skryptu przeglądarkowego na 14 000 linii. Usunięte: `scripts/live-browser*.js`, `scripts/modern-screenshot.umd.js` i `.claude/agents/impeccable-manual-edit-applier.md`.
- Nie edytuj plików skilla; aktualizacja je podmienia. Zasady GymGate wpisuj w `DESIGN.md`.
- `.agent/skills/impeccable/` to osobna, starsza kopia (4.1.1) dla innego narzędzia. Claude Code jej nie czyta.

## Gdzie szukać

- Aktualizacja: `npx impeccable@<version> install -y --providers=claude --scope=project --no-hooks`, ponowne usunięcie wymienionych wyżej plików `live` (instalator je przywraca), potem `impeccable doctor` i skan jak wyżej.
- Gdy zmienia się wygląd, zmień `DESIGN.md` w tej samej gałęzi.
