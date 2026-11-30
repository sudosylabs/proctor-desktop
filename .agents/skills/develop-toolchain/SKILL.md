---
name: develop-toolchain
description: Design, implement, or review Proctor Desktop package metadata, dependencies, TypeScript or esbuild configuration, generated artifacts, localization, test harnesses, Electron Forge packaging, native builds or schemas, fuses, signing, updates, CI, release provenance, or supported-platform matrices. Use before changing the build, test, package, or release graph.
---

# Develop the toolchain

Preserve the accepted source and security boundaries all the way to the artifact that ships.

## Rules

These are followed exactly. If one seems wrong for a change, stop and ask.

1. **One npm graph:** one private locked npm application graph, strict NodeNext ESM with
   relative `.js` imports, independent no-emit type checks per runtime, and esbuild as the
   bundler. Source folders are not packages.
2. **Closed packages:** production processes and windows enter only through closed
   Proctor-owned entry manifests; inventory, fuses, ASAR integrity, signing and tests prove
   the shipped artifact.
3. **Generated means generated:** schemas, catalogs, palettes, validators and protocol
   types come from one handwritten authority, are deterministic, and `generated.parity`
   fails on drift. Never edit a generated file by hand.
4. **Native protocols have one authority,** the Rust types; everything else is generated
   from them.
5. **Support is proven on packaged artifacts:** a secure-candidate platform exists only when
   proven on a packaged target-native build and named in the signed capability matrix.
   Linux checks never establish a supported native claim.
6. **Updates never touch an exam:** never stage during active or paused participation, and
   never install, restart or downgrade while CandidateWindow or unresolved continuity
   exists. Central distribution owns installers; Institution servers publish only
   compatibility and revocation.
7. **Every dependency is admitted:** purpose, owner, exact version and source, license,
   lifecycle scripts (denied by default), risk and update owner recorded in the dependency
   policy, and `npm run check:licenses` passes.
8. **Every Proctor file opens with the AGPL notice;** generators write it through the shared
   helper.

## Guidance

Defaults built from the accepted design. When a better approach fits, propose it
rather than following this blindly.

### Preserve one build graph

Keep one private npm application graph, one lock, strict NodeNext ESM, relative
`.js` imports, independent no-emit type checking, runtime-specific checks, and
esbuild emission. Keep production entrypoints literal and closed. Make CSS and
assets reachable only through their owners and make package inventories prove
composition exclusions.

Use typed cross-platform build modules behind the supported root commands.
Introduce a package, workspace, compiler, bundler, alias, or emitted declaration
boundary only when its independent ownership and measured benefit exceed the
new graph and maintenance cost.

The step is complete when the fast development path and release path consume
the same authorities without acquiring different module semantics.


### Admit dependencies deliberately

For every production dependency, record purpose, owning process, exact
version/source/license, local-alternative rationale, lifecycle scripts,
native/network/transitive risk, bundle treatment, and update/removal owner.
Update the lock immutably and keep lifecycle scripts deny-by-default. Bundle
pure JavaScript into the owning process; declare every external native artifact.

Treat an Electron major, native ABI, Rust toolchain, protocol schema, Forge
maker, or packaging-layout change as release requalification. The step is
complete when affected runtime, packaged, platform, provenance, and license
gates are identified and pass.


### Generate from one authority

Derive schemas, catalogs, fingerprints, validators, localization indexes, and
package metadata deterministically from their handwritten authority. Commit
only stable reviewed or externally consumed artifacts and fail clean
regeneration on drift. Native protocols start from the Rust types in
`prctr-protocol`: `prctr-xtask` exports JSON Schema, the capability registry and
the rule conformance vectors, Rust tests catch drift, and the registered
generator turns the committed schema into TypeScript with runtime validation.

The step is complete when source, committed artifacts, runtime output, and
package inventory agree and no generated file has a second editor.


### Prove the narrow runtime first

Run the smallest focused gate, then widen according to the boundary crossed:

1. interface-focused Node test;
2. real Chromium fixture or interaction test;
3. real Electron process test;
4. final-package inventory, fuse, integrity, smoke, and security test;
5. target-native Windows/macOS conformance;
6. physical-device certification for claims CI cannot reproduce.

Keep visual evidence pinned to the accepted renderer/platform matrix and review
baseline changes as artifacts. Linux checks never establish a supported native
claim. The step is complete when the exact shipping shape, rather than only
development output, proves every changed security or platform property.


### Package and release closed artifacts

Let esbuild finish explicit process bundles before Forge packaging. Keep
application code in ASAR and unpack only declared native/helper resources.
Apply and verify accepted fuses before signing. Audit the complete payload for
source, maps, symbols, dumps, development files, undeclared binaries, notices,
SBOM entries, and target-specific inclusions and exclusions.

Keep unsigned payload verification separate from protected signing and
notarization. Record the clean revision, tools, locks, input hashes, generated
parity, target tuple, native identities, unsigned manifest, attestations, and
final hashes. Never install, restart, or downgrade through the updater during
active, paused, or continuity-unresolved participation, and do not stage an
update while CandidateWindow is active.

The work is complete when a clean protected CI run can reproduce the unsigned
payload, establish the declared platform evidence, and trace every shipped file
to an accepted authority.
