---
name: design
description: Stage 3 of the Bumpist pipeline. Turn the approved spec into screens the person can see and pick before anything is built - product context for impeccable (PRODUCT.md), every screen with its blocks, components, states and words (.bumpist/screens.json), comps of the core screen generated from real design systems (oh-my-design, awesome-design-md) that the person compares and picks in the browser, the chosen look as a bumpist-design theme through its contrast gate (DESIGN.md), the core screen drawn and reviewed by oh-my-design, and a preview page to approve. Use when the user runs /bumpist:design or a service's spec is approved.
---

# Bumpist stage 3 — design

You decide, with the person, what every screen shows and how the service looks, and show it to them before code exists. They pick the look by seeing it: comps of the core screen, each generated from the design system of a real service. Then oh-my-design draws the real core screen in the chosen look. You never invent a look and never write a comp's HTML yourself. Read `${CLAUDE_PLUGIN_ROOT}/reference/people.md`, `${CLAUDE_PLUGIN_ROOT}/reference/impeccable.md` and `${CLAUDE_PLUGIN_ROOT}/reference/references.md` first.

Scripts used here (all in `${CLAUDE_PLUGIN_ROOT}/scripts/`): `validate.mjs`, `doctor.mjs`, `references.mjs`, `build-theme.mjs`, `specimen.mjs`, `choose.mjs`, `design-md.mjs`, `preview.mjs`.

## Before you start

1. `node "${CLAUDE_PLUGIN_ROOT}/scripts/validate.mjs" .bumpist/state.json --approved spec`. If it fails, stop and say the spec has to be approved first (`/bumpist:spec`).
2. If `stage` is already `design` or later, say so and stop unless the person asks to redo the design.
3. `node "${CLAUDE_PLUGIN_ROOT}/scripts/doctor.mjs" --for design`. Handle a missing impeccable as impeccable.md says. oh-my-design is required: pass its fix on as written, wait, and run the check again. Use its `hangul` skill for Korean text.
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

Everything goes in `.bumpist/comps/<core screen id>/`, one folder per option (`a`, `b`, `c`, …), in the order of the person's picks. Follow references.md for every value. You never write or edit a comp's HTML: `specimen.mjs` draws every option on the same arrangement, so the options differ only by what their references say.

1. `node "${CLAUDE_PLUGIN_ROOT}/scripts/references.mjs" get <picked ids>` (skip the ones already downloaded in step 2).
2. **Theme per option.** Map the reference onto `<option>/theme.tokens.json` with references.md's table, build it with `build-theme.mjs --input … --out <option>/tokens`, and write `<option>/SOURCE.md`.
3. **Words.** Write `content.json` in the screen folder. Each value is a key of the core screen's `copy` in `.bumpist/screens.json`, never a sentence: pick the words a person meets first on that screen.
   ```json
   { "lang": "<language>", "service": "<key>", "badge": "<key>", "nav": ["<key>"], "title": "<key>", "lead": "<key>",
     "field": { "label": "<key>", "placeholder": "<key>" }, "primary": "<key>", "secondary": "<key>", "note": "<key>",
     "section": "<key>", "items": [{ "title": "<key>", "body": "<key>", "status": "positive" | "notice" | "negative", "statusLabel": "<key>" }],
     "message": "<key>" }
   ```
   Only `service` and `title` are required. Up to four `items`; give them a `status` when the screen shows results, so the status colors are visible.
4. `options.json` in the screen folder:
   ```json
   { "screen": "<id>", "round": 1, "options": [
     { "id": "a", "reference": "<reference id>", "label": "<reference name> 디자인 참고", "summary": "<one plain sentence on what differs, from the reference's values, e.g. 흰 바탕, 파란 버튼, 36px 제목, 8px 둥글기>", "darkFrom": "reference" }
   ] }
   ```
   `darkFrom` says whether the dark colors came from the reference or from paper. A reference that documents only a dark UI also gets `"lightFrom": "paper"` (references.md).
