---
name: design
description: Stage 3 of the Bumpist pipeline. Turn the approved spec into screens the person can see and pick before anything is built - product context for impeccable (PRODUCT.md), every screen with its blocks, components, states and words (.bumpist/screens.json), comps of the core screen drawn from real design systems (oh-my-design, awesome-design-md) that the person compares and picks in the browser, the chosen look as a bumpist-design theme through its contrast gate (DESIGN.md), and a preview page to approve. Use when the user runs /bumpist:design or a service's spec is approved.
---

# Bumpist stage 3 — design

You decide, with the person, what every screen shows and how the service looks, and show it to them before code exists. They pick the look by seeing it: comps of the core screen, each drawn in the design language of a real service. You never invent a look. Read `${CLAUDE_PLUGIN_ROOT}/reference/people.md`, `${CLAUDE_PLUGIN_ROOT}/reference/impeccable.md` and `${CLAUDE_PLUGIN_ROOT}/reference/references.md` first.

Scripts used here (all in `${CLAUDE_PLUGIN_ROOT}/scripts/`): `validate.mjs`, `doctor.mjs`, `references.mjs`, `build-theme.mjs`, `choose.mjs`, `preview.mjs`.

## Before you start

1. `node "${CLAUDE_PLUGIN_ROOT}/scripts/validate.mjs" .bumpist/state.json --approved spec`. If it fails, stop and say the spec has to be approved first (`/bumpist:spec`).
2. If `stage` is already `design` or later, say so and stop unless the person asks to redo the design.
3. `node "${CLAUDE_PLUGIN_ROOT}/scripts/doctor.mjs" --for design`. Handle a missing impeccable as impeccable.md says. The oh-my-design `hangul` skill is optional: pass its fix on once, and use it for Korean text when it is installed.
4. Read `.bumpist/brief.md`, `.bumpist/prd.md`, `.bumpist/data-model.json` and `.bumpist/decisions.json`.
5. Write `.bumpist/.gitignore` containing `.cache/` and `preview/` (downloads and generated pages stay out of the repository).
6. Run the default theme build once: `node "${CLAUDE_PLUGIN_ROOT}/scripts/build-theme.mjs" .bumpist --theme paper`. It downloads bumpist-design to `.bumpist/.cache/` (the paper theme and the catalog come from there) and writes paper's tokens to `.bumpist/tokens/`, replaced in step 7.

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

## 2. Ask about the screen, the references and the words

First shortlist reference candidates as references.md "Picking candidates" says (`references.mjs list`, `info`, `get`, read their Overviews). Then one decision card, three questions. Recommend from what the brief and PRD already say, and say why in the description.

1. **Where it's mostly used** → `profile`. Options: `휴대폰 (소비자형)`, `컴퓨터로 일하는 화면 (작업 공간형)`, `둘 다: 이용자 화면은 휴대폰, 관리 화면은 컴퓨터`. The last becomes a route map such as `{ "/": "consumer", "/admin": "workspace" }`.
2. **Which services' design to draw comps from** (multiSelect, four candidates). The question says one comp is made per pick and that two or three picks work best. Each option is a service's name; its description says what the screen will look like and why it fits. Other can name a service, a link or a brand color.
3. **Tone of the words on screen**. Options such as `친근한 해요체`, `정중한 합니다체`, `짧고 담백하게`. Recommend from the target user.

One pick: add the next best candidate yourself, so there are always at least two comps, and say which one you added. Four picks: make four. Record the answers (`design-profile`, `design-references`, `design-voice`, …).

## 3. The component catalog

Screens may only use components from `.bumpist/catalog.json` (C2).

- If the downloaded bumpist-design has the `@bumpist/ui` catalog (`.bumpist/.cache/bumpist-design/packages/ui/catalog.json`), copy it. Stage 4 installs `@bumpist/ui` at the catalog's `system.version`.
- Otherwise copy `${CLAUDE_PLUGIN_ROOT}/catalog/provisional.json`, the same sixteen components; stage 4 then builds them in the app from Radix primitives (ADR-003) and Bumpist tokens.
- Record a pipeline decision `design-catalog` saying which catalog was used and its version.

## 4. Screens: .bumpist/screens.json

1. From the PRD's `## Screens (draft)` and `## User flows`, list the screens the Must features need. If any entity in the data model has `access` (rows that belong to a person or a team, so people must sign in), add a `sign-in` screen at `/sign-in` (email sign-in link by default: an email field, a send button, a "메일을 확인해 주세요" message) even if the PRD didn't draw it. With `tenancy: "team"`, also add the screen where a new person creates their team (the entity whose `owner` is `"id"`), and, when there is more than one role, a screen where the team's first role invites others. If there are optional screens, ask one decision card (multiSelect): which of these also go in the first version.
2. Write `.bumpist/screens.json` (C4 screens) with `$schema` `https://parksubeom.github.io/bumpist-agents/schemas/workspace/v0.json#/$defs/screens`, `profile`, `theme` (`paper` for now; step 7 sets the chosen theme) and one entry per screen:
   - `id` (kebab-case), `route` (starts with `/`), `purpose` (one plain sentence).
   - `blocks`: the parts of the screen from top to bottom, in the person's language ("상단: 서비스 이름과 새 요청 버튼").
   - `components`: catalog names only. `Table` only on workspace screens; use a list of `Card` on consumer screens.
   - `states`: always `ready`; `loading` when it reads data; `empty` for every list; `error` when it talks to the server; `forbidden` when a role can't see it (from the data model's `access`).
   - `copy`: every word a person will read on that screen (title, buttons, labels, empty, error and forbidden messages) in the chosen tone. Real sentences, no placeholder text. Error messages say what happened and what to do.
   - `entities`: data model entities the screen reads or writes.
