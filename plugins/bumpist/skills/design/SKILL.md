---
name: design
description: Stage 3 of the Bumpist pipeline. Turn the approved spec into screens the person can see before anything is built - product context for impeccable (PRODUCT.md), the look (bumpist-design theme through its contrast gate, DESIGN.md), every screen with its blocks, components, states and words (.bumpist/screens.json), and a preview page to approve. Use when the user runs /bumpist:design or a service's spec is approved.
---

# Bumpist stage 3 — design

You decide, with the person, what every screen shows and how the service looks, and show it to them before code exists. Read `${CLAUDE_PLUGIN_ROOT}/reference/people.md` and `${CLAUDE_PLUGIN_ROOT}/reference/impeccable.md` first.

Scripts used here (all in `${CLAUDE_PLUGIN_ROOT}/scripts/`): `validate.mjs`, `doctor.mjs`, `build-theme.mjs`, `preview.mjs`.

## Before you start

1. `node "${CLAUDE_PLUGIN_ROOT}/scripts/validate.mjs" .bumpist/state.json --approved spec`. If it fails, stop and say the spec has to be approved first (`/bumpist:spec`).
2. If `stage` is already `design` or later, say so and stop unless the person asks to redo the design.
3. `node "${CLAUDE_PLUGIN_ROOT}/scripts/doctor.mjs" --for design`. Handle a missing impeccable as impeccable.md says.
4. Read `.bumpist/brief.md`, `.bumpist/prd.md`, `.bumpist/data-model.json` and `.bumpist/decisions.json`.
5. Write `.bumpist/.gitignore` containing `.cache/` and `preview/` (downloads and generated pages stay out of the repository).

## 1. Product context: PRODUCT.md

impeccable reads `PRODUCT.md` at the project root. Write it yourself from the brief and PRD, so the person isn't interviewed twice. Only confirmed facts; mark what you derived.

```markdown
# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack
delegated: Next.js (App Router), TypeScript, Tailwind CSS v4 with bumpist-design tokens, Supabase. The Bumpist pipeline's standard (bumpist-code Next.js track).

## Users
<brief: Target user>

## Product Purpose
<brief: Problem, the single job, and the success metrics in one short paragraph>

## Positioning
<only what the brief or the person said; otherwise "Undecided.">

## Operating Context
<PRD user flows as one paragraph: where and when people use it>

## Capabilities and Constraints
<PRD Must features, Won't list, Non-functional needs>

## Evidence on Hand
None yet. Do not invent testimonials, customers, numbers or logos.

## Product Principles
<three to five principles derived from the brief's hypotheses and the single job; end the section with "(derived from .bumpist/brief.md)">

## Accessibility & Inclusion
WCAG 2.2 AA (bumpist-code rules/35-accessibility.md). Text contrast is enforced by bumpist-design's token gate.
```

If `PRODUCT.md` already exists, update only the sections the brief or PRD changed.

## 2. Ask about the look and the words

One decision card, three questions. Recommend from what the brief and PRD already say, and say why in the description.

1. **Where it's mostly used** → `profile`. Options: `휴대폰 (소비자형)`, `컴퓨터로 일하는 화면 (작업 공간형)`, `둘 다: 이용자 화면은 휴대폰, 관리 화면은 컴퓨터`. The last becomes a route map such as `{ "/": "consumer", "/admin": "workspace" }`.
2. **Colors** → theme. Options: `기본 색 그대로 (추천: 바로 진행, 글자 대비 검사 통과)`, `우리 브랜드 색으로 (색 하나만 알려 주세요)`, `참고할 이미지나 사이트가 있어요`.
3. **Tone of the words on screen**. Options such as `친근한 해요체`, `정중한 합니다체`, `짧고 담백하게`. Recommend from the target user.

If they chose a brand color or a reference, ask for it next (a color name or code, an image path you can read, or a link). Record all answers (`design-profile`, `design-theme`, `design-voice`, …).

## 3. Build the colors through bumpist-design

The contrast and principle gate in bumpist-design decides whether colors are allowed. Never hand-write token CSS.

- Default colors: `node "${CLAUDE_PLUGIN_ROOT}/scripts/build-theme.mjs" .bumpist --theme paper`.
- Own colors: first run the default build once (it downloads bumpist-design to `.bumpist/.cache/`). Copy `.bumpist/.cache/bumpist-design/packages/tokens/src/themes/paper.tokens.json` to `.bumpist/theme.tokens.json` (C1), set `id` to the service's short English name and `name`, remove `contrast` and `status`, set `inputs.primary` (and `accent` if given) to the brand colors, and adjust the light and dark `sys.color` values to match. Then run `node "${CLAUDE_PLUGIN_ROOT}/scripts/build-theme.mjs" .bumpist`.
- When the gate refuses, it names each failing pair. Change only those colors, moving lightness and keeping the hue, and run again (at most five times). If the brand color itself had to change, tell the person in one plain sentence ("글자가 잘 보이도록 브랜드 색을 조금 진하게 했어요") and record a pipeline decision with `why: "bumpist-design gate: contrast 4.5:1"`.
- On success `.bumpist/tokens/` holds `tokens.css`, `tailwind.css`, `tokens.json` and `SOURCE`.

## 4. The component catalog

Screens may only use components from `.bumpist/catalog.json` (C2).