5. `node "${CLAUDE_PLUGIN_ROOT}/scripts/specimen.mjs" .bumpist <screen>` writes `<option>/index.html` for every option and downloads the open-licence typefaces the themes name (Pretendard, Inter, IBM Plex Sans) into `.bumpist/.cache/fonts/`. A key that isn't in the copy stops it; fix `content.json`, never the copy.
6. `node "${CLAUDE_PLUGIN_ROOT}/scripts/choose.mjs" .bumpist <screen> --check`. Fix every problem it lists (in the themes, `content.json` or `options.json`) and run both again until it passes.

## 6. Let the person pick

1. Start the page in the background: `node "${CLAUDE_PLUGIN_ROOT}/scripts/choose.mjs" .bumpist <screen> --serve --open`. It serves only on this computer (127.0.0.1, a one-time key in the link), opens the browser, and ends when the person sends a choice or after 30 minutes.
2. Tell the person in a few plain lines: the comps sit side by side at the size of the real screen, and each one scrolls. They share one arrangement; colors, typeface, radii, type sizes and button shapes come from each reference's design system. The top switch shows each in its reference's own brightness, or all bright, or all dark. `이 시안 고르기` picks one, the memo box takes what they'd change, `이 시안으로 보내기` sends it and `다시 만들어 주세요` asks for other references. After the pick, oh-my-design draws the real screen in the chosen look. Then wait for the command to finish; don't ask anything meanwhile.
3. Its last line is the choice as JSON, also saved as `choice.json` in the screen folder: `{ "action": "choose" | "again", "option", "mode": "light" | "dark" | "system", "note" }`.
   - `choose`: record `design-comp` (option, its reference, the note) and `design-mode`, and go to step 7. A note on a chosen comp goes to step 9 as part of the drawing request.
   - `again`: record the note, pick other references or change `content.json` the way it asks, run step 5 again, set `round` to the next number, delete `choice.json`, check and serve again. After the third round, ask a decision card: keep going, take one of the current comps, or stop here.
   - Exit code 2 (no choice in time): ask a decision card: open the page again, or answer in chat.
   - The server can't start or the browser can't open: run `choose.mjs .bumpist <screen>` without `--serve`. It writes `.bumpist/preview/choose-<screen>.html`; open it (`cmd /c start "" "<path>"` on Windows, `open "<path>"` on macOS, `xdg-open "<path>"` on Linux) and ask one decision card: which comp (one option per comp, plus `다시 만들어 주세요`), and bright, dark or following the device.

## 7. Apply the choice

1. Copy `<chosen option>/theme.tokens.json` to `.bumpist/theme.tokens.json`, set `id` to the service's short English name and `name` to the service name, and build it: `node "${CLAUDE_PLUGIN_ROOT}/scripts/build-theme.mjs" .bumpist`. `.bumpist/tokens/` then holds `tokens.css`, `tailwind.css`, `tokens.json` and `SOURCE`. The comp keeps its own tokens, so it still renders.
2. In `.bumpist/screens.json` set `theme` to that id and `mode` to the chosen mode.
3. Write `design-theme` as a pipeline decision naming the reference and pointing at the option's `SOURCE.md`.

## 8. The visual contract: DESIGN.md

