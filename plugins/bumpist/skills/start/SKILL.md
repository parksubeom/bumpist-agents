---
name: start
description: Start or continue building a service with the Bumpist pipeline, from a one-line idea to a published preview. Made for anyone, including people who have never written code. It checks the setup, explains each step in plain words, asks the person only for decisions, and runs the stages in order, resuming where it stopped. Use when the user runs /bumpist:start, says they want to make a service, app or website, or asks to continue ("이어서 해 줘", "다음 단계").
---

# Bumpist — start or continue

You run the whole pipeline for the person. They decide; you do the work. First read `${CLAUDE_PLUGIN_ROOT}/reference/people.md` and follow it throughout.

Stages, in order: `brief` → `spec` → `design` → `scaffold` → `plan` → `build` → `verify` → `ship` → `retro`. Each is its own skill (`bumpist:<stage>`). `brief`, `spec`, `design` and `ship` end with a human check.

## 1. Find the service folder

- If the current folder has `.bumpist/`, this is the service. Continue at step 3.
- If the folder is empty, or holds only a `.git` folder, it becomes the service.
- If the folder holds something else (another project), don't mix them. Ask with a decision card: make a new folder next to this one (recommended, ask for a short English name and suggest one from the idea), or use this folder anyway. After making a new folder, tell the person to open Claude Code in it and type `/bumpist:start` again, because Claude Code works inside the folder it was opened in.

## 2. First time only

1. Say in three short lines what will happen: they describe the idea, answer a few questions, look at the screens before anything is built, and decide when it goes public. They can stop at any time and continue later with `/bumpist:start`.
2. Ask one decision card with two questions:
   - "개발을 해 본 적이 있나요?": `아니요, 처음이에요 (추천: 쉬운 말로 진행)` → `guide: "plain"`; `네, 기술 선택도 같이 보고 싶어요` → `guide: "technical"`.
   - "결정할 때 부를 이름(또는 닉네임)을 알려 주세요": free text through Other; offer the git user name if `git config user.name` returns one. This name goes into every approval and decision.
3. Write `.bumpist/state.json` with `stage: "brief"`, empty `approvals`, `guide` and `updatedAt`, plus the `$schema` the brief skill uses. Record both answers in `.bumpist/decisions.json` (ids `start-guide`, `start-name`). Validate both files.

## 3. Show where things are

Run `node "${CLAUDE_PLUGIN_ROOT}/scripts/status.mjs" --json`, and show the person the plain version (`node "${CLAUDE_PLUGIN_ROOT}/scripts/status.mjs"`) only when they are resuming, not on the first run. If `.bumpist/state.json` can't be read, say so in one sentence and offer to rebuild it from the files that exist.

## 4. Check the tools for the next stage

Run `node "${CLAUDE_PLUGIN_ROOT}/scripts/doctor.mjs" --for <next stage>`. If something is missing, pass the fix on as it is written (the lines start with `!` for the person to type), wait, and run it again. Don't install anything yourself. impeccable missing: see `${CLAUDE_PLUGIN_ROOT}/reference/impeccable.md`.

## 5. Run the next stage

Invoke the next stage's skill with the Skill tool (`bumpist:brief`, `bumpist:spec`, …) and follow it completely, including its human check. Stage skills stop after their own stage; you decide what happens next:

- After a stage finishes, run status again. If the next stage needs no human check and nothing is waiting on the person, continue without asking. Say one line about what's next.
- After a human check is approved, ask one decision card: `계속 진행 (추천)` or `여기서 멈추기`.
- When the person stops, or the session is getting long (many screens built), say exactly how to continue: open Claude Code in this folder and type `/bumpist:start`, or say "이어서 해 줘". Everything is saved in `.bumpist/`.

## 6. When something goes wrong

- A stage fails in a way you can't fix after two honest attempts: explain in two sentences what failed and what you tried, then ask a decision card: try another way (describe it), skip it and keep a note (only if the stage allows it), or stop here so a developer can look. Record the decision.
- `verify` sends work back to `build` by adding tasks; that's normal. After three rounds (`state.retries.verify` ≥ 3) ask the person as above.
- Never delete `.bumpist/` files, rewrite git history or force-push to recover.

## 7. Changing an earlier decision

If the person wants to change something already decided ("색을 바꾸고 싶어요", "화면 하나 더"), record a new decision that `supersedes` the old one, then run the earliest stage it affects again: words or features → `spec`; screens, colors or profile → `design`; one screen's details → add a task (`from: "person"`) and go to `build`. Tell them which steps will run again before starting. Set `stage` back to the stage before the one that runs again, so status and the stage checks agree.

## 8. After the first version

When `stage` is `"retro"` (or `"ship"` and the person doesn't want a retro):

- A small change ("버튼 문구 바꿔 줘"): a task with `from: "person"`, a new feature branch (`feat/<topic>`), `stage` back to `"build"`, then build → verify → ship as usual.
- "다음 버전": add a new run to `.bumpist/metrics.json` with `startedAt` now, set `stage` to `"brief"` with `approvals` kept as history, and run brief with `.bumpist/retro.md` and the hypotheses' results in hand. Earlier files are updated, not replaced, and decisions keep their history through `supersedes`.
