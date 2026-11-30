---
name: code-review
description: Review Proctor Desktop branch, commit, or working-tree changes for correctness, ownership, lifecycle, security, accessibility, and verification evidence. Use when asked to review code or a pull request, or to check a change against the repository's rules before handoff.
---

# Code review

A review finds what would hurt candidates, institutions or the next developer,
and says so with evidence.

## Rules

1. **Fix the scope first.** Establish the comparison point (merge base, commit
   or working tree) and read status, log and diff, including untracked files.
   An empty diff may mean uncommitted work. Respect read-only requests.
2. **Existing code is not precedent** for lowering a rule. A rule in a skill
   holds even where older code breaks it.
3. **Every finding has evidence:** severity, exact location, the trigger, the
   consequence, and the rule or behaviour it breaks. No finding without a
   concrete failure or rule.
4. **Rank by harm:** correctness, security and data loss before style.
   Separate required findings from optional notes.
5. **Say what was not verified.** A clean review states its scope and every
   check or platform it could not run.

## Guidance

Load the skills for the areas the change touches (`write-proctor-code`,
`design-ui`, `build-ui`, `develop-workbench`, the domain skills,
`develop-toolchain`). Then answer, for every changed class, service or task; a
"no" is a finding unless the change explains why:

| Question | What a good answer looks like |
|---|---|
| Is each file in the folder of the process that runs it? | `src/main`, `src/preload`, `src/windows`, `src/shared`, or `src/vs` for VS Code code |
| Who owns each piece of state, exactly once? | A service, feature or process owner; never module-level mutable state |
| Which process boundary does it cross, and does the owner validate the input? | Main validates and authorizes; the renderer only presents |
| Do services arrive through decorated constructors? | `@IService` parameters and `createInstance`, never by hand |
| How is it disposed, including after an `await`? | `_register`, cancellation, a disposed check before touching state |
| Does a renderer interface expose Electron, Node or a native handle? | Never |
| Is text localized, and is it keyboard, screen-reader, zoom, high-contrast and reduced-motion safe? | `defineMessage`, native semantics, visible focus |
| Is anything personal logged or reported? | Ids, reasons and timings only |
| If it came from VS Code, does it say so? | In `src/vs`, or an "Adapted from microsoft/vscode" header |

Passing lint, types and repository checks does not answer this table.

Confirm which tests, checks and platforms actually ran (`cross-platform-validation`
for platform claims). Reproduce an uncertain claim when you can. When reviewing a
fix, recheck the earlier findings and the callers and recovery paths around it.

## Example finding

> **Important** · `<file>:<line>` — the sign-in callback
> handler accepts a request whose `state` differs from the pending sign-in
> when the pending entry has expired, so a stale browser tab can complete a new
> sign-in. Breaks: the callback must match the exact pending state. Fix: reject
> any state that is not the current pending one.
