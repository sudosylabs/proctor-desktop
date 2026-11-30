---
name: adapt-vscode
description: Evaluate, compare, copy, adapt, reimplement, update, or audit Visual Studio Code source and behaviour for Proctor Desktop. Use for any task involving microsoft/vscode, a local VS Code checkout, an upstream subsystem or path, or a file copied or adapted from VS Code.
---

# Adapt VS Code

VS Code is evidence to learn from, not authority. Proctor is an examination
product: most of its pages are not editor pages, and it runs only as one
Electron app. Take what serves Proctor, adapt it to Proctor's shape, and say
when Proctor needs something different.

## Rules

1. **Proctor owns the interface.** Copied code serves a Proctor interface and
   seam; a VS Code aggregate entry point never chooses Proctor's services or
   features.
2. **Decide before copying.** A new subsystem first gets a boundary grill in
   `.scratch/` (the Proctor workflow and caller, VS Code's interface and
   assumptions, process and trust placement, lifecycle, failure, accessibility,
   dependencies, and every alternative), and the owner accepts it.
3. **Where copied code lives says what it is.**
   - Copied without Proctor-specific changes: at its VS Code path under `src/vs`
     (tests under `test/vs`), with Microsoft's header unchanged. The folder is
     the record.
   - Changed for Proctor and living in Proctor's folders: Microsoft's notice, a
     Sudosy Labs modifications line, MIT, and the source:

   ```ts
   /*---------------------------------------------------------------------------------------------
    *  Copyright (c) Microsoft Corporation. All rights reserved.
    *  Modifications Copyright (c) 2026 Sudosy Labs. All rights reserved.
    *  Licensed under the MIT License. See ThirdPartyNotices.txt for license information.
    *  SPDX-License-Identifier: MIT
    *--------------------------------------------------------------------------------------------*/
   // Adapted from microsoft/vscode src/vs/base/browser/ui/button/button.ts at c89cda63.
   ```
4. **`src/vs` never imports Proctor code** except the files named in
   `vsImportAllowlist`. Keep an adapter that VS Code code must call in `src/vs`,
   or add it to that list deliberately.
5. **Never inherit Microsoft's product assumptions:** identity, services,
   endpoints, branding, telemetry, marketplace and update.
6. **Keep licences and notices.** A new third-party component goes into
   `ThirdPartyNotices.txt`; nested attribution stays intact.
7. **Narrow scope by explicit exclusion, never by a weaker substitute.** What you
   admit keeps VS Code's correctness, lifecycle, failure, performance and
   accessibility behaviour unless a stronger Proctor rule says otherwise.

## Guidance

**Recover the cluster.** Pin one upstream commit. Follow entry points, callers,
exports, tests, registrations, configuration, localization, CSS, assets,
errors, cancellation and disposal until every dependency ends at copied
material, a Proctor interface, a reviewed external dependency, or an explicit
exclusion. For UI, take VS Code's current Modern UI (floating panels) styles and
layout code, not the legacy look.

**Design the Proctor side first.** Write the small Proctor interface before
copying. Classify each item as copied, adapted, behaviourally reimplemented, or
excluded. A smaller interface must keep the admitted behaviour, or name the
exclusion.

**Choose where it goes.** Prefer copying unchanged into `src/vs`. Adapt into
Proctor's folders only when Proctor owns the result, and then write it in
Proctor's style (`write-proctor-code`).

**Update.** For a newer VS Code, compare each copied file with its path at the
new revision, review the differences, and update the revision in the header.
Build and runtime never depend on a VS Code checkout.

**Verify.** Test observable behaviour through the Proctor interface, and compare
with VS Code's own tests for cases you missed. For UI, compare the running
Proctor surface with VS Code's and account for every difference.