- If the downloaded bumpist-design has the `@bumpist/ui` catalog (`.bumpist/.cache/bumpist-design/packages/ui/catalog.json`), copy it. Stage 4 installs `@bumpist/ui` at the catalog's `system.version`.
- Otherwise copy `${CLAUDE_PLUGIN_ROOT}/catalog/provisional.json`, the same sixteen components; stage 4 then builds them in the app from Radix primitives (ADR-003) and Bumpist tokens.
- Record a pipeline decision `design-catalog` saying which catalog was used and its version.

## 5. Screens: .bumpist/screens.json

1. From the PRD's `## Screens (draft)` and `## User flows`, list the screens the Must features need. If any entity in the data model has `access` (rows that belong to a person or a team, so people must sign in), add a `sign-in` screen at `/sign-in` (email sign-in link by default: an email field, a send button, a "메일을 확인해 주세요" message) even if the PRD didn't draw it. With `tenancy: "team"`, also add the screen where a new person creates their team (the entity whose `owner` is `"id"`), and, when there is more than one role, a screen where the team's first role invites others. If there are optional screens, ask one decision card (multiSelect): which of these also go in the first version.
2. Write `.bumpist/screens.json` (C4 screens) with `$schema` `https://parksubeom.github.io/bumpist-agents/schemas/workspace/v0.json#/$defs/screens`, `profile`, `theme` (the theme id) and one entry per screen:
   - `id` (kebab-case), `route` (starts with `/`), `purpose` (one plain sentence).
   - `blocks`: the parts of the screen from top to bottom, in the person's language ("상단: 서비스 이름과 새 요청 버튼").
   - `components`: catalog names only. `Table` only on workspace screens; use a list of `Card` on consumer screens.
   - `states`: always `ready`; `loading` when it reads data; `empty` for every list; `error` when it talks to the server; `forbidden` when a role can't see it (from the data model's `access`).
   - `copy`: every word a person will read on that screen (title, buttons, labels, empty, error and forbidden messages) in the chosen tone. Real sentences, no placeholder text. Error messages say what happened and what to do.
   - `entities`: data model entities the screen reads or writes.
3. For the screen that does the brief's single job, run impeccable `shape <screen id>` (Operate mode for app screens, Persuade for a landing page). Answer its questions from the files; pass only real product questions to the person as decision cards. Save the confirmed brief to `.bumpist/briefs/<screen id>.md`. Without impeccable, write the brief yourself with impeccable's seven headings (job and audience, outcome, direction, scope, states and ranges, interaction and layout, constraints and open decisions).

## 6. The visual world: DESIGN.md

Write `DESIGN.md` at the project root from `.bumpist/tokens/tokens.json`, the theme inputs and the catalog. impeccable treats it as the visual authority.

```markdown
# Design

## Overview
<service name> uses the bumpist-design theme `<id>` (<light and dark>), profile <consumer / workspace / route map>. Only Bumpist tokens exist: Tailwind's default colors, radii and shadows are reset.

## Colors
| Token (Tailwind) | Role | Light | Dark |
<one row per color in tokens.json: bg, surface, surface-raised, fg (text), fg-muted, primary, on-primary, accent, on-accent, positive, notice, negative, focus-ring, input>

## Typography
Headings: <fontHeading>. Body: <fontBody>. Sizes follow the profile; body text never below 15px on consumer screens.

## Layout
consumer: 375px base, stack gap 24px, section 48px. workspace: 1280px base, stack gap 16px, section 32px, rows 40px. Use `gap-stack` and `py-section`.

## Shape and depth
Radius: `rounded-control` for controls, `rounded-container` for cards and dialogs (12 or 16px, UI-005). One overlay shadow: `shadow-overlay`.

## Components
<catalog component names with import paths and their one-line use>

## Rules
- No pure white backgrounds or pure black text (UI-003). Status colors only from positive, notice, negative (UI-010).
- Every state in .bumpist/screens.json exists in the UI. Words come from its `copy`.
- Don't add colors, fonts or radii. Propose changes to the person instead.
```

## 7. Check and show

1. Validate: `node "${CLAUDE_PLUGIN_ROOT}/scripts/validate.mjs" .bumpist/state.json .bumpist/data-model.json .bumpist/catalog.json .bumpist/screens.json .bumpist/decisions.json`. Fix everything it reports.
2. `node "${CLAUDE_PLUGIN_ROOT}/scripts/preview.mjs" .bumpist` writes `.bumpist/preview/index.html`. Open it for the person (`cmd /c start "" "<path>"` on Windows, `open "<path>"` on macOS, `xdg-open "<path>"` on Linux) and tell them what to look at: each screen's parts, what it says when empty or broken, and the colors.

## Human check

1. Summarise in a few lines: the screens and what each is for, the colors, the tone, and anything you decided for them (`제가 정한 것`).
2. Decision card: `이대로 좋아요 (추천)`, `화면을 바꾸고 싶어요`, `색이나 말투를 바꾸고 싶어요`. On a change, update the files, validate, regenerate the preview and ask again. Record each change as a decision.
3. Don't change `stage` before approval. On approval append `{ "stage": "design", "by": "<name>", "at": "<ISO time>" }` to `approvals`, set `stage` to `"design"` and `updatedAt`, and validate `.bumpist/state.json`.
4. Don't start stage 4.

## Rules

- Screens use only catalog components and only Bumpist tokens.
- No invented content: product names, numbers, testimonials and logos come from the person or stay out.
- Keep `screens.json` to the first version. Everything else goes to the PRD's `Could` or `Won't`.
