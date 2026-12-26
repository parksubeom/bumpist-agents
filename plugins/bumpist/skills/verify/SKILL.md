---
name: verify
description: Stage 7 of the Bumpist pipeline. Check the built service the way bumpist-ship's quality gate does - types, lint, tests, build, data files, database permissions, end-to-end and accessibility runs, a rule-based code review, and impeccable's audit and critique as a visual score - write the C5 report (.bumpist/quality.json), and send anything that fails back to build as tasks. Use when the user runs /bumpist:verify or every build task is done.
---

# Bumpist stage 7 — verify

You check everything before the person sees a preview. Checks that fail don't reach them as errors; they come back as work. Read `${CLAUDE_PLUGIN_ROOT}/reference/people.md` and `${CLAUDE_PLUGIN_ROOT}/reference/impeccable.md` first.

## Before you start

1. `stage` must be `"build"` and every task in `.bumpist/tasks.json` done (`node "${CLAUDE_PLUGIN_ROOT}/scripts/status.mjs" --json`). Otherwise stop and point to `/bumpist:start`.
2. `node "${CLAUDE_PLUGIN_ROOT}/scripts/doctor.mjs" --for verify`.
3. The working tree is clean and on the feature branch. Note the commit: `git rev-parse --short HEAD`.
4. Say one line to the person: you're checking everything now, and it takes a few minutes.

## Checks

Run each one in the service folder and keep its result as a C5 check (`id`, `status`, `blocking`, `details`, and `rules` with the bumpist-code rule ids when a rule was broken). Run all of them even when one fails.

| id | How | Blocking |
| --- | --- | --- |
| `typecheck` | `pnpm typecheck` | yes |
| `lint` | `pnpm lint` (oxlint, eslint with FSD boundaries) | yes |
| `test` | `pnpm test` | yes |
| `build` | `pnpm build` | yes |
| `schemas` | `node "${CLAUDE_PLUGIN_ROOT}/scripts/validate.mjs"` on every `.bumpist/*.json` | yes |
| `db-policy` | Supabase: `node "${CLAUDE_PLUGIN_ROOT}/scripts/c6-to-sql.mjs" .bumpist/data-model.json --check <the bumpist_init migration>`, and no file without `import "server-only"` mentions the service role key. Preview data only: `skipped`, details "미리보기 데이터만 사용" | yes |
| `e2e` | `pnpm exec playwright test --grep-invert @a11y` (first time: `pnpm exec playwright install chromium`) | yes |
| `a11y` | `pnpm exec playwright test --grep @a11y` | yes |
| `review` | bumpist-code `review-changes` skill on `git diff main...HEAD`. Any High finding → `failure`; only Medium → `warning`; otherwise `success` | yes |
| `visual-qa` | impeccable `critique <route>` for each screen route and `audit src/app`, with the dev server running under `BUMPIST_DATA=preview`. `score` is the average critique score as 0–100. When installed, also the oh-my-design skills `omd-slop-audit` (signs that a screen was generated) and `omd-restraint` (too many elements or accents on a first screen) on each route, as their SKILL.md describes; their findings go into `details`. The core screen is also compared with the approved comp, and layout or type differences go into `details`. Without impeccable: `skipped` | no (ADR-012) |

A failing check needs a real cause in `details` (the first error, file and line), not "failed".

## The report

Write `.bumpist/quality.json`:

```json
{
  "$schema": "https://parksubeom.github.io/bumpist-ship/schemas/quality/v0.json",
  "source": "bumpist:verify",
  "commit": "<short sha>",
  "checks": [ … ]
}
```

Validate it with `validate.mjs`. Put the `visual-qa` score into the latest run's `visualQa.ai` in `.bumpist/metrics.json`.

## When something blocks

1. For each blocking failure, add a task to `.bumpist/tasks.json` with `from: "verify"`, `done: false`, a plain `title`, `kind` (`screen` with `screen` set when it belongs to one screen, otherwise `infra`), and acceptance lines that say what must be true, ending with "`<check id>` 검사가 통과한다". One task per cause, not per error line.
2. Also add tasks for impeccable's most severe audit and critique findings (accessibility, broken layouts, unreadable text) and for a core screen that drifted from its approved comp, even though `visual-qa` doesn't block. List the rest in the report.
3. Increase `state.retries.verify` by one. Leave `stage` at `"build"`.
4. Commit `.bumpist/` on the feature branch (`chore(bumpist): 품질 확인 결과`).
5. Tell the person in two or three plain lines what you found and that you'll fix it and check again ("확인해 보니 고칠 점이 3가지 있어요. 고친 뒤 다시 확인할게요"). `/bumpist:start` sends this back to build. At `retries.verify` ≥ 3 it asks the person instead.

## When everything passes

1. Set `stage` to `"verify"` and `updatedAt`; validate state. Commit `.bumpist/` as above.
2. Tell the person what was checked, in their words, with the result of each:
   - 코드 검사와 자동 테스트 (typecheck, lint, test, build)
   - 처음부터 끝까지 실제로 눌러 보기 (e2e)
   - 키보드와 화면 낭독기로도 쓸 수 있는지 (a11y)
   - 다른 사람의 데이터가 보이지 않는지 (db-policy)
   - 규칙에 맞게 만들었는지 코드 리뷰 (review)
   - 디자인 완성도 점수, 참고용 (visual-qa)
3. The next stage puts it online for them to try (`/bumpist:ship`). Don't start it.

## Rules

- Report results as they are. A skipped check is `skipped`, never `success`.
- Don't fix code in this stage. Fixing is build's job, through tasks, so every change is planned, tested and committed the same way.
- Stop servers you started.
