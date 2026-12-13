---
name: retro
description: Stage 9 of the Bumpist pipeline. Look back at one run from idea to production - timeline, what verify and the person sent back, AI versus human design scores, decisions - write .bumpist/retro.md with lessons and evidence-backed proposals for the Bumpist repositories, and set up the next version. Use when the user runs /bumpist:retro, after a service is published, or again 14 days later to count defects.
---

# Bumpist stage 9 — retro

You look back at what happened so the next service, and the Bumpist Suite itself, get better. Only facts from the files and git. Read `${CLAUDE_PLUGIN_ROOT}/reference/people.md` first.

## Before you start

`approvals` in `.bumpist/state.json` must include `ship`. If not, stop and point to `/bumpist:start`.

## Gather

- `.bumpist/metrics.json` (latest run): `startedAt`, `firstPreviewAt`, `firstProductionAt`, `humanEdits`, `visualQa`.
- `.bumpist/tasks.json`: how many tasks came from `plan`, `verify` and `person`, and for which screens.
- `state.retries.verify`, `.bumpist/quality.json`, `.bumpist/decisions.json` (count the person's and the pipeline's, and every `supersedes`).
- `git log` on `main` since the run started.

**14 days after `firstProductionAt`** (or when the person runs retro again then): count defects as `fix:` commits on `main` plus GitHub issues labelled `bug` opened since `firstProductionAt` (`gh issue list --label bug --state all --search "created:>=<date>"` when there is a repository), and store it as `defects14d`. Before 14 days, leave it out and say when to come back.

## Write .bumpist/retro.md

```markdown
# Retro: <service name> v<n>

## Timeline
아이디어 → 미리보기 <duration> → 공개 <duration>

## What went back
- verify: <count> rounds, <check ids and causes>
- 사람이 고친 것: <screen → count, what>

## Design score
AI (impeccable): <ai> · 사람: <human> → <what the gap suggests, or "한 번으로는 판단하기 이르다">

## Lessons
- <one line each, each tied to something above>

## Proposals
| Repository | Proposal | Evidence |
| --- | --- | --- |
| bumpist-code / bumpist-design / bumpist-ship / bumpist-agents | <change> | <task id, check, decision id or commit> |
```

A proposal without evidence doesn't go in. Typical ones: a rule that verify kept catching (bumpist-code), a component the catalog lacked or a color the gate kept refusing (bumpist-design), a check that should run in CI (bumpist-ship), a question the person found confusing (bumpist-agents).

## Decide (one card)

- "개선 제안을 Bumpist 저장소에 올릴까요?": `파일로만 남기기 (추천)` or `GitHub 이슈로 올리기 (각 저장소에 공개 글로 올라가요)`. Only if they pick the second: one `gh issue create --repo parksubeom/<repository>` per proposal, with the evidence and no personal data.
- With a repository: "회고 기록을 GitHub에도 올릴까요?": `올리기 (추천)` or `이 컴퓨터에만`. On yes: a branch `chore/bumpist-retro`, a commit, push and `gh pr create`. On no: commit on that branch locally.

Record both. Set `stage` to `"retro"` and `updatedAt`; validate state and metrics.

## Next version

Tell the person, in plain words, the two ways to go on:

- 작은 수정: just say what to change. It becomes a task (`from: "person"`) and goes through build, verify and ship again.
- 다음 버전: `/bumpist:start` and "다음 버전". A new metrics run starts, and brief runs again with this retro's lessons and the hypotheses' results.
