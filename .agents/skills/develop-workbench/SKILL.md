---
name: develop-workbench
description: Design, implement, or review Proctor Desktop LaunchWindow, AuthenticatedWindow, or CandidateWindow shell parts, destinations, WorkbenchItem/WorkbenchPane types, resolvers, navigation, contributions, commands, menus, keybindings, manifests, lifecycle, restoration, or secure window transitions. Use before changing a workbench mechanism or a user-visible feature in src/windows.
---

# Develop the workbench

Keep the three-window product intact and every durable domain behaviour behind its owning capability; the shell only presents.

## Rules

These are followed exactly. If one seems wrong for a change, stop and ask.

1. **Three windows, chosen by main:** LaunchWindow (signed out: server, readiness, sign-in),
   AuthenticatedWindow (activity, every authorized management area, account, settings) and
   CandidateWindow (one active secure Attempt). Main picks the window before the renderer
   starts; nothing in the renderer can change it.
2. **CandidateWindow exists only for active secure participation:** opening it closes
   AuthenticatedWindow; suspension or departure returns there; it is never restored
   directly after relaunch.
3. **Features enter through static manifests.** Every user-visible feature is registered in
   a literal Proctor manifest for its window. Remote data may pick among packaged
   capabilities but never registers code or chooses a module.
4. **One strict instantiation service per window;** classes that take services are created
   with `createInstance`.
5. **Preload exposes an explicit capability list for its window,** never generic IPC.
6. **Commands are rechecked at execution:** context keys control visibility and routing
   only; the owning capability authorizes when the command runs.
7. **Restored state is never authority,** and CandidateWindow state is never a restorable
   entry point.
8. **A feature never imports another feature;** share through a service, registry, command
   or context key.

## Guidance

Defaults built from the accepted design. When a better approach fits, propose it
rather than following this blindly.

### Choose the window and owner

Place behavior in exactly one window:

- LaunchWindow: signed-out server selection/readiness and start/cancel auth;
- AuthenticatedWindow: student activity, all authorized management areas, account,
  and settings;
- CandidateWindow: one active secure Attempt only.

Put shared shell mechanics in `src/windows/workbench`, one product feature in
its window's folder (`src/windows/<window>/<feature>`), cross-feature behaviour
behind a narrow workbench service, and adapter selection in the window's
composition root.
Keep credentials, authorization, policy, native facts, and protected data out of
renderers. The step is complete when one module owns the behavior behind one
small interface.


### Preserve the content seam

Use `WorkbenchItem`, `WorkbenchPane`, and a resolver for central content. Items
own identity/presentation/shell capabilities; panes own DOM lifecycle,
cancellable assignment, visibility/layout/focus, safe view state, and disposal.
The resolver acquires the model. Saving, synchronization, browser enforcement,
review, and submission remain in owning capabilities.

Use `develop-attempt-workspace` for
files, resources, durability, recovery, or merge UI. The step is complete when
the workbench can host/restore presentation without learning durable semantics.


### Register static interaction

Register Proctor-namespaced commands and project them through actions, menus,
keybindings, or quick input. Validate arguments and recheck the owning
privileged capability at execution. Context keys control visibility, enablement,
and routing only.

Register destination/item types statically. Remote self-context may populate
authorized instances in AuthenticatedWindow but never register code, choose a
module path, or grant an action. The step is complete when executable behavior
is reachable only through literal Proctor manifests.


### Own lifecycle and safe state

Choose the latest viable phase: `Starting`, `Ready`, `Restored`, or
`Eventually`. Keep early blockers on the reviewed allowlist and present
readiness, authentication, Attempt loading, and security as explicit gates.

Keep local state through `IStorageService`: declare each persisted key once in
`storedKeys.ts` with its scope (`device` or `person`), windows and validator;
anything else lasts as long as the window.
CandidateWindow is never a restorable application entrypoint. The step is
complete when cancellation/disposal are owned and restored state cannot become
authority.


### Preserve secure window transitions

Compose common, authenticated, and candidate allowlists explicitly. Candidate
always includes IDE Workspace and Exam Materials; the browser, server terminals,
port previews and the assistant activate only from trusted Attempt capability
and posture, and none of them exposes a local process.

Opening CandidateWindow closes AuthenticatedWindow. Pause keeps CandidateWindow
under a blocking overlay and gates interaction. Suspension gates first, protects
work, shows the overlay, destroys CandidateWindow, then opens
AuthenticatedWindow at the Attempt. Reallow is ready; only successful secure
join opens CandidateWindow. Relaunch begins through normal authentication and
never focuses/restores CandidateWindow directly.

The step is complete when event-before-refetch gating and every create/destroy/
focus transition have one privileged owner and testable order.


### Verify

Test through owning interfaces: item resolution/cancellation, pane lifecycle,
static contribution activation, command authorization, restoration failure,
focus/accessibility, three-window exclusion, pause/suspension/rejoin order, and
cleanup. Review literal imports, preload allowlists, sensitive storage/logging,
mandatory Candidate IDE dependencies, and exclusion of agent/developer code.

The work is complete when implementation, manifests and tests describe the same
observable product.
