# Build and repository controls

Dependencies, compilation, generated artifacts, packaging, CI, and releases are
owned by
[`develop-toolchain`](../.agents/skills/develop-toolchain/SKILL.md). Policy
schemas, generators, and enforcement exceptions are described in
[`repository-enforcement`](../docs/architecture/repository-enforcement.md).

- Repository controls live in `build/checks/` and run with
  `node build/checks/main.ts`; select one with `--check <id>`. Their data lives in
  `build/policies/` and is validated by `build/policies/schemas/`.
- Generated files come from `build/generators/`; refresh them with
  `npm run generate` and commit the output with the change that caused it.
- Custom lint rules live in `build/lint/rules.ts` and are wired in
  `eslint.config.mjs`. A new rule ships with valid and invalid cases in
  `test/checks/developerTooling.test.ts`.
- TypeScript projects follow where code runs: `src/tsconfig.json` for the
  renderer world (DOM, no Node), `src/tsconfig.node.json` for main and preload
  (Node, no DOM), the same split for tests under `test/`, and
  `build/tsconfig.json` for the build, scripts and check tests, which Node runs
  by type stripping. Shared code is checked in both worlds. A new file needs no
  config change: the projects take folders and follow imports.
- Test bundles are described in `build/lib/testSuites.ts` and built by the
  scripts in `build/tests/`.
- Use Node from `.nvmrc`; `npm run doctor` reports what the machine has.
- A tooling change that alters what the staged-file hook reads must be staged with
  its working copy; see `scripts/staged.ts`.

- `npm run tasks` prints the grouped script index from `build/tasks.ts`. Adding
  or removing an npm script requires the matching entry there; a check test
  fails on any mismatch.
