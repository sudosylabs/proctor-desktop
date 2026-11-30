---
name: design-ui
description: Design or review a Proctor Desktop screen or state - hierarchy, language, feedback, empty/loading/error states, colour, type, spacing, motion, icons, design tokens, themes, and reusable controls. Use before proposing a new screen, page, state or visual change, and whenever a token, theme, icon or shared control is added or changed.
---

# Design UI

Proctor should feel calm, focused, unambiguous and trustworthy. The work leads
and the frame recedes; personality comes from a few consistent system choices,
never from ornament. LaunchWindow and AuthenticatedWindow have Proctor's own
look; CandidateWindow keeps an IDE look but shares the same tokens.

## Rules

1. **Design first, then build.** Every page and every state it can reach is
   drawn and accepted before code, in light and dark. Code then matches the
   accepted design pixel for pixel, and is checked against it on screen in both
   themes.
2. **Every state is designed:** loading, refreshing, empty, filtered empty,
   error, no access, offline, read-only, narrow window, light, dark and high
   contrast. A state that was not drawn is not built.
3. **Presentation never decides.** What the screen shows cannot authorize an
   action or become exam, security or integrity state. Colour or an icon never
   carries consequential state alone: say it in words.
4. **Pages follow the task, not the server's routes.** Use the institution's
   words, never internal codes or role names.
5. **Systems, never one-off values.** Every colour, size, space, radius, shadow
   and duration comes from a named token. A new value is a change to the system.
   Raw colours fail the CSS check outside the token sources.
6. **Integrity evidence is never an accusation.** A flag records evidence; it is
   not a finding of guilt or a grade, and the wording stays factual.
7. **Status is a word.** Status badges carry text and no icon. Empty values show
   an em dash (—). After a middle dot (·) the next word is capitalised. People
   appear by display name.
8. **Empty states are text only:** one sentence on why, and the action if there
   is one. No icon in a tinted circle.
9. **Every action has a Phosphor icon,** named by meaning (a semantic icon id),
   never by glyph.

## Guidance

Defaults. When something better fits the task, propose it.

**One thing first.** Each page has one primary thing (a list, a record, a
decision) and at most one primary action. Everything else steps down in weight
and contrast. If you cannot name both, the design is not ready.

**Visible cues, immediate feedback.** Everything clickable looks clickable,
every action shows its result, and every constraint is visible before the
click: a disabled control says why.

**Hard to get wrong, easy to undo.** Confirm only serious, irreversible
changes, and name the person or thing and the outcome ("Remove Ada Lovelace
from Year 2?"). Sign-out is confirmed. Destructive items go last, in red.

**Errors** sit next to their cause, say what happened and how to fix it, and
offer Try again only when trying again can work.

**Speed.** Feedback in the same frame as the input. Nothing for the first
second of a load, then a skeleton shaped like the content. A refresh keeps the
rows and shows a thin progress line after 300 ms; content never blanks.

**Foundations.**

| | Default |
|---|---|
| Colour | Plum: one tinted neutral and one accent, 12 steps each; text at least 5 steps from its background (4.5:1). The accent is for action, links, focus and the selection mark only, never a surface or a status. Red, amber and green weigh the same. |
| Type | IBM Plex Sans. Page title 28/36 600; section 16/22 600; body 14/20; row label 14/18 500; small 12/16. At most three sizes per screen besides the title. Plex Mono only for identifiers, addresses, codes and times. Sentence case. |
| Space | 2–8 inside a control, 12–24 between rows and fields, 32–64 between sections. |
| Shape | Radius 4 for controls, 8 for cards and menus, 12 for dialogs, a circle for people. Fewer borders; separate by background. Shadows only on overlays. |
| Motion | 80 / 140 / 200 ms; standard `cubic-bezier(0.2, 0, 0, 1)`, entrance `(0, 0, 0, 1)`, exit `(0.3, 0, 1, 1)`; 300 ms before any spinner; no bounce. Reduced motion becomes a short fade. |
| Density | Rows 40 (one line), 48 (two), 32 compact. |
| Icons | Phosphor regular; 16 in a sidebar, 20 in the rail; row glyphs only where they mean something. |

**Native where it counts.** No white first frame, correct drag regions, no
selectable chrome text, a default cursor except on links, per-OS button order,
and system settings for motion, contrast and scaling respected.

## The design system

**Tokens** are named in Proctor's dotted namespace (`color.text.primary`) and
generated as CSS custom properties (`--prctr-color-text-primary`). Reuse a
semantic role before adding a narrower token; a domain owns its own domain
tokens. The palette is generated, never hand-edited: change the generator's
inputs and regenerate.

```css
.prctr-server-summary__title {
	color: var(--prctr-color-text-primary);
	font: var(--prctr-typography-title-size) var(--prctr-typography-font-application);
}
```

**Icons** are added to the Phosphor generator's list, regenerated, and given a
meaning name in Proctor's icon map; code asks for the meaning.

```ts
const icon = createProctorIcon(document, { id: 'action.signOut', size: 16 });
```

**A reusable control** has a small interface: explicit initial state, the DOM it
owns, atomic updates, typed intent events, and disposal. The caller owns domain
state and placement; the control owns its internal geometry. Remote data,
persistence and authorization stay with the product module that uses it.

```ts
const save = this._register(new ButtonControl(actions, { variant: 'primary', label }));
this._register(save.onDidRequest(() => this.submit()));
save.setState({ label, disabled: !this.isValid, busy: this.isSaving });
```

Each new or changed control state gets a Control Explorer fixture through the
same interface its callers use, across themes, density, motion and direction.
Explorer and fixture code never reach a production window.

## Review questions

1. What is the one primary thing and action on each screen?
2. Is every reachable state drawn, accepted, and built to match in both themes?
3. Does anything rely on colour or an icon alone?
4. Is every value a token, and every new token a deliberate system change?
5. Do the words describe the person's task and the current state?