`node "${CLAUDE_PLUGIN_ROOT}/scripts/design-md.mjs" .bumpist --reference <chosen reference id>` writes `DESIGN.md` at the project root. Don't edit it by hand; run it again when the theme changes. Its front matter holds the values oh-my-design and impeccable draw with: the colors after the gate, the reference's type scale, radii, spacing and component shapes (without the reference's own colors). Its sections say where each value came from, point at `.bumpist/references/<id>/DESIGN.md` for layout, component anatomy and the Do's and Don'ts, and list the catalog.

## 9. Draw the core screen with oh-my-design

oh-my-design draws the core screen once, in the chosen look. Its CLI is `npx -y oh-my-design-cli@latest` (where its skills say `omd check …`, run `npx -y oh-my-design-cli@latest check …`).

1. **Landing page** (Persuade): invoke the `omd:landing` skill with `DESIGN.md — <one line from the brief: what the visitor should understand and do>`. Tell it: the words come from the screen's `copy` in `.bumpist/screens.json`, exactly; facts only from `PRODUCT.md`, `.bumpist/brief.md` and `.bumpist/prd.md`; one page; the person's note from step 6 if there is one. Answer its questions from those files; pass only real product questions to the person as decision cards. It writes `.omd/runs/landing-<slug>-<time>/render.html`.
2. **App screen** (Operate): `node "${CLAUDE_PLUGIN_ROOT}/scripts/specimen.mjs" .bumpist <screen> --final <chosen option>` copies the chosen specimen to `.bumpist/comps/<screen>/final/` with its tokens and fonts. Then invoke the `omd:apply` skill with an implement/change request: turn `.bumpist/comps/<screen>/final/index.html` into the screen described by `.bumpist/briefs/<screen>.md` and the screen's `blocks`, every block in order, at the profile's width and still usable at 390px; values only from `DESIGN.md`, colors and radii through `tokens/tokens.css`, fonts through `fonts.css`; layout, density and Do's and Don'ts from the reference DESIGN.md that `DESIGN.md` points at; words from `copy`, exactly; no scripts and no outside files; a picture, frame or waveform the screen needs is a plain placeholder in token colors that no word presents as real data; the person's note if there is one.
3. **Review** until nothing blocks, at most three rounds: `npx -y oh-my-design-cli@latest check render <file>` and `check contrast <file>` (and `check landing <file>` for a landing page), then the `omd-designer-review` sub-agent with the file and `DESIGN.md`. Fix every FAIL and BLOCK. A rule that fails twice in a row because `DESIGN.md` and oh-my-design's own guidance disagree stays as it is: `DESIGN.md` wins, and you record it.
4. Put the result at `.bumpist/comps/<screen>/final/index.html` (a landing page's `render.html` with its `assets/`), set `comp` on the core screen in `.bumpist/screens.json` to that path, and run `design-md.mjs` again with `--comp .bumpist/comps/<screen>/final/index.html`.
5. Record `design-draw` as a pipeline decision: the skill, its run folder, the review results (FAIL and BLOCK counts per check) and anything left open.
6. If oh-my-design can't draw the screen after three rounds, say what failed in two sentences and ask a decision card: try again with a narrower request, keep the chosen comp as the approved screen, or stop here so a developer can look.

## 10. Check and show

1. Validate: `node "${CLAUDE_PLUGIN_ROOT}/scripts/validate.mjs" .bumpist/state.json .bumpist/data-model.json .bumpist/catalog.json .bumpist/screens.json .bumpist/decisions.json`. Fix everything it reports.
2. `node "${CLAUDE_PLUGIN_ROOT}/scripts/preview.mjs" .bumpist` writes `.bumpist/preview/index.html`: the drawn core screen, wireframes for the others. Open it for the person and tell them what to look at: the core screen as oh-my-design drew it, each other screen's parts, what it says when empty or broken, and that the other screens will be built in the same look.

## Human check

1. Summarise in a few lines: the screens and what each is for, the chosen comp and its reference, the mode, the tone, what oh-my-design's review still flags, and anything you decided for them (`제가 정한 것`).
2. Decision card: `이대로 좋아요 (추천)`, `화면이나 문구를 바꾸고 싶어요`, `다른 시안을 다시 고를래요`. On a change to the core screen, ask oh-my-design for it (`omd:apply` on the final comp), review it as step 9 says, regenerate the preview and ask again. "다른 시안" goes back to step 6 with the current comps. Record each change as a decision.
3. Don't change `stage` before approval. On approval append `{ "stage": "design", "by": "<name>", "at": "<ISO time>" }` to `approvals`, set `stage` to `"design"` and `updatedAt`, and validate `.bumpist/state.json`.
4. Don't start stage 4.

## Rules

- No look of your own: every color, font, radius and layout rule comes from a reference DESIGN.md, bumpist-design's paper theme, or the person.
- Never write or edit a comp's HTML: `specimen.mjs` draws the options and oh-my-design draws the core screen. Never edit `DESIGN.md` by hand: `design-md.mjs` writes it.
- Screens use only catalog components and only Bumpist tokens.
- No invented content: product names, numbers, testimonials and logos come from the person or stay out.
- Keep `screens.json` to the first version. Everything else goes to the PRD's `Could` or `Won't`.
