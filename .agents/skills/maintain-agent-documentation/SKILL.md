---
name: maintain-agent-documentation
description: Create, rewrite, prune, or reorganize Proctor Desktop guidance for agents and contributors - AGENTS.md, skills, CONTRIBUTING, READMEs, and comments that carry a rule. Use when editing any of these, when turning a correction from the owner into a rule, or when deciding where a piece of knowledge belongs.
---

# Maintain agent documentation

Guidance exists so that nobody, human or agent, has to be told the same thing
twice. Each rule has one home, says what to do, and shows it.

## Rules

1. **A skill stands on its own.** It states its rules and shows inline examples.
   It never names or links to a code file, a document, or another file. It may
   name another skill, a command, a check, or a folder of the layout.
2. **Rules and guidance are separate in every skill.**
   - `## Rules` are few, numbered, and followed exactly; each is backed by a
     check, a security reason, or the owner's decision. An agent that thinks one
     is wrong stops and asks.
   - `## Guidance` is the default way. When a better solution fits, the agent
     proposes it instead of following blindly.
3. **One rule, one home.**
   - `AGENTS.md`: universal, stable rules needed on nearly every task, and the
     routing to skills.
   - A skill: the rules and procedure for one recurring kind of work, named by
     its trigger.
   - `CONTRIBUTING.md` and READMEs: what a contributor needs to start.
   - A code comment: the why of one piece of code.
   - `.scratch/`: unresolved questions, research and the owner's personal
     decision record. It is git-ignored and never referenced from tracked
     files.
   - Facts that code, tests, configuration or command help already state stay
     there.
4. **Inspiration is not instruction.** When the owner points to good work
   elsewhere (VS Code, Mattermost, another product), write down what to learn
   from it, not a rule to copy it, unless the owner says it is a rule.
5. **Current rules only.** Write what holds now, never decision history; update a
   superseded rule in place.

## Guidance

**Write a skill like this:**

```markdown
---
name: <kebab-name>
description: <what it covers>. Use when <every task that should load it>.
---

# <Title>

<One paragraph: what good looks like here.>

## Rules

1. **<Short rule.>** <One or two sentences of why.>

## Guidance

<Defaults, each with a small example.>
```

Each skill also has `agents/openai.yaml` with `display_name`,
`short_description` and `default_prompt`.

**Turn a correction into a rule.** Read the owner's example and the code it
names. Decide whether it is a missing rule, a rule that was not followed, two
rules that conflict, or something learned once. Write the target behaviour at
its one home, replace any conflicting text, and check it against a realistic
task.

**Prune.** Remove duplicated meaning, stale paths, and instructions that do not
change behaviour. A skill that only routes to other places should not exist.

**Verify.** Run `node build/checks/main.ts` (it validates skill frontmatter,
metadata and links). Read the skill as an agent that knows nothing else: can it
do the work from the skill alone?
