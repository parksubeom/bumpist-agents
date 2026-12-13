---
name: plan
description: Stage 5 of the Bumpist pipeline. Break the approved screens and data model into an ordered list of small build tasks with checkable acceptance criteria (.bumpist/tasks.json) - sign-in and team setup, data access per entity, one task per screen, analytics events - so stage 6 can build them one by one. Use when the user runs /bumpist:plan or a service's scaffold is done.
---

# Bumpist stage 5 — plan

You write the work list that stage 6 follows. The person makes no decisions here unless something in the files contradicts itself. Read `${CLAUDE_PLUGIN_ROOT}/reference/people.md` first.

## Before you start

1. `.bumpist/state.json` must have `stage` `"scaffold"`. If it is earlier, stop and point to `/bumpist:start`. If `.bumpist/tasks.json` exists with tasks not done, say so and stop unless the person asks to plan again (then keep the done tasks and their ids).
2. Read `.bumpist/prd.md`, `.bumpist/screens.json`, `.bumpist/data-model.json`, `.bumpist/catalog.json`, `.bumpist/decisions.json` (especially `scaffold-data`), `PRODUCT.md`, `.bumpist/briefs/` and the project's `.claude/rules/next/project-structure.md` and `state-and-data.md`.

## Tasks

Write `.bumpist/tasks.json` (C4 tasks) with `$schema` `https://parksubeom.github.io/bumpist-agents/schemas/workspace/v0.json#/$defs/tasks`. Every task has `id` (kebab-case), `kind`, `title` (one plain sentence in the person's language), `dependsOn`, `acceptance`, `done: false` and `from: "plan"`.

Create these, in this order:

1. **infra — sign-in** (when any entity has `access`): email sign-in link with Supabase Auth, a session refresh in `middleware.ts` (`@supabase/ssr`; with more than one language, chained with the template's next-intl middleware in the same file), signed-out people sent to `/sign-in` and back afterwards, sign-out. With `BUMPIST_DATA=preview` (always in tests, and in the app when data is preview-only): a pretend sign-in that picks one of the sample people, clearly marked on screen as a preview.
2. **infra — team setup** (`tenancy: "team"`): after the first sign-in, a person without a team creates one; the database adds them as its first role (the trigger from stage 4 does this, don't duplicate it). When there is more than one role, an **invite** task: a Server Action in a server-only module that checks the caller is the team's first role (`bumpist_has_role`) and then adds the invited person with the service role key. That key goes only into `.env.local` and the hosting settings; the person pastes it there themselves, you never see it.
3. **api — one per entity**: in `src/entities/<entity>/` (FSD), types from the data model, reads for server components and Server Actions for writes (rules/next/state-and-data), with one set of function names served by Supabase or by the preview data, chosen by the data switch. Acceptance always includes: the browser never sends a user or team id to decide whose rows to read (the database's row-level security decides, DATA-001); the preview data follows the same ownership rules, and a test signs in as two sample people and shows neither sees the other's rows.
4. **screen — one per screen** in `.bumpist/screens.json`, with `screen` set to its id. `dependsOn`: the api tasks for its `entities`, and sign-in for screens behind it. Put the screen that does the brief's single job first among screens, then follow the PRD's user flows. Split a screen into two tasks only when it does two separate jobs; then both carry the same `screen`.
5. **infra — events**: the PRD's analytics events, sent with `@vercel/analytics` (`track`) from the place where each happens. Record `plan-analytics` as a pipeline decision. No personal data in events.
6. **infra — finishing**: not-found and error pages in the service's words, the page title and description from the brief, social preview image (consumer profile only).
7. **infra — end-to-end tests**: in `e2e/`, with `BUMPIST_DATA=preview` set in `playwright.config.ts`'s `webServer.env`: one test that walks the PRD's main flow, and `a11y.spec.ts`, tagged `@a11y`, that opens every route in `.bumpist/screens.json` (signed in as a sample person where needed) and fails on serious or critical `@axe-core/playwright` findings.

### Acceptance

Each acceptance line is a sentence someone can check by using the service or reading a test, in the person's language. For screen tasks always include:

- every state the screen lists (`ready`, `loading`, `empty`, `error`, `forbidden`) shows, using the exact words from `copy`;
- it works with a keyboard alone, and every field has a label;
- it fits a 375px wide phone (consumer) or a 1280px window (workspace) without sideways scrolling;
- the test file covers the states.

Write what the person will see, not how ("요청이 없으면 '아직 요청이 없어요'가 보인다"), and nothing you can't check.

### Size

A task is something you can build, test and commit in one go. If acceptance needs more than about eight lines, split it.

## Check and finish

1. `node "${CLAUDE_PLUGIN_ROOT}/scripts/validate.mjs" .bumpist/tasks.json .bumpist/screens.json .bumpist/state.json`. It checks that every screen has a task, every `dependsOn` exists and nothing depends on itself in a loop. Fix everything it reports.
2. Set `stage` to `"plan"` and `updatedAt`; validate state.
3. Tell the person in plain words: how many pieces of work there are, the order in a short list of titles, and what they'll be able to try first. No human check here; the next stage is `/bumpist:build`. Don't start it.

## Rules

- Only work that a Must feature, a screen, the data model or a rule needs. Nothing extra "for later".
- No new screens or data here. If a flow needs one, stop and say the design must change (`/bumpist:start` runs design again).
