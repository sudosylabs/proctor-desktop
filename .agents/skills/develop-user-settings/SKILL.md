---
name: develop-user-settings
description: Design, implement, or review Proctor Desktop User Settings JSONC, static registry declarations, Account/Settings editing, effective configuration, Attempt Configuration, preferences, constraints, conflicts, caches, schemas, or settings projections. Use before changing any user setting or settings-related interface.
---

# Develop user settings

Keep portable user intent, presentation state, authoritative constraints and the frozen Attempt Configuration behind distinct seams.

## Rules

These are followed exactly. If one seems wrong for a change, stop and ask.

1. **One server-authoritative document:** the User Settings Document is one bounded JSONC
   document per Principal with an opaque revision. The virtual `settings.json` is neither a
   host file nor a workspace resource, and users never edit it directly.
2. **Only the packaged registry makes a setting effective.** Unknown keys stay inactive,
   prohibited keys never resolve, and remote content cannot register behaviour.
3. **Settings never grant.** They personalize presentation and editor behaviour only; they
   never authorize, configure security, browser or execution, or take precedence from
   workspace or restored state.
4. **Editing lives in AuthenticatedWindow,** on a Session-bound page. Candidate preload has
   no settings source, cache, draft or mutation.
5. **Attempt Configuration is frozen by the server.** Re-entry applies the exact stored
   object, never current User Settings. Stronger live platform, accessibility or safety
   constraints may narrow the effective result without changing the frozen object.
6. **Writes are conditional:** expected revision plus idempotency key; no last-write-wins,
   no offline queue, and the protected cache never becomes authority or falls back to
   plaintext.
7. **No settings values, sources or conflicts in diagnostics.**

## Guidance

Defaults built from the accepted design. When a better approach fits, propose it
rather than following this blindly.

### Classify the value

Classify a value as portable user preference, device preference, composition
restoration, Attempt presentation, Exam configuration, security/browser/
execution policy, or authoritative product state. Only the first two belong in
the settings registry. Use `adapt-vscode` before
adopting a VS Code key/implementation. The step is complete when one authority,
scope, window set, and candidate treatment are explicit.

For Attempt Configuration models, hashes, approved IDs or re-entry, load the
configuration contract.


### Declare one packaged setting

Add one immutable typed declaration through the owning capability and literal
settings manifest. Declare identifier, schema/default, bounds/normalization,
portable/device scope, domain, window applicability, candidate treatment,
activation, language override, fallback, lifecycle, and localized
editor metadata.

Choose `eligible`, `policyConstrained`, `nonCandidateOnly`, or `prohibited`.
Preserve unknown keys without activating them and diagnose prohibited keys.
Keep credentials, paths, commands, executable/network/browser/security policy,
extensions, formatters, file associations, autosave semantics, and injected
visual content outside settings.

The step is complete when schema, Account/Settings catalog, rejection catalog,
and registry fingerprint derive from one owner. Use `develop-toolchain` when
changing generation.


### Resolve through the deep interface

Apply packaged default, one user/device value, applicable language override,
window constraints, authenticated Exam/security constraints, platform/
accessibility requirements, then packaged safety. Return typed immutable values
and bounded provenance. Workspace content, restoration, context keys, renderer
state, and remote schema never enter precedence; settings never grant.

The step is complete when callers need no JSONC parsing, policy object, storage
target, or arbitrary string-key lookup.


### Derive and freeze Attempt Configuration

At initial join derive only the closed candidate-safe subset: theme/high
contrast, bounded zoom/font/line height, reduced motion, screen-reader/
announcement mode, cursor, and approved Candidate command/keybinding IDs. Include
exact manifest SHA-256, registry FNV, build/target and User Settings revision
provenance. Approved keybindings are catalog IDs associated with selected
Candidate-safe command IDs, never raw chords. Preserve pixel line-height units.

Submit it for server validation/freeze on the Attempt. Re-entry applies the
exact stored object, never current User Settings. Hash the complete candidate
object and preserve original provenance; a later verified build may re-enter
when its admitted manifest reproduces that object. Stronger current platform,
accessibility, or safety constraints may narrow only the effective projection.
Candidate preload receives no source/cache/draft/mutation interface.

The step is complete when restart/rejoin cannot change candidate behavior by
editing settings and unknown/unsupported fields cannot silently activate.


### Edit and persist safely

Edit through the Settings Account page: its tabs come from `SETTINGS_MANIFEST`
through the settings presentation model, and each control
writes one key through `SettingsDraft`. A new user-facing setting needs a
manifest declaration and a presentation row, not a JSON editor. Users never edit
`settings.json`; object settings stay without UI.

The page autosaves about 400 ms after a change, committing the whole bounded
source with the acknowledged revision and an idempotency key. On conflict adopt
the newer settings and reapply pending changes; retry an ambiguous outcome once;
on failure show Not saved with a Try again toast. Reset removes the key.
Server-unavailable state is read-only with no offline queue. Cache only
acknowledged source in protected Principal-bound storage.

The step is complete when failure, conflict, sign-out, and unknown completion
keep pending changes and never guess authority or cross Principals.


### Place and present

Keep the registry, JSONC grammar, resolution, inspection, schema inputs and
immutable projections in `src/shared/settings`. Keep the coordinator, network
and protected-cache adapters in `src/main/settings`. Put the page in
`src/windows/authenticated/account/settings` and the window presentation in
`src/windows/authenticated/settings`, both selected from the AuthenticatedWindow
manifest. `window.theme` picks Proctor Light/Dark for
LaunchWindow and AuthenticatedWindow; `workbench.colorTheme` is the editor theme
for CandidateWindow only.

Use `design-ui` and `build-ui` for the page and
preview. The step is complete when imports, process APIs, Session binding,
preload, and manifest express the accepted ownership.


### Verify

Test registry/generated parity, parser bounds/fuzzing, unknown/prohibited keys,
precedence, conditional writes, ambiguity/conflict, cache isolation,
Attempt Configuration closed schema/freeze/rejoin, and Candidate preload
exclusion. Exercise the Account/Settings page for keyboard/focus, loading,
invalid, autosave, conflict, ambiguous, failure, Reset, Find, unavailable, themes, reduced motion, high contrast, and 200%
zoom. Keep values/source/conflicts out of diagnostics.

The work is complete when authority, artifacts, effective values, candidate
behavior, presentation, and tests agree through the same small interfaces.
