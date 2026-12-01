---
name: write-proctor-code
description: Write, place, or review Proctor Desktop TypeScript - where a file goes (src/main, src/preload, src/windows, src/shared, src/vs), services and dependency injection, classes, views and their DOM, lifecycle and disposal, events, logging and telemetry, and code style. Use whenever you create, move, or substantially edit Proctor source or tests, and when reviewing such a change.
---

# Write Proctor code

Proctor is one Electron application with three windows. Its code should read like
VS Code's: classes that own their state, services injected through decorated
constructors, small named methods, and room to breathe. VS Code is the model to
learn from, not a rule book: adapt what fits an examination product, and say so
when something else fits better.

## Rules

These are followed exactly. If one seems wrong for a change, stop and ask.

1. **Place code by the process that runs it.**

   | Folder | Holds | May import |
   |---|---|---|
   | `src/main` | Electron main: one folder per feature, composition roots at the top | `src/shared`, `src/vs` |
   | `src/preload` | one sandboxed preload script per window | `src/shared`, `src/vs` |
   | `src/windows` | the renderer: `launch`, `authenticated`, `candidate`, and `workbench` for what several windows use | `src/shared`, `src/vs` |
   | `src/shared` | code with no DOM and no Node, used by more than one process or by Node tests | `src/vs` (DOM-free parts) |
   | `src/vs` | code copied from VS Code, at its VS Code path | only the Proctor files named in `vsImportAllowlist` |

   Main, preload and windows never import each other. Proctor folders have no
   `common`, `browser`, `node` or `electron-*` folders: the top folder is the
   environment. Tests mirror the source under `test/`.

2. **Inject services through decorated constructors.** A service is an `I…`
   interface with its `createDecorator` identifier beside it, and its class
   implements that interface (`source.service-contract` checks it). A class
   that uses services declares each one as a decorated constructor parameter,
   after its plain arguments, and is created with
   `instantiationService.createInstance`. Never pass services by hand, in a
   bag, or look them up by name. This holds in every process, Electron main
   included.

   ```ts
   export const IAccountFormatService = createDecorator<IAccountFormatService>('accountFormatService');

   export class SessionsPage extends Disposable {
   	constructor(
   		host: HTMLElement,
   		@IServerDataService private readonly serverData: IServerDataService,
   		@IAccountFormatService private readonly format: IAccountFormatService
   	) {
   		super();
   	}
   }

   const page = this._register(this.instantiationService.createInstance(SessionsPage, host));
   ```

3. **Own everything you create.** Register each listener, child, emitter and
   timer with `this._register` where it is created. After an `await`, check
   `this._store.isDisposed` before touching state or DOM, and drop a result whose
   request is no longer current.

4. **Keep privilege in main.** Renderer code never gets Node, Electron or a
   native handle. A preload exposes a small, named capability for its window,
   never generic IPC. Main validates every input it receives and decides every
   privileged operation itself; what a renderer shows never authorizes anything.
   Credentials and keys never leave main.

5. **Read and change server data only through `IServerDataService`** in
   AuthenticatedWindow pages, never through a capability client or preload API.

6. **Log and report safely.** Log through `ILogService` with an area from the
   closed list: ids, operations, closed failure reasons, timings, counts. Never
   names, usernames, emails, credentials, tokens, workspace or exam content,
   browser activity or anything a person typed. A product event is a declared
   telemetry event with every field classified. A `catch` that cannot answer with
   a closed reason passes the error to `onUnexpectedError`. No `console`.

7. **Every visible or announced string is a `defineMessage`** in the feature's
   messages file, formatted through `LocalizationContext`.

8. **Open every file Proctor writes with the Sudosy Labs AGPL notice** (the
   form `source.license-header` checks). A file copied from VS Code keeps
   Microsoft's notice instead: see `adapt-vscode`.

9. **Style is enforced by lint and the formatter:** braces on every `if`; a
   blank line between class members, before a closing `return` and around
   multi-line statements; `private`, never `#private`; TypeScript's formatter
   with `tsfmt.json`. Run `npm run lint` and `npm run format`.

