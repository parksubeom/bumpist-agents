# Using impeccable

[impeccable](https://impeccable.style) (Paul Bakaus, Apache 2.0) is the pipeline's UI quality tool: design direction, the craft floor before every UI edit, anti-pattern detection, critique and audit. It is a separate Claude Code plugin. bumpist-design sets the visual world (tokens, contrast gate); impeccable makes the screens built in that world good.

## Is it available?

`node "${CLAUDE_PLUGIN_ROOT}/scripts/doctor.mjs" --for design` reports it. It must be installed for the user or for this folder; an install that is local to another project doesn't count. When it is missing, pass the doctor's fix to the person once. If they'd rather go on without it, record a decision (`<stage>-impeccable`, choice "없이 진행") and follow the fallback lines below.

## How the stages use it

Call it with the Skill tool: skill `impeccable:impeccable` (or `impeccable` if that is how it is listed), with the command and target as arguments. It reads `PRODUCT.md` and `DESIGN.md` at the project root and follows them.

| Stage | Command | Purpose | Fallback without impeccable |
| --- | --- | --- | --- |
| design | none: write `PRODUCT.md` yourself from the brief and PRD (template in the design skill) | impeccable's `init` would interview the person again; the brief already holds the answers | same |
| design | `shape <core screen>` | a design brief for the screen that does the brief's single job, saved to `.bumpist/briefs/<screen>.md` | write the brief yourself with the same seven headings |
| design | none for the comps: the pipeline writes them from reference DESIGN.md files (references.md) and the person picks on `choose.mjs`'s page | impeccable's `generate` and `live` need a running app, which doesn't exist yet | same |
| build | a plain request: "build `<route>` from `.bumpist/screens.json` entry `<id>`", naming the approved comp for the core screen | new work in the established world; it reads the craft floor before editing UI | follow bumpist-code `rules/30-design.md` and `rules/35-accessibility.md` |
| build | `harden <file>` · `clarify <file>` · `onboard <file>` | edge states, words on screen, first-run and empty states | bumpist-code rules only |
| build (last) | `polish <route>` | final pass on the screens the person will look at first, before verify checks them | skipped |
| verify | `audit <route or src/app>` | accessibility, performance, theming, responsive checks with scores | `pnpm lint` and the a11y test only |
| verify | `critique <route>` | design review plus its deterministic detector; reported as `visual-qa`, a warning until ADR-012 makes it blocking | skipped, reported as `skipped` |

## Keeping it inside the Bumpist world

- `DESIGN.md` names the bumpist-design theme and the reference design it was mapped from, and lists only Bumpist tokens. impeccable treats it as the visual authority, so it must not invent a new palette, fonts or radii. If it proposes one, keep the tokens and record the proposal as an open question for the person.
- App screens are impeccable's **Operate** mode (scanability over expression). A landing or marketing page is **Persuade**. Name the mode in the request.
- impeccable may ask questions. Answer from `.bumpist/` files when they hold the answer; pass the rest to the person as decision cards (see people.md), never as raw technical questions.
- Don't run `impeccable live`, `hooks`, `login` or `doctor` on the person's behalf unless they ask.
