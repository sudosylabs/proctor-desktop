---
name: build-ui
description: Build or review a Proctor Desktop surface's DOM, CSS, cascade, layout, overflow, overlays, first frame, keyboard and focus, ARIA, announcements, high contrast, zoom, reduced motion, and screen-reader behaviour. Use whenever you change markup, a stylesheet, layout, an overlay, or how a surface is operated and announced.
---

# Build UI

Build what `design-ui` accepted, with the browser doing ordinary layout and every
surface usable by keyboard and screen reader from the first commit. The target
is WCAG 2.2 AA in every supported state.

## Rules

1. **CSS belongs to the code that owns the DOM.** Import a stylesheet from the
   TypeScript module that builds those elements. Give the module one `.prctr-*`
   root class and keep its selectors under it. Never style another module's
   internals; a module is changed through its own interface.
2. **Use the cascade layers in order:** `reset`, `theme`, `base`, `controls`,
   `workbench`, `contributions`, `overrides`. Every rule sits in its owner's
   layer. No id selectors. An `!important` lives only in `overrides`, with a
   recorded reason.
3. **Tokens, not values.** Colours, type, spacing, radius, shadow and motion
   come from `--prctr-*` tokens. A raw colour fails the CSS check unless the
   stylesheet is on the reviewed exception list.
4. **Native semantics first.** Use a `<button>`, `<input>`, `<a>` or
   `<dialog>` before ARIA. Every interactive element has a role, a name, its
   state, and its relationships (`aria-describedby` for help and errors).
5. **Everything works without a pointer.** Every action is reachable by
   keyboard in DOM order; focus is always visible (`:focus-visible`), never
   lost, never trapped outside an intentional modal, and returns somewhere
   sensible when a surface closes.
6. **Honour the person's settings:** forced colours and high contrast, 200%
   zoom, reduced motion and reduced transparency. Content reflows; nothing
   important clips.
7. **No white first frame.** Apply the theme before the window shows; the
   renderer takes over in one step after bootstrap.

## Guidance

Defaults. Propose better when you find it.

**Layout** uses intrinsic sizing, Grid, Flexbox and container queries. Add
imperative layout only for resizing, docking or collapsing, with an explicit
state model, never by reading back DOM geometry. A resize separator works by
pointer and keyboard, exposes its value, and has a reset.

```css
@layer contributions {
	.prctr-sessions {
		display: grid;
		grid-template-rows: auto minmax(0, 1fr);
		gap: var(--prctr-spacing-content-large);
	}

	.prctr-sessions__row[data-current='true'] {
		color: var(--prctr-color-text-primary);
	}

	@media (forced-colors: active) {
		.prctr-sessions__row[data-current='true'] {
			outline: 1px solid CanvasText;
		}
	}
}
```

State is expressed with semantics, native pseudo-classes or owner-scoped
`data-*` attributes, never by adding or removing other modules' classes.

**Overlays** go through the window's overlay host. Each one defines modal or
not, dismissal, outside clicks, focus on open, and focus on close. A mandatory
or destructive decision cannot be dismissed by clicking outside.

**Keyboard patterns.** A composite (a list, a menu, a tab strip) is one tab stop
with arrow keys inside, using roving focus or `aria-activedescendant`; Home and
End jump; Enter and Space activate; Escape closes. Shortcuts add speed, never
replace a visible control.

```ts
this._register(addDisposableListener(this.list, 'keydown', event => {
	const next = keyToIndex(event.key, this.activeIndex, this.rows.length);

	if (next !== undefined) {
		event.preventDefault();
		this.focusRow(next);
	}
}));
```

**Announcements.** Prefer visible text and ordinary DOM updates. Announce through
a polite live region only what neither DOM nor focus can convey, and never the
same message twice in a row.

**Motion** uses the motion tokens and stops under reduced motion (a short fade
remains); spinners stand still.

## Verify

Exercise the longest and shortest content, narrow and typical windows, both
themes and high contrast, 200% zoom, reduced motion, and keyboard-only use.
Check real focus order and screen-reader output for any new pattern. Add or
update the Control Explorer fixture and interaction tests through the owning
interface. Automated checks and screenshots are partial evidence, not a
conformance claim.
