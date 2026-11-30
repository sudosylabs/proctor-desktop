---
name: develop-attempt-workspace
description: Design, implement, or review Proctor Desktop Attempt Workspace hierarchy, content, providers, URI projection, working state, save or revert, mutations, acknowledgements, recovery, caching, reconciliation, conflicts, capability state, Exam Resource reads, or submission readiness. Use before changing workspace files, file trees, working copies, remote persistence, protected local data, or VS Code filesystem integration.
---

# Develop Attempt Workspace

The Attempt Workspace is remote-first: the server holds the truth, the desktop holds a working overlay and protected recovery, and one deep module keeps them apart.

## Rules

These are followed exactly. If one seems wrong for a change, stop and ask.

1. **Identity is not a path.** A stable Workspace Entry Reference identifies an entry
   across rename and move. The case-sensitive POSIX-relative path is mutable and is
   never identity, authorization or a host path.
2. **Versions are opaque.** A Workspace Content Version is a provider token; it does not
   promise historical reads or one server revision per save.
3. **Only the server's acknowledgement is durable.** Provider completion, events, cache,
   recovery and a clean editor never mean "saved to server".
4. **Three states stay apart:** the authoritative snapshot, the Working Workspace Overlay,
   and protected local recovery and cache.
5. **Recovery is privileged.** Recovery Records use encrypted privileged storage and opaque
   ids; the renderer gets neither raw paths nor a generic filesystem.
6. **The VS Code filesystem provider is a projection,** never authority: URI possession,
   registration, connectivity, capabilities and context keys authorize nothing.
7. **Unacknowledged work stays protected** (conflicted, rejected, uncertain or revoked)
   until an acknowledged replacement or an explicit discard.
8. **Only acknowledged authoritative state at a Workspace Cursor can be submission-ready;**
   the workspace module never submits.
9. **Exam Resources are separate:** a read-only catalog that never enters the overlay or a
   submission.
10. **Workspace v1 only:** integer cursors, whole current-file reads, ordered refresh,
    idempotent results, and create-directory, create-file, replace-content, move/rename
    and delete. Anything else needs an explicit contract extension first.
11. **Code runs only on the server.** The renderer never gets a local process, shell or
    execution handle; terminals and previews are server streams relayed by main.

## Guidance

Defaults built from the accepted design. When a better approach fits, propose it
rather than following this blindly.

### Preserve the external seam

Keep mutable workspace behavior behind one attempt-scoped
`AttemptWorkspaceSession` with four operation families: observe immutable
projections, read current content, accept closed local changes, and
settle a precise Workspace View Generation. Keep disposal explicit.

Keep Exam Resources behind a separate read-only `ExamResourceCatalog`. Share
private content mechanics where useful without sharing mutation, overlay,
recovery, or submission semantics.

Keep mutation construction, idempotency keys, expected conditions, overlap
scheduling, Workspace Cursor reduction, overlay rebase, checkpoint timing,
cache policy, URI mapping, and provider-error translation inside the workspace
implementation. Keep text edit coordinates and transport DTOs out of the
external interface; text adapters publish immutable binary-safe content.

Pin the first production port to workspace v1: integer cursors, whole current-
file reads, ordered refresh, idempotent results, and create-directory,
create-file, replace-content, move/rename, and delete. Model atomic batch,
historical reads, range-backed models, server revert/conflict resolution,
journal mutation keys, and per-entry server capabilities only after an explicit
contract extension.

The step is complete when deleting the module would force these rules back into
multiple callers and tests can exercise them through the same interface.


### Model identity and working state

Use stable Workspace Entry References and mutable case-sensitive POSIX-relative
Workspace Paths. Use opaque Workspace Content Versions without assuming a
server File Revision is created per save. Keep host paths and symbolic links out
of the workspace contract.

Project authoritative snapshot plus Working Workspace Overlay. Keep content
relation, remote mutation, recovery protection, availability, and access as
independent facts. Derive user-facing state from their combination. Reserve
“saved to server” for acknowledged content and “protected on this device” for a
complete Recovery Record.

The step is complete when rename preserves identity and no recovery, cache,
provider, URI, or presentation state can become authority.


### Coordinate changes and durability

Accept local change into the overlay before remote acknowledgement and assign a
Workspace View Generation. Compile it internally into the closed v1 Workspace
Mutation family with one idempotency key and operation-specific expectations.
Order overlapping entry and path scopes while allowing bounded concurrency for
independent files.

Fence protect, persist, reconcile, interruption-protection, and
submission-readiness settlements through a captured generation. Preserve exact
dispatch outcomes and reuse the same key after an unknown result. Keep
conflicted, rejected, and unknown local work protected until acknowledged
replacement or explicit discard.

Make Revert reconcile possible in-flight results before discarding the selected
local overlay state and reloading current authority; it is not a server
mutation. Make interruption and shutdown handling protect captured work
without depending indefinitely on the network; application-close permission is
owned by identity and exam security. Keep submission outside this module and
permit only acknowledged state at an authoritative Workspace Cursor to become
ready.

The step is complete when a caller cannot mistake local acceptance, local
protection, transport completion, provider events, or editor cleanliness for
authoritative acknowledgement.


### Place adapters correctly

Keep the owned server transport behind an internal authoritative-workspace port
with production and in-memory adapters. Keep protected content behind an
internal port with privileged native and in-memory adapters. The workspace
module owns policy and ordering; adapters own transport or storage mechanics.

Place the VS Code-compatible filesystem provider outside the module as a
caller-side adapter. Use separate Proctor URI scopes for Attempt Workspace and
Exam Resources. Translate rich results only at that edge, reauthorize every
operation, and derive provider events after reconciliation. Keep the Recovery
Store unregistered and expose no raw native path.

The step is complete when production behavior can change transport, storage, or
VS Code compatibility without changing the external workspace interface.

Enforce server-advertised effective limits within the known defaults/hard
maxima, and independently enforce the initial 10 MiB text-model limit. Streaming
may bound transport/model construction, but Monaco/VS Code exposes a complete
logical model only after the stream ends; never present it as range-backed
editing.


### Reconcile and preserve conflicts

Apply acknowledgements and authoritative changes through one Workspace
Cursor-ordered reducer. Deduplicate repeats; refresh the full snapshot and
reapply the overlay after a gap, expired history, or inconsistency.

Preserve base, local, and authoritative content for conflicts. Allow a
deterministic non-overlapping text rebase to create a new modified version. Send
overlaps to an explicit merge surface. Require explicit resolution for binary,
path, deletion, and local-create conflicts. Treat authorization, lifecycle,
policy, quota, size, and unsupported failures as typed rejections.

The step is complete when no conflict or refresh path silently overwrites,
duplicates, authorizes, or discards protected work.


### Verify through the interface

Use the real module with in-memory authority and protected-store adapters. Cover
stable identity across rename, current whole-file reads, all five v1 mutations,
local edit and checkpoint,
acknowledgement of an older local version, identical retry, cancellation before
and after dispatch, cursor gap, overlay reapplication, overlapping subtree
operations, rejection of unsupported batch/history/range/server-revert
assumptions, size/editor limits, revocation, storage exhaustion, conflict
families, interruption protection, Exam Resource read-only behavior, and
submission blockers.

Review diagnostics for sensitive paths, content, identity, policy, and storage
metadata. When source derives from VS Code, use `adapt-vscode` once the local
interface tests are defined.

The work is complete when implementation, adapters, provider projection, tests,
and product wording describe the same observable durability behaviour.
