# Project Rules

- **Minimize tokens:** Read only the specific files and line ranges needed. Avoid broad searches or reading unrelated files.
- **No unprompted commands:** Do not run builds, tests, installs, or shell commands unless explicitly asked.
- **Direct edits:** Apply code changes directly, then return a brief summary of what changed.
- **Ignore build/vendor paths:** Never read, search, edit, or reference `node_modules/`, `dist/`, or `package-lock.json`.
- **Project:** Pure TypeScript deskpet (`src/core/`, `src/pets/`, browser-only `src/simulator/`).