3. For the screen that does the brief's single job (the core screen), run impeccable `shape <screen id>` (Operate mode for app screens, Persuade for a landing page). Answer its questions from the files; pass only real product questions to the person as decision cards. Save the confirmed brief to `.bumpist/briefs/<screen id>.md`. Without impeccable, write the brief yourself with impeccable's seven headings (job and audience, outcome, direction, scope, states and ranges, interaction and layout, constraints and open decisions).

## 5. Comps of the core screen

Everything goes in `.bumpist/comps/<core screen id>/`, one folder per option (`a`, `b`, `c`, …), in the order of the person's picks. Follow references.md for every value.

1. `node "${CLAUDE_PLUGIN_ROOT}/scripts/references.mjs" get <picked ids>` (skip the ones already downloaded in step 2).
2. **Theme per option.** Map the reference onto `<option>/theme.tokens.json` with references.md's table, build it with `build-theme.mjs --input … --out <option>/tokens`, and write `<option>/SOURCE.md`.
3. **One HTML file per option**, `<option>/index.html`, the core screen in its `ready` state:
   - `<html lang="<language>" data-theme="<the option's theme id>" data-mode="light" data-profile="<profile>">` and `<link rel="stylesheet" href="tokens/tokens.css">` as its only stylesheet link. One `<style>` block for the rest. No scripts, no images or fonts from outside.
   - Content comes from the screen brief and its blocks; words come from the screen's `copy`, exactly. A sample result or list shows only data the brief or the person gave; never invented numbers, names or reviews.
   - Layout, density, type scale, component shapes, spacing steps and the Do's and Don'ts come from the option's reference DESIGN.md. Where the reference says nothing, use bumpist-design's default and the profile's spacing. Three options should look different because their references differ, not because you added ideas.
   - Colors, radii, shadow and fonts only as references.md "What a comp takes from the reference" says. No logos, names or closed brand faces of the reference.
   - Korean text: `word-break: keep-all`, and the reference's CJK rules and the `hangul` skill when available.
4. `options.json` in the screen folder:
   ```json
   { "screen": "<id>", "round": 1, "options": [
     { "id": "a", "reference": "<reference id>", "label": "<reference name> 디자인 참고", "summary": "<one plain sentence on what differs, e.g. 파일 놓는 칸이 첫 화면을 다 채워요>", "darkFrom": "reference" }
   ] }
   ```
   `darkFrom` says whether the dark colors came from the reference or from paper. A reference that documents only a dark UI also gets `"lightFrom": "paper"` (references.md).
5. `node "${CLAUDE_PLUGIN_ROOT}/scripts/choose.mjs" .bumpist <screen> --check`. Fix every problem it lists and run it again until it passes.

## 6. Let the person pick

1. Start the page in the background: `node "${CLAUDE_PLUGIN_ROOT}/scripts/choose.mjs" .bumpist <screen> --serve --open`. It serves only on this computer (127.0.0.1, a one-time key in the link), opens the browser, and ends when the person sends a choice or after 30 minutes.
2. Tell the person in a few plain lines: the comps are side by side at the size of the real screen. The top switch shows all of them bright, dark or following the device. `이 시안으로 보내기` picks one, the memo box takes what they'd change, and `다시 만들어 주세요` asks for new comps. Fonts show as installed on their computer. Then wait for the command to finish; don't ask anything meanwhile.
3. Its last line is the choice as JSON, also saved as `choice.json` in the screen folder: `{ "action": "choose" | "again", "option", "mode": "light" | "dark" | "system", "note" }`.
   - `choose`: record `design-comp` (option, its reference, the note) and `design-mode`, and go to step 7. A note on a chosen comp is a change to make in step 7.
   - `again`: record the note, change the comps the way it asks (other references only if it asks for them), set `round` to the next number, delete `choice.json`, check and serve again. After the third round, ask a decision card: keep going, take one of the current comps, or stop here.
   - Exit code 2 (no choice in time): ask a decision card: open the page again, or answer in chat.
   - The server can't start or the browser can't open: run `choose.mjs .bumpist <screen>` without `--serve`. It writes `.bumpist/preview/choose-<screen>.html`; open it (`cmd /c start "" "<path>"` on Windows, `open "<path>"` on macOS, `xdg-open "<path>"` on Linux) and ask one decision card: which comp (one option per comp, plus `다시 만들어 주세요`), and bright, dark or following the device.

