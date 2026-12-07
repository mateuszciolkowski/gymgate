---
name: evolve-repo
description: Use when the user wants to change how the repository's agent layer is set up - add or drop a piece (entity docs, doc guard, ratchet, knowledge, CI, ...), a platform (GitHub, GitLab), a component, a CI item, an agent adapter, guards, the knowledge layer or product docs - or mentions .ai/blueprint.json, regenerating, or files ending in .new.
---

# Evolve repo

The agent layer (`AGENTS.md`, `CLAUDE.md`, `.ai/`, `.claude/`, CI files, templates) is generated from `.ai/blueprint.json`. You change the setup by editing the blueprint and regenerating, never by hand-writing generated files. `.ai/manifest.json` holds the hash of every generated file; the generator never overwrites a file someone edited, it writes `<file>.new` next to it and reports `conflict`.

**Seed-once files** hold knowledge that skills and people write: `docs/adr/README.md`, `docs/lessons/README.md`, `docs/areas/README.md`, `docs/open-questions.md`, `PRODUCT.md`. The generator creates them when missing and never touches them again (`seed` in the manifest, `unchanged` in the plan). Blueprint changes to their content (new `openQuestions`, `product` scope, non-goals, look and feel) are therefore not rendered; you carry them over in step 5.

This skill asks the user only for: **approval of the plan**, **a choice for each conflict**, and **approval to delete orphans** (when there are any). An instruction given before the user saw the plan ("just do it", "don't bother me") is not approval. Everything else runs on autopilot; never push.

## Generator

Below, `$GEN` stands for `node "<plugin-root>/generator/cli.mjs"`, where `<plugin-root>` is the absolute path of the mc-groundkeeper plugin that `/mc-groundkeeper:evolve` hands you (`CLAUDE_PLUGIN_ROOT` is not set in the shell). Write the literal path in every command (shell variables do not survive between tool calls). Check `[ -f "<plugin-root>/generator/cli.mjs" ]` first. If you have no plugin root or the check fails, change nothing: tell the user what you would put in `.ai/blueprint.json` and to run `/mc-groundkeeper:evolve <the change>`, then stop.

Exit codes: `0` ok, `1` invalid blueprint (message says why), `2` usage, `3` conflicts. With `--dry-run`, `3` is not a failure: it means the plan contains conflicts.

## Steps

`<draft>` below is `"$(git rev-parse --absolute-git-dir)/blueprint.draft.json"` (inside the git dir, never committed); write the expression out in every command.

1. **Edit a copy, not the blueprint:** `cp .ai/blueprint.json <draft>`, then edit `<draft>` for exactly what the user asked (e.g. `"platforms": ["github", "gitlab"]`). Change nothing else. Adding a piece: add it to `pieces` (no `pieces` key means the repo already has every piece); its agent-written parts (for `entity-docs`: table docs and the sync test) follow `<plugin-root>/skills/setup/references/pieces.md` after step 4. Validate: `$GEN validate --blueprint <draft>`. `.ai/blueprint.json` stays untouched until the plan is approved; if the user declines, delete `<draft>` and nothing has changed.
2. **Dry run:** `$GEN generate --blueprint <draft> --target . --dry-run`. Writes nothing; prints one line per file: `create`, `update`, `unchanged`, `conflict`, `orphan` or `skipped`.
3. **Show the plan and stop.** Show `diff -u .ai/blueprint.json <draft>`, then every line except `unchanged`, grouped by action. Explain each `conflict` (a file someone edited would change), `orphan` (the generator no longer produces it; it is not deleted) and `skipped`:
   - `skipped <path> (existing CODEOWNERS at <x>)`: the host reads only one CODEOWNERS file and the repo already has `<x>`. Render ours with `$GEN generate --blueprint <draft> --target "$(mktemp -d)"` and show, as part of the plan, the diff that appends its rules (the agent-layer owner block) to the end of `<x>`.
   - New open questions or product changes in the blueprint diff: say how step 5 adds them to the seed-once files.

   End with `Reply "apply" and I will apply it.` Then end your turn.
4. **After approval, apply:** `cp <draft> .ai/blueprint.json && rm <draft>`, then run the dry-run command with `--blueprint .ai/blueprint.json` and without `--dry-run`. Apply the CODEOWNERS diff from the plan. Exit `3` means conflicts: the file keeps its content, the generated version is in `<file>.new`.
5. **Seed-once content:** add each new blueprint open question to `docs/open-questions.md` as `capture-decision` describes, with the next unused `OQ-<n>` in that file (never the blueprint's position, which may already be taken). Apply product changes to `PRODUCT.md` as an edit, keeping every existing line that still holds.
6. **Conflicts: never resolve them on your own.** For each `<file>.new`: show `diff -u <file> <file>.new`, say what the hand edit was and what the generator adds, and offer the choices: (a) take the generated version (`mv <file>.new <file>`), (b) keep the file as is (`rm <file>.new`), (c) merge both by hand (you write the merge, then `rm <file>.new`). Wait for the answer. For (b), add the path to `custom.keep` in the blueprint: the generator then reports it as `skipped` and never proposes it again. After (c) the file stays outside the manifest and shows as `conflict` on every later regeneration, unless it is kept the same way.
   - **A seed-once file never gets (a).** Its `.new` appears only when the file existed before the generator; replacing it would delete indexes, open questions or product rules. Offer only (b) keep or (c) merge, where the merge keeps every existing line. It does not conflict again afterwards.
7. **Orphans:** delete only the ones the user approves.
8. **Verify:** run the gate named under Commands in `AGENTS.md` (`make check`, at least `make guard`); it must pass. `git status --short` must show only `.ai/blueprint.json`, `.ai/manifest.json`, generated files and resolved conflicts.
9. **Commit** `chore(ai): <what changed>` with the blueprint, manifest and generated files. Leave no `*.new` and no `<draft>` behind. Do not push.

## Rationalizations

| Thought | Reality |
|---|---|
| "The user said don't ask, so I apply directly" | Said before they saw the plan. The plan is the one approval this skill needs. |
| "The conflict is obvious, I'll merge it myself" | The hand edit was someone's decision. Show the diff and let them choose. |
| "Faster to write the new CI files by hand" | Hand-written files are not in the manifest; the next regeneration conflicts with them. |
| "I'll tidy other blueprint fields while I'm here" | Only what was asked. Other changes go through their own plan. |

## Red flags: stop

- Running `generate` without `--dry-run`, or changing `.ai/blueprint.json`, before the user replied to the plan.
- Offering "take the generated version" for a seed-once file.
- Deleting or overwriting a `*.new`, or the file next to it, without the user's choice.
- Editing a generated file directly instead of the blueprint.
