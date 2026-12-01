---
name: write-tests
description: Write, review, rewrite or prune Proctor Desktop tests - choosing the level (Node unit, Chromium harness, real Electron), test doubles and fakes, time and async control, naming, data builders, leak and error hygiene, and deciding whether an existing test is worth keeping. Use whenever you add, change, review or delete a test, or when a change needs evidence.
---

# Write tests

A test is worth keeping when it fails because behaviour someone relies on changed,
and only then. It survives refactoring, runs the same every time, and says in its
name and its failure what broke.

## Rules

These are followed exactly. If one seems wrong for a change, stop and ask.

1. **Assert through the public interface.** Assert what a caller, a user or another
   process can observe: return values, events, projections, the DOM a person or a
   screen reader perceives, and requests that leave the process (server HTTP, IPC,
   native agent messages). Never private fields, never the order in which Proctor's
   own classes call each other, never class names or element counts.
2. **No real time in Node tests.** No `setTimeout(resolve, n)` with `n > 0`, no
   `Date.now()` in fixtures or expectations, no polling on the wall clock. Advance
   a fake clock (`t.mock.timers`, or `runWithFakedTimers`), inject `now`, and await
   the event or promise that says the work is done.

   ```ts
   test('a read that takes longer than slowMs reports slow', (t) => {
   	t.mock.timers.enable({ apis: ['setTimeout', 'Date'] });
   	const read = service.read('profile');
   	t.mock.timers.tick(21);
   	assert.equal(read.state, 'slow');
   });
   ```

3. **Double only at a process or system boundary:** the server, IPC and preload,
   Electron, the native agent, the OS and file system, the clock and randomness.
   Inside a process use the real services, created through an instantiation
   service. A fake lives in the area's shared fakes module, and a member a test
   didn't configure throws, so a test that reaches it says so. No spies on
   in-process collaborators.
4. **Every fake of a boundary has a contract test:** one behavioural suite runs
   against the fake and against the real adapter.
5. **One behaviour per test, named for it.** The name states the behaviour and its
   outcome, without "and". Many cases of one rule are a table with a message per
   case; a multi-step test gives each assertion a message.
6. **Clean up and fail on surprises.** A suite that touches lifecycle calls
   `ensureNoDisposablesAreLeakedInTestSuite()` and adds what it creates to the
   returned store. An error that reaches `onUnexpectedError` fails the test.
7. **Pick the lowest level that can show the behaviour** (table below). A bug found
   higher up first gets a reproducing test at the lowest level that shows it.
8. **No test-only code in `src/`.** Seams are constructor parameters and services,
   never `if (isTest)`.

## Guidance

Defaults. When you see a better way, propose it instead of following blindly.

**Choose the level.**

| Code | Level | Doubles |
|---|---|---|
| Pure models, presentation tables, codecs | Node unit | none |
| Server wire encoding and decoding | Node unit on the server contract | none |
| Services with injected dependencies | Node, with real in-process services | fakes at the boundary, fake clock |
| Main adapters to the server | Node, real HTTP to a localhost fake server | fake server, fake key custody |
| IPC bridges | Node, on the handler | fake sender and event |
| Views, DOM, CSS | Chromium harness | fake window-facing service, real presentation model |
| Preload, window composition, security posture | real Electron | a test server only |

Electron tests prove wiring and security facts; logic belongs lower down. One
Electron launch may serve several facts, each asserted in its own subtest so a
failure names the fact.

**Build data with defaults.** One builder per projection or wire object, with
`Partial` overrides, so a test states only the fields its behaviour depends on.
Use fixed ISO timestamps.

```ts
function projection(overrides: Partial<LaunchIdentityProjection> = {}): LaunchIdentityProjection {
	return { revision: 0, state: 'ready', canSignIn: true, ...overrides };
}
```

**Tables for rules, properties for invariants.** A rule over states gets one table
with a message per row. A rule that holds for every input gets a property or a
metamorphic check (merging `x` with itself gives `x`; every state has a
presentation; every token pair meets its contrast).

**Views assert what a person perceives:** role, accessible name, focus, visible
text, announced status. Drive them with real events.

**Interaction assertions only for commands that leave the process.** That a
change was sent once with its proof is behaviour; that a read happened usually
isn't: assert the data it returned.

**Snapshots only for large reviewed artefacts** such as generated contracts, never
for DOM or view models. **Constants are not behaviour:** don't restate a registry
in a test; assert the rule it must satisfy.

**Coverage is a signal, never a gate.** Read uncovered branches of security code;
don't chase a percentage.

**Budgets.** A Node test runs well under 50 ms and a file under a second. A real
Electron or harness scenario declares its own budget.

**Prune with these questions, in order.** Delete a test that protects nothing
anyone relies on, or that only restates what a lower test already shows. Rewrite
one that would break on a behaviour-preserving refactor, waits on real time,
proves several behaviours at once, hides its cause behind distant fixtures,
doubles in-process collaborators, leaks, or fails without saying which case.
Merge near-identical tests of one rule into a table, and local fakes that copy a
shared one into the shared module.
