# Development environment

Use the Node version in `.nvmrc` and the npm version in `package.json`. Install
the locked graph with `npm ci`, then use `npm run setup` to explicitly prepare
the pinned Electron distribution. Installation does not format source, install
Git hooks, change Git preferences, or build native code.

Run `npm run doctor` to inspect prerequisites. If npm refuses an incompatible
runtime before launching the script, run `node scripts/doctor.ts` directly.
The doctor only reads local state and queries installed tools; it does not
download Electron or install a Rust toolchain. Native builds additionally need
the components in `rust-toolchain.toml` and platform compiler tools.

## Editing and verification

Accept the workspace TypeScript SDK when the editor prompts. The root
`tsconfig.json` is an editor discovery index; each referenced runtime remains
an independent no-emit compiler check. It is not a `tsc --build` graph and does
not introduce declaration boundaries or Node globals into browser projects.

`npm run check` runs types, correctness lint, formatting verification, repository
controls, licenses and all Node suites. `npm run check:all` additionally runs
real Electron and native verification. Linux Electron tests need a graphical
session or `xvfb-run`. These commands provide development-runtime evidence, not
packaged platform certification. Use `node scripts/test.ts --help` for focused
suites; each suite builds its own prerequisites and rejects empty selections.

## Formatting and lint ownership

TypeScript and JavaScript are formatted by TypeScript's own formatter with the
settings in `tsfmt.json`, as VS Code formats its code: it fixes spacing and
indentation but never wraps or joins lines, so the author chooses line breaks.
Prettier formats CSS, JSON, Markdown and YAML. `npm run format:check` is
read-only and `npm run format` writes the changes. The generated
`.prettierignore` lists code copied from VS Code (known by its folder or header)
and generated outputs; both keep their own bytes. Run `npm run generate` when
either changes.

Lint holds Proctor code to VS Code's shape: braces on every `if`, a blank line
between class members, before a closing `return` and around multi-line
statements, and private members written with the `private` keyword.

Correctness lint covers source, tests and tooling. Proctor-authored TypeScript
also receives type-aware promise checks. Transferred implementations retain an
upstream-compatible syntax/lifecycle profile, not an exemption from lint.
Applicable upstream lint directives are interpreted only inside manifest-owned
files, with source locations preserved; directives for uninstalled upstream
product rules are inert. Their original bytes remain digest-checked. Upstream
test fixtures deliberately exercise constant truth tables and unusual control
flow; Proctor's stricter authoring rules do not rewrite those test contracts.

Node's test runner owns top-level registration promises, which are explicitly
discarded with `void`; asynchronous assertions and cleanup remain awaited.
Lint's optional `--fix` command only writes handwritten, non-transferred files
and rechecks the actual disk contents afterward.

## Optional commit check

`npm run hooks:enable` opts this checkout into the tracked check-only hook.
It refuses to replace another configured hook. `npm run hooks:disable` removes
only that local opt-in. Nothing enables hooks during dependency installation.

The hook reads staged bytes, checks hygiene, formatting and syntax-level lint,
and never rewrites files or changes staging. Tooling/configuration must match
between the index and working copy so the executed policy is unambiguous.
Type-aware analysis and the complete test suite belong to `npm run check` and
CI, not to a misleading mixture of staged source and unstaged dependency types.

A second tracked hook, `.githooks/pre-push`, does nothing by default. In a
checkout with hooks enabled, `git config proctor.prePush full` makes it run the
complete `npm run check` before each push; unset the key to turn it off. CI runs
the same check either way.

## Real-server identity development

`npm run dev -- --allow-http-loopback` builds the native identity adapter and
opens LaunchWindow with real ping, discovery and authentication requests. Omit
`--allow-http-loopback` for HTTPS-only operation. HTTP is limited to loopback,
and cannot enter a production Candidate Attempt. Use `--release` and `--build-id`
when the Institution build catalog requires specific selectors; `npm run dev --
--help` describes their defaults. The server must advertise a compatible Desktop
Authorization protocol and a matching canonical public origin.

This entrypoint uses a separate Proctor Development application data directory.
A single-instance lock protects its rotating credentials; another launch focuses
the existing window.
Native non-exportable key custody and OS-encrypted refresh storage are mandatory.
`npm run preview:launch` remains a visual fixture with sample responses and cannot
prove server sign-in. `npm run test:desktop-identity` builds and exercises actual
native signing, encrypted storage and the sandboxed window transition against
isolated contract responses. Run that gate on each supported target; macOS results
do not establish Windows or signed-package conformance.
