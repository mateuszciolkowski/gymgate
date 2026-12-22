@AGENTS.md

## Claude Code

- Hooks (`.claude/settings.json`, scripts in `.ai/hooks/`): session orientation at start; push, PR creation and merge to `dev` pass, anything aimed at `main` asks first; hook bypasses are denied; `git commit` is blocked on doc debt; editing a file injects its knowledge entries; stopping is blocked while doc debt is uncommitted; a commit that changes only one client is blocked unless it carries `Only-PWA:` or `Only-app:`; `backup-guard` backs up the shared dev+prod database before a merge with a migration or a migrate/seed/reset command and blocks it when the backup fails (test: `bash .claude/hooks/backup-guard.test.sh`).
- Skills (`.claude/skills/`): audit-repo, capture-decision, capture-lesson, database-docs, evolve-repo, finish-task, impeccable (design work), processes. Editing a file listed under `code:` of a process injects a reminder to update `docs/processes/<id>/`.
