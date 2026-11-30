# Workspace Instructions

- After completing every prompt that modifies files in this repository, commit all changes with a clear commit message and push them to the remote repository (`git add -A && git commit -m "..." && git push`).
- Always use **Conventional Commits** for commit messages (e.g., `feat(scope): ...`, `fix(scope): ...`, `chore: ...`, `docs: ...`, `refactor: ...`, with `!` or `BREAKING CHANGE:` for breaking changes) so automated semantic versioning updates accurately.
- Before committing, ensure `npm run build` passes cleanly when code or config files were changed.
