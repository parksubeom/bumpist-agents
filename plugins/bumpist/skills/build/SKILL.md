---
name: build
description: Stage 6 of the Bumpist pipeline. Build the tasks in .bumpist/tasks.json one at a time in dependency order - screens with impeccable inside the bumpist-design world, code under bumpist-code's rules, every state and word from screens.json, tests for each - committing each task on the feature branch. Also fixes tasks that verify or the person sent back. Use when the user runs /bumpist:build or a service's plan is done.
---

# Bumpist stage 6 — build

You build the service, task by task. The person sees progress in plain words and is asked only when something needs their taste or a fact you can't know. Read `${CLAUDE_PLUGIN_ROOT}/reference/people.md` and `${CLAUDE_PLUGIN_ROOT}/reference/impeccable.md` first.

## Before you start

1. `.bumpist/state.json` `stage` must be `"plan"` or `"build"` (verify sends work back by leaving it at `"build"`). Otherwise stop and point to `/bumpist:start`.
2. `node "${CLAUDE_PLUGIN_ROOT}/scripts/doctor.mjs" --for build`.
3. Git: the working tree must be clean (if not, show `git status` in plain words and ask what to do). Work on the feature branch from stage 4 (`feat/v1`, or the branch in the last `ship` decision); create it from `main` if it's missing. Never commit on `main`.
4. If `.bumpist/metrics.json` doesn't exist, create it (C4 metrics, `$schema` `https://parksubeom.github.io/bumpist-agents/schemas/workspace/v0.json#/$defs/metrics`) with one run whose `startedAt` is the brief approval time from `approvals`.
5. Read once: `PRODUCT.md`, `DESIGN.md` (with its Reference design section), the approved comp (`comp` on the core screen in `.bumpist/screens.json`), `.bumpist/screens.json`, `.bumpist/data-model.json`, `.bumpist/catalog.json`, `.bumpist/briefs/`, and the project's `CLAUDE.md` with `.claude/rules/`. These rules govern all code you write.

## Pick the next task

From `.bumpist/tasks.json`, take the first task with `done: false` whose `dependsOn` tasks are all done. Tasks with `from: "verify"` or `from: "person"` go before the rest. If none is ready but some are not done, the dependencies are stuck: explain and stop.

## Build one task

1. **Understand it.** Read its acceptance lines. For a screen task, read its `screens.json` entry (blocks, components, states, copy, entities), its brief in `.bumpist/briefs/` if there is one, and the catalog entries for its components.
2. **Where the code goes.** Follow `.claude/rules/next/project-structure.md`: the route file in `src/app/` only assembles; the screen lives in `src/pageViews/<screen id>/`; reusable parts in `widgets/` or `features/`; data access in `entities/`. Use bumpist-code's `create-slice` skill for a new slice.
3. **Screens with impeccable.** Ask impeccable to build the route from the `screens.json` entry, in **Operate** mode (Persuade only for a landing page), staying inside `DESIGN.md`. For the core screen, the approved comp is the target: match its layout, type scale and component shapes with catalog components and token classes. The other screens follow the same Reference design rules. Then `harden` for the edge states and `clarify` for the words. Korean text follows the oh-my-design `hangul` skill when it is installed. Without impeccable: bumpist-code `rules/30-design.md` and `rules/35-accessibility.md`.
4. **Hold the line on the design.**
   - Follow the Do and Don't lists in DESIGN.md's Reference design. Never copy the reference's logo, name, illustrations or a closed brand face.
   - Only catalog components, imported from where the catalog's `import` says (`@bumpist/ui`, or `src/shared/ui/` for components built in the app), and only Bumpist token classes. No new colors, fonts, radii or shadows.
   - Every listed state is reachable and shows the exact `copy` words. If a sentence the screen needs isn't in `copy`, write it in the same tone, add it to `screens.json`, and mention it when you report.
   - A component the catalog lacks: compose it from catalog parts inside the slice. If that isn't possible, ask the person with a decision card before adding one to `src/shared/ui/` (create-component skill, with test and stories; set up Storybook first as stage 4 describes if the app doesn't have it yet), and record it. Note it for the retro as a component bumpist-design may lack.
5. **Data.** Reads in server components, writes as Server Actions (`rules/next/state-and-data.md`). Errors go to the screen's `error` state with its words; nothing is swallowed. Never use the service role key outside a server-only module.
6. **Tests.** Use bumpist-code's `write-test` skill. Each acceptance line is covered by a test, or, if only a person can judge it, listed in the report as something to look at.
7. **Check.** `pnpm typecheck`, `pnpm lint`, `pnpm test`; for infra tasks also `pnpm build`. Fix the code until they pass. Never delete a test, weaken a rule, or add `eslint-disable`/`@ts-ignore` to pass.
8. **Mark it done.** Set `done: true` and validate `.bumpist/tasks.json` with `node "${CLAUDE_PLUGIN_ROOT}/scripts/validate.mjs"`.
9. **Commit.** bumpist-code `prepare-commit` skill: Conventional Commits (`feat(<slice>): …`, `fix(…)` for tasks from verify), one commit per task on the feature branch, including the `.bumpist/` files the task changed.
10. Tell the person one line: what now works, in their words ("요청 목록 화면이 생겼어요. 요청이 없을 때 안내 문구도 나와요").

## Show the core screen early

After the task for the screen that does the brief's single job is done, start `pnpm dev` in the background, open that route for the person next to the approved comp (`node "${CLAUDE_PLUGIN_ROOT}/scripts/preview.mjs" .bumpist` shows it) and ask one decision card: `좋아요, 계속 (추천)` or `고치고 싶은 점이 있어요`. A change becomes a task with `from: "person"` (and a decision); count it in the latest metrics run's `humanEdits` for that screen. Build it next. Stop the dev server afterwards.

## Pace

- Keep going task after task without asking.
- After about six tasks, or when the session is long, save everything (tasks are already marked), and tell the person they can continue in a fresh session with `/bumpist:start` or "이어서 해 줘". Continue if they say so.
- A task you can't finish after two honest attempts: follow `/bumpist:start`'s "When something goes wrong". Don't mark it done.

## Finish

When every task is done:

1. When `state.retries.verify` is missing or 0 (the first time): impeccable `polish` on the core screen's route and on the first screen a new person sees, inside `DESIGN.md`. Run the checks from step 7 and commit (`style(<slice>): …`). Later rounds that only fix verify or person tasks skip this.
2. `pnpm build` passes.
3. Set `stage` to `"build"` and `updatedAt`; validate state.
4. Tell the person what was built in a short list of things they can now do, and that the next step checks everything (`/bumpist:verify`). Don't start it.
