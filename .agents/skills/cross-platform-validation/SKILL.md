---
name: cross-platform-validation
description: Choose and report evidence for Proctor Desktop changes that behave differently on Windows, macOS, or Linux, including native observation, enforcement, packaging, and CI. Use when a change touches platform branches, native packages, packaging, or claims that a platform works.
---

# Cross-platform validation

Proctor Desktop supports candidates on Windows and macOS. A claim that a
platform works is only as good as the evidence from that platform.

## Rules

1. **Evidence comes from the platform it describes.** A configured CI matrix, a
   cross-compile, or a pass on the development machine never shows that another
   OS works. Linux checks never establish a native Windows or macOS claim.
2. **A supported native claim needs real-OS tests for every fact and a packaged
   build on each declared OS and architecture.** Mocks prove nothing about an OS.
3. **Report honestly:** per platform, what ran, what passed, what could not run,
   and why. Unverified stays labelled unverified.
4. **Never change the machine's real permission grants** to make a test pass;
   use temporary profiles.

## Guidance

### Name what the change can break

List the platform branches, native crates, Electron APIs, filesystem or path
rules, and permissions the change touches. Shared contracts need evidence beyond
the development machine; a change to one platform's adapter needs that adapter's
checks plus the shared contract tests, not the whole matrix as a ritual.

This step is complete when each affected platform and capability is named.

### Choose the environment

| Environment | Establishes | Does not establish |
|---|---|---|
| Native run on the development OS | That OS's behavior for the exercised paths | The other OSes |
| Linux container or CI runner | Portable code, type, lint, and headless renderer behavior | Windows or macOS native behavior, real permissions, displays, input |
| Cross-compile or link | Target compilation and ABI compatibility | Target runtime behavior |
| Native Windows or macOS runner | That OS's runtime scenarios actually run | Hardware, interactive-session, or OS versions the runner lacks |
| Packaged build on the target OS | The shipped artifact starts, enforces, and reports | Other architectures or OS versions |

Record the OS version, architecture, toolchain, and permissions each result came
from. A configured CI matrix, a successful cross-compile, or a pass on the
development machine is not evidence that another platform works.

### Exercise the capability, not only the code

For native capabilities, cover the supported state, the unavailable state, real
permission denial and revocation, teardown, and fallback. Use temporary profiles
and avoid changing the machine's real grants. Passive observation sources report
facts; the coordinator applies policy, so test the boundary you changed.

### Report

State, per platform, what ran, what passed, what could not run, and why. Name
missing prerequisites exactly (for example, no Windows runner, Electron not
provisioned with `npm run setup`). Finish the work that does not need the missing
environment and leave the rest explicitly unverified.
