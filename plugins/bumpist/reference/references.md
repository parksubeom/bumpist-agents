# Reference designs

The design stage builds its comps on documented design systems of real services. The agent doesn't invent a look: every color, radius, font and layout rule in a comp traces back to a reference's DESIGN.md or to bumpist-design's paper theme. The agent doesn't write a comp's HTML either: `specimen.mjs` generates the options from the references, and oh-my-design draws the chosen one.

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

Copy `.bumpist/.cache/bumpist-design/packages/tokens/src/themes/paper.tokens.json` to `.bumpist/comps/<screen>/<option>/theme.tokens.json`. Set `id` to `<service id>-<option letter>` (lowercase, dashes), `name` to `<reference name> 참고`, remove `contrast` and `status`, and add the reference from its `SOURCE.json`:

```json
"reference": { "archive": "oh-my-design" | "awesome-design-md", "id": "<id>", "commit": "<commit>", "url": "<link>" }
```

bumpist-design's gate lets a theme with a `reference` keep the reference's radii. Then replace values from the reference:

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
| `inputs.radius` | the button and input radius in `rounded` or `components` (a whole number of px, 0 to 32) | 12 |
| `inputs.radiusContainer` | the card radius in `rounded` or `components` (0 to 32). A pill (9999px) stays in DESIGN.md; the specimen draws pills from `components`. | 16 |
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
| radius | 10 | rounded.button-medium 10px |
| radius container | 16 | rounded.card 16px |
| dark (all but primary) | paper | the reference documents no dark values |
```

## What a specimen takes from the reference

`specimen.mjs` draws every option on one fixed arrangement (a header, the screen's title, lead, field and buttons, then a few result cards), so what differs between options is only what their references say:

- **From the reference DESIGN.md front matter:** the type scale (`typography`: the title, section, body and small roles, each with size, weight, line height and letter spacing) and the control shapes (`components`: button and input height and padding, pill buttons, flat or filled cards). A role or shape the file doesn't give falls back to paper's.
- **From the option's tokens:** colors through `var(--bp-sys-color-*)`, radii through `var(--bp-sys-radius-*)`, and the theme's two font stacks.
- **From the service:** every word, through `content.json`, whose values are keys of the screen's `copy`.
- **Never:** the reference's logo, product name, mascot, illustrations, photos, page copy, or a brand face its licence keeps to the company.

Fonts: the specimens load open-licence faces that the theme stacks name (Pretendard, Inter, IBM Plex Sans) from `.bumpist/.cache/fonts/`, which `specimen.mjs` fills from jsDelivr. A face outside that list shows as the first face installed on the person's computer. Say so when you show them.

`node "${CLAUDE_PLUGIN_ROOT}/scripts/choose.mjs" .bumpist <screen> --check` refuses raw colors, fonts outside the theme, raw radii, scripts and outside files.

## What oh-my-design takes for the core screen

After the pick, oh-my-design draws the core screen once (`omd:landing` for a landing page, `omd:apply` on the chosen specimen for an app screen). It reads:

- `DESIGN.md` at the project root, written by `design-md.mjs`: the colors after the gate, the reference's type scale, radii, spacing and component shapes.
- The reference DESIGN.md that `DESIGN.md` points at: layout pattern and density, component anatomy, elevation, and the Do's and Don'ts.
- The screen's brief (`.bumpist/briefs/<screen>.md`), its `blocks`, and every word from `copy`.

Its own checks (`npx -y oh-my-design-cli@latest check render|contrast|landing <file>`) and the `omd-designer-review` sub-agent review the result. Korean text follows the reference's CJK Typesetting section when it has one, and oh-my-design's `hangul` skill.

## Credit

DESIGN.md gets a `## Reference design` section with the reference's name, archive, link and commit, and one line saying the design belongs to its company and is used as a reference. The archives' MIT license covers their files, not the companies' designs: that is why logos, names and closed brand faces stay out.