## Guidance

Defaults. When you see a better way, propose it instead of following blindly.

**A view is a class.** The constructor builds the DOM once and wires it;
`registerListeners()` subscribes; `render()` writes state into the existing
DOM. Later code changes text, attributes and `hidden`, never rebuilds the tree.

```ts
export class ServerSummary extends Disposable {
	readonly element: HTMLElement;

	private readonly title: HTMLElement;
	private readonly change: ButtonControl;

	constructor(
		host: HTMLElement,
		private readonly localization: LocalizationContext,
		@ILaunchIdentityService private readonly identity: ILaunchIdentityService
	) {
		super();

		const $ = createElementFactory(host.ownerDocument);
		this.title = $('h2.prctr-server-summary__title');
		this.element = $('section.prctr-server-summary', {}, this.title);
		host.append(this.element);

		this.change = this._register(new ButtonControl(this.element, {
			variant: 'secondary',
			label: this.localization.format(messages.changeServer)
		}));

		this.registerListeners();
		this.render(this.identity.projection);
	}

	private registerListeners(): void {
		this._register(this.change.onDidRequest(() => this.identity.changeServer()));
		this._register(this.identity.onDidChange(projection => this.render(projection)));
	}

	private render(projection: LaunchIdentityProjection): void {
		this.title.textContent = projection.institutionName ?? projection.origin ?? '';
	}
}
```

**Build DOM with the helpers.** Use `h()`, `$()` and `append()` for the
window's own document, or `createElementFactory(document)` when a class is
handed a host. Lint rejects `document.createElement`.

**Use the shared pieces.** Single controls (button, field, toggle, menu,
progress, segmented, switch, stepper, select, banner, toast) live in
`src/windows/workbench/controls`; lists, action bars and scrolling use the
VS Code widgets in `src/vs`. A list, dialog, confirmation, form, row menu,
pager, filter, tab strip, badge or toast exists once: extend the shared one
rather than writing a second.

**Lay out a feature by role.**

```
src/windows/authenticated/<feature>/
  <feature>.contribution.ts   the registration
  <feature>Pane.ts            the pane
  <feature>Messages.ts        its text
  <page>/                     one folder per page, with its dialogs and styles
src/shared/<feature>/         DOM-free models and presentation that Node tests import
```

A feature never imports another feature; share through a service, registry,
command or context key.

**Contracts.** A reader learns a service from its interface, so write it as the
members callers use, never as an alias of the class. When the interface and the
implementation would import each other, put the interface and its decorator in
their own file (`account.ts` beside `accountService.ts`). Other classes
implement a shared role interface where one exists (a contribution, a list
renderer, an action); they never get a one-off interface of their own.

**Services.** Events report what changed (`onDidChange…`); methods do things.
Window services are registered by the window's composition root through
`WorkbenchBootstrapOptions.services`, never `registerSingleton`. A service bound
to one pane's DOM lives in a child instantiation service the pane creates.

**Presentation as data.** Put a window's states in a pure table that Node tests
cover (as LaunchWindow's presentation does), and keep the view a renderer of it.

**Readable code.** One statement per line. Name things for what they are
(`serverTitle`, not `el2`); booleans read as questions (`isReady`). Give a
multi-step handler a named method. Narrow untrusted input with a validator,
not `as`. A file's name and folder say what it is, so it needs no opening
comment. Comment only code whose why is not evident; never restate the code or
cite a document.

## Review questions

1. Is each file in the folder of the process that runs it?
2. Does every class that uses a service take it through a decorated constructor
   and get created with `createInstance`?
3. Who owns each piece of state, and is everything disposed with its owner?
4. Which process boundary does the code cross, and who validates and authorizes
   there?
5. Which shared control or piece renders each element, and is anything here a
   second copy?
6. What does it log or report on failure, and is any of it personal?
7. Do lint, the formatter and the license header check pass?
