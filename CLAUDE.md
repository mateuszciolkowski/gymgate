@AGENTS.md

## Claude Code

- Hooks (`.claude/settings.json`, scripts in `.ai/hooks/`): session orientation at start; push and PR/MR creation ask first; hook bypasses are denied; `git commit` is blocked on doc debt; editing a file injects its knowledge entries; stopping is blocked while doc debt is uncommitted; a commit that changes only one client is blocked unless it carries `Only-PWA:` or `Only-app:`.
- Skills (`.claude/skills/`): audit-repo, capture-decision, capture-lesson, database-docs, evolve-repo, finish-task, processes. Editing a file listed under `code:` of a process injects a reminder to update `docs/processes/<id>/`.
