# Reference designs

The design stage builds its comps on documented design systems of real services. The agent doesn't invent a look: every color, radius, font and layout rule in a comp traces back to a reference's DESIGN.md or to bumpist-design's paper theme.

## The archives

| Archive | What it holds | Path of one reference |
| --- | --- | --- |
| [oh-my-design](https://github.com/kwakseongjae/oh-my-design) (MIT) | DESIGN.md files with front matter (`colors`, `typography`, `rounded`, `spacing`, `components`, `fonts`), Korean products included. Each also has `reference.json` with catalog facts (category, country, primary color, verified date, design system name). Values nobody could confirm are left out. | `web/references/<id>/DESIGN.md` |
| [awesome-design-md](https://github.com/VoltAgent/awesome-design-md) (MIT) | DESIGN.md files in Google Stitch's format. | `design-md/<id>/DESIGN.md` |

`scripts/references.mjs` reads both without a token:

```
node "${CLAUDE_PLUGIN_ROOT}/scripts/references.mjs" list [--source omd|awesome]
node "${CLAUDE_PLUGIN_ROOT}/scripts/references.mjs" info <id>...
node "${CLAUDE_PLUGIN_ROOT}/scripts/references.mjs" get <id>... [--source omd|awesome] [--to .bumpist/references]
```

`get` tries oh-my-design first, pins the archive's current commit, and writes `.bumpist/references/<id>/DESIGN.md` with `SOURCE.json` (archive, commit, link, license, time). Comps and DESIGN.md cite that file.

## Picking candidates

1. Read the brief: who uses it, the single job, the language, phone or computer.
2. `list` both archives and shortlist by name; `info` the shortlist for category and country.
3. `get` the strongest five or six and read each Overview (Visual Theme, Primary tasks). Recommend references whose primary tasks look like the core screen's job. For a Korean service, prefer Korean products: their files carry CJK typesetting rules.
4. Offer four that differ from each other on one decision card (multiSelect). Each description says in one plain sentence what the screen will look like, taken from the reference's Overview ("흰 바탕에 파란 버튼 하나, 큰 글씨, 넓은 여백"), and why it fits this service. Fame is not a reason.
5. Other may name a service or a link. Find it in the archives (`info <id>`); if neither has it, say so and offer the closest ones. A brand color given through Other becomes `primary` in every option, recorded as the person's decision.

## Mapping a reference onto bumpist-design (C1)

Copy `.bumpist/.cache/bumpist-design/packages/tokens/src/themes/paper.tokens.json` to `.bumpist/comps/<screen>/<option>/theme.tokens.json`. Set `id` to `<service id>-<option letter>` (lowercase, dashes), `name` to `<reference name> 참고`, remove `contrast` and `status`, then replace values from the reference:

| C1 value | Take it from the reference | When the reference has none |
| --- | --- | --- |
| `inputs.primary`, light `primary`, light `focus-ring` | `colors.primary`: the color of the main action. When the file separates a logo or catalog color from the UI primary, use the UI primary. | Pick another reference. |
| light `primary-fg` | `on-primary` | paper's |
| `inputs.bg`, light `bg` | `canvas` or `background` | paper's |
| light `surface` | `surface`, or the quiet grey layer the Colors section names | paper's |
| light `surface-raised` | `card`, `elevated` or `raised`; often `canvas` when the page background is grey | paper's |
| `inputs.text`, light `text` | `foreground`, `text` or `ink` | paper's |
| `inputs.textMuted`, light `text-muted` | `muted`, `body` or the secondary text role | paper's |
| `inputs.accent`, light `accent` | a second brand hue used for highlights. Not an error red, not a grey. | paper's |
| light `accent-fg` | `on-accent` | paper's |
| light `input` | `border`, `input` or `divider` | paper's |
| `inputs.radius` | the control or card radius in `rounded`, moved to 12 or 16 (UI-005 allows only these) | 12 |
| `inputs.fontHeading`, `inputs.fontBody` | `fonts` and the "brand face, substitute, safe default" text, in this order: the Latin face (the brand face only when the file says its licence lets anyone install it, otherwise its substitute), the Hangul substitute (or paper's `Pretendard Variable` when the file names none and the service is Korean), the safe defaults, then `system-ui, sans-serif`. A brand face that can't be redistributed never goes in. | paper's |
| `inputs.motion` | the base duration in Motion & Easing | paper's |
| dark `sys.color` | the reference's dark values when it documents them: `darkFrom: "reference"` | paper's dark values with the reference's primary, made lighter until the gate passes: `darkFrom: "paper"` |

Some references document only a dark UI (their canvas is darker than their text). Map their values onto dark `sys.color` with the same table (`darkFrom: "reference"`), and fill light from paper with the reference's primary, made darker until the gate passes (`lightFrom: "paper"`). `inputs` then take paper's light values. The comp page tells the person which mode came from paper.

When the reference names a separate "main action" color (a filled button) next to its brand color, the action color is `primary` and the brand color is `accent`.

Status colors (positive, notice, negative) are derived by bumpist-design; don't map `danger` onto them.

Build each option on its own: `node "${CLAUDE_PLUGIN_ROOT}/scripts/build-theme.mjs" .bumpist --input .bumpist/comps/<screen>/<option>/theme.tokens.json --out .bumpist/comps/<screen>/<option>/tokens`. When the gate refuses a pair, change only the named colors' lightness and keep their hue, at most five runs. Of the two colors in a pair, change the one that came from paper first, so the reference's colors stay as they are. A pure white background (UI-003) moves to `#FEFEFE`. Never change a color the gate didn't name.

## SOURCE.md

Every option folder has a `SOURCE.md`. It starts with the reference id, archive, commit and link from `SOURCE.json`, then one table row per value above:

```markdown
| Value | Used | From |
| --- | --- | --- |
| light bg | #FEFEFE | colors.canvas #ffffff, moved off pure white (UI-003) |
| light primary | #1470F5 | colors.primary #3182f6, lightness lowered by the gate (4.5:1 with on-primary) |
| light surface | #F2F4F6 | colors.surface |
| radius | 12 | rounded.button-medium 10px and button-large 14px, moved to 12 (UI-005) |
| dark (all but primary) | paper | the reference documents no dark values |
```

## What a comp takes from the reference

- **From the reference DESIGN.md:** layout pattern and density (Layout), type scale (`typography`: size, weight, line height, letter spacing), component shapes (Components: button height, input style, card style), spacing steps (`spacing`), elevation, and its Do's and Don'ts.
- **From the service:** what is on the screen (`.bumpist/briefs/<screen>.md`) and every word (`copy` in `.bumpist/screens.json`).
- **From the tokens only:** colors through `var(--bp-sys-color-*)`, radii through `var(--bp-sys-radius-control)` and `var(--bp-sys-radius-container)`, the shadow through `var(--bp-sys-shadow-overlay)`, and the theme's two font stacks.
- **Never:** the reference's logo, product name, mascot, illustrations, photos, page copy, or a brand face its licence keeps to the company. The comp is this service drawn in the reference's design language, not a copy of the reference's page.
- Korean text follows the reference's CJK Typesetting section when it has one, and the oh-my-design `hangul` skill when it is installed.

`node "${CLAUDE_PLUGIN_ROOT}/scripts/choose.mjs" .bumpist <screen> --check` refuses raw colors, fonts outside the theme, raw radii, scripts and outside files.

Comps can't load web fonts, so the browser shows the first face of the stack that is installed on the person's computer. Say so when you show them. The built service loads the fonts.

## Credit

DESIGN.md gets a `## Reference design` section with the reference's name, archive, link and commit, and one line saying the design belongs to its company and is used as a reference. The archives' MIT license covers their files, not the companies' designs: that is why logos, names and closed brand faces stay out.
