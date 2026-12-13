---
name: brief
description: Stage 1 of the Bumpist pipeline. Interview the user about a one-line product idea and write .bumpist/brief.md with the target user, the problem, hypotheses to test, success metrics and what is out of scope. Use when the user runs /bumpist:brief or starts a new service with the Bumpist pipeline.
---

# Bumpist stage 1 — brief

You turn a one-line idea into `.bumpist/brief.md`. Later stages refuse to start without it, so it must be complete and honest. Read `${CLAUDE_PLUGIN_ROOT}/reference/people.md` first: it says how to ask, how to record decisions and how plainly to talk.

## Steps

1. If `.bumpist/state.json` exists and `stage` is past `brief`, tell the user and stop unless they ask to redo it.
2. Ask at most five questions. Skip anything the idea already answers. Use decision cards (AskUserQuestion) wherever you can offer two to four likely answers drawn from the idea, so the person can click instead of write; "Other" stays open for their own words. Ask in plain words, in the person's language:
   - Who uses it, and in what moment of their day?
   - What do they do today instead, and what hurts about it?
   - What is the single job the first version must do well?
   - How will we know in two weeks after launch that it worked? (one or two numbers)
   - What will the first version deliberately not do?
3. Write `.bumpist/brief.md` with exactly these headings, in this order:
   `## Target user`, `## Problem`, `## Hypotheses` (each one falsifiable, numbered H1…), `## Success metrics` (each tied to a hypothesis, with a target and a time window), `## Out of scope`.
4. Write or update `.bumpist/state.json` to `{ "$schema": "https://parksubeom.github.io/bumpist-agents/schemas/workspace/v0.json#/$defs/state", "stage": "brief", "approvals": [], "updatedAt": "<ISO time>" }`, keeping `guide` if it is already there. A redone brief removes the current run's approvals, because they approved a different brief; approvals older than the latest run's `startedAt` in `.bumpist/metrics.json` stay as the history of earlier versions. Check it with `node "${CLAUDE_PLUGIN_ROOT}/scripts/validate.mjs" .bumpist/state.json` and fix what it reports. Record the answers the person picked on decision cards in `.bumpist/decisions.json` (ids `brief-<topic>`) and validate it.
5. Show the brief and ask the user to approve or edit it. Don't change anything in `.bumpist/state.json` before they approve. With `guide: "plain"`, show it as a short summary in plain words (who, what problem, the one job, how we'll know it worked, what we won't do) and offer the full file only if they want it.
6. On approval, append `{ "stage": "brief", "by": "<approver>", "at": "<ISO time>" }` to `approvals`, keep `stage` as `"brief"` and set `updatedAt`. `by` is the approver's name or handle; if you don't know it, ask for it together with the approval question. Run the validator again, then tell the user the next step is `/bumpist:spec` (or `/bumpist:start`, which carries on by itself). Do not start stage 2.

## Rules

- No invented facts about the market or users. If the user does not know, write it as a hypothesis.
- Metrics must be measurable with sign-up, activation and return events (the ops kit's defaults) unless the user names others.
- Keep the brief under one page.
