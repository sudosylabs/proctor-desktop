---
name: develop-integrated-browser
description: Design, implement, or review Proctor Desktop integrated Candidate browser policy, URL canonicalization, navigation enforcement, Electron session/webContents boundaries, Browser Activity collection, protected spooling, acknowledgement, privacy, manager access, or browser workbench presentation. Use before changing any exam-browser capability.
---

# Develop the integrated browser

Enforce one revision-frozen navigation contract while collecting only minimized Attempt Browser Activity.

## Rules

These are followed exactly. If one seems wrong for a change, stop and ask.

1. **One frozen policy:** Candidate navigation uses one closed Browser Policy frozen with the
   Exam Revision; only an explicit immutable live correction may change it for an open
   Sitting.
2. **Main enforces navigation:** privileged Desktop code checks every top-level navigation,
   redirect hop, scheme, external open, download and subresource contact. Renderer state
   and a displayed URL never authorize navigation.
3. **Activity is minimal:** only browser open/close and top-level navigation, redirects and
   blocked attempts, with user-info, fragments and query removed. Never subresources, page
   content, screenshots, cookies, headers, form values, credentials or system-browser
   history. Allowed activity is not Integrity Evidence.
4. **Ordered protected delivery:** per-source monotonic sequences, encrypted spooling,
   at-least-once idempotent delivery, exact receipts distinct from settlement, explicit
   gaps, and access only for exact Attempt managers with the dedicated action.
5. **Open only while allowed:** Attempt active, Participation and posture valid, Sitting not
   paused, exact policy loaded; gate immediately on any loss.

## Guidance

Defaults built from the accepted design. When a better approach fits, propose it
rather than following this blindly.

### Preserve the closed policy grammar

Accept only stable rule ID, exact HTTPS origin, optional normalized path prefix,
explicit subdomain wildcard, redirect permission, blocked consequence, and a
narrowly accepted HTTP exception. Use deterministic specificity, preserve the
contract's exact path bytes, and validate each redirect against both source and
destination rules. Share canonicalization fixtures with the server. Reject ambiguous wildcard/IDN/port/path forms, user-info, fragment
selectors, regex, unsafe/custom schemes, external apps, and unlisted downloads.

Only an immutable live correction may replace policy for an open Sitting. The
step is complete when authoring/server/Desktop canonicalization produces the
same decision for every fixture.


### Enforce in the privileged browser boundary

Keep Electron session/webContents/request interception, navigation state, popup/
permission/download handling, and protected spool privileged. Candidate preload
exposes closed navigation intents and bounded presentation only. Check every
top-level request and redirect hop; contain prohibited subresource contact
without recording subresources as activity.

Open only while Attempt is active, Participation/current posture are valid, the
Sitting is not paused, and exact policy is loaded. Gate immediately on pause,
suspension, stale generation, policy loss, or coordinator failure. The step is
complete when no displayed URL, renderer request, redirect, popup, or external
scheme can bypass the policy owner.


### Minimize Browser Activity

Record only browser open/close, successful top-level navigation, top-level
redirect, and blocked top-level attempt. Carry source instance, sequence,
Participation generation, kind, normalized scheme/host/port/path, matched rule,
and bounded times. Exclude user-info, fragments and query from retained activity. Preserve the
bounded block reason and redirect-source selector before spooling. Keep
subresources, page/DOM content, screenshots, cookies, headers, form values,
credentials, and system-browser history absent.

Allowed activity remains ordinary activity. Promote a blocked attempt only when
frozen policy explicitly chooses evidence. Use the agreed Flag group, detail
caps, overflow counts and review invalidation; unknown provenance stays unresolved. The step is complete when every
retained field has a purpose and no forbidden field reaches DTOs, logs, audit,
or fixtures.


### Deliver ordered protected records

Bind each UUIDv4 source to one policy and Participation. Keep panel open/close
within that source; validate initial/correction/reset counters and metadata
reservations. A valid reset refused a successor still commits predecessor closure.
Spool bounded encrypted records, deduplicate by source/sequence/digest, and clean
up on exact durable receipts or explicit terminal loss. Settlement is not receipt.
Use server-owned closure/deadlines, bounded final declarations and historical-key
ownership. Submission accounts for every source across Participations. Keep
summary-only loss truthful and this spool separate from Workspace Recovery.

The step is complete when reconnect, duplicate, reordering, gap, overflow,
corruption, lost key, and automatic seal each yield one explicit outcome.


### Preserve access and presentation

Authorize activity only to exact Attempt managers with the dedicated current
action and audit reads without copying URLs. Keep candidate disclosure and
Browser Activity retention separate from Integrity Evidence. Use the browser
`WorkbenchItem` for presentation only; the privileged coordinator owns policy
and lifecycle.

Use product-UI/accessibility/layout/design-system skills for address/status/
blocked states, keyboard navigation, focus return, zoom, high contrast, and
pause/suspension overlays. The step is complete when presentation cannot grant
navigation or reveal withheld integrity state.


### Verify

Test canonicalization parity, redirects, popups, downloads, permissions,
schemes/external apps, subresource containment, admission/gating, source order,
spool replay/gaps, privacy stripping, cross-Attempt isolation, exact manager
authorization, retention, accessibility, and packaged Electron behavior.

The work is complete when policy/schema, privileged enforcement, activity
delivery, workbench UI, server agreement fixtures, and tests express the same
closed behavior.