## 7. Apply the choice

1. Make the change the note asks for in the chosen comp, if there is one, and run `--check` again.
2. Copy `<chosen option>/theme.tokens.json` to `.bumpist/theme.tokens.json`, set `id` to the service's short English name and `name` to the service name, and build it: `node "${CLAUDE_PLUGIN_ROOT}/scripts/build-theme.mjs" .bumpist`. `.bumpist/tokens/` then holds `tokens.css`, `tailwind.css`, `tokens.json` and `SOURCE`. The comp keeps its own tokens, so it still renders.
3. In `.bumpist/screens.json` set `theme` to that id, `mode` to the chosen mode, and on the core screen `comp` to `.bumpist/comps/<screen>/<option>/index.html`.
4. Write `design-theme` as a pipeline decision naming the reference and pointing at the option's `SOURCE.md`.

## 8. The visual world: DESIGN.md

Write `DESIGN.md` at the project root from `.bumpist/tokens/tokens.json`, the theme inputs, the catalog and the chosen reference. impeccable treats it as the visual authority, and the build stage matches the comp.

```markdown
# Design

## Overview
<service name> uses its own bumpist-design theme `<id>`, mapped from the <reference name> design system (see Reference design). Mode: <light / dark / follows the device>. Profile <consumer / workspace / route map>. Only Bumpist tokens exist: Tailwind's default colors, radii and shadows are reset.

## Reference design
<reference name> from <archive> (<link>), commit <short commit>. The design belongs to its company; it is used here as a reference only. Value sources: `.bumpist/comps/<screen>/<option>/SOURCE.md`. Approved comp: `.bumpist/comps/<screen>/<option>/index.html`.
- Layout and density: <the reference's Layout rules the comp follows>
- Type scale: <sizes, weights and line heights taken from its typography>
- Components: <button, input and card shapes taken from its Components>
- Do: <its Do's that apply here>
- Don't: <its Don'ts that apply here>

## Colors
| Token (Tailwind) | Role | Light | Dark |
<one row per color in tokens.json: bg, surface, surface-raised, fg (text), fg-muted, primary, on-primary, accent, on-accent, positive, notice, negative, focus-ring, input>

## Typography
Headings: <fontHeading>. Body: <fontBody>. A brand face appears only when its licence lets anyone install it. Sizes follow Reference design; body text never below 15px on consumer screens.

## Layout
consumer: 375px base, stack gap 24px, section 48px. workspace: 1280px base, stack gap 16px, section 32px, rows 40px. Use `gap-stack` and `py-section`.

## Shape and depth
Radius: `rounded-control` for controls, `rounded-container` for cards and dialogs (12 or 16px, UI-005). One overlay shadow: `shadow-overlay`.

## Components
<catalog component names with import paths and their one-line use>

## Rules
- No pure white backgrounds or pure black text (UI-003). Status colors only from positive, notice, negative (UI-010).
- Every state in .bumpist/screens.json exists in the UI. Words come from its `copy`.
- Screens follow Reference design's Do and Don't lists. Never copy the reference's logo, name, illustrations or a closed brand face.
- Don't add colors, fonts or radii. Propose changes to the person instead.
```

## 9. Check and show

1. Validate: `node "${CLAUDE_PLUGIN_ROOT}/scripts/validate.mjs" .bumpist/state.json .bumpist/data-model.json .bumpist/catalog.json .bumpist/screens.json .bumpist/decisions.json`. Fix everything it reports.
2. `node "${CLAUDE_PLUGIN_ROOT}/scripts/preview.mjs" .bumpist` writes `.bumpist/preview/index.html`: the chosen comp for the core screen, wireframes for the others. Open it for the person and tell them what to look at: each screen's parts, what it says when empty or broken, and that the other screens will be built in the chosen comp's look.

## Human check

1. Summarise in a few lines: the screens and what each is for, the chosen comp and its reference, the mode, the tone, and anything you decided for them (`제가 정한 것`).
2. Decision card: `이대로 좋아요 (추천)`, `화면이나 문구를 바꾸고 싶어요`, `다른 시안을 다시 고를래요`. On a change, update the files, validate, regenerate the preview and ask again; "다른 시안" goes back to step 6 with the current comps. Record each change as a decision.
3. Don't change `stage` before approval. On approval append `{ "stage": "design", "by": "<name>", "at": "<ISO time>" }` to `approvals`, set `stage` to `"design"` and `updatedAt`, and validate `.bumpist/state.json`.
4. Don't start stage 4.

## Rules

- No look of your own: every color, font, radius and layout rule comes from a reference DESIGN.md, bumpist-design's paper theme, or the person.
- Screens use only catalog components and only Bumpist tokens.
- No invented content: product names, numbers, testimonials and logos come from the person or stay out.
- Keep `screens.json` to the first version. Everything else goes to the PRD's `Could` or `Won't`.
