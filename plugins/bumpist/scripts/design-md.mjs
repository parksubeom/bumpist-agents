#!/usr/bin/env node
// Writes the service's DESIGN.md from the chosen theme, so the visual contract is generated and not
// typed by the agent. oh-my-design and impeccable read it before they draw: the front matter carries
// the values (colors after bumpist-design's contrast gate, the reference's type scale, radii, spacing
// and component shapes), the sections say where each value came from and what to read in the
// reference for layout and its Do's and Don'ts.
//
//   node design-md.mjs [.bumpist] --reference <id> [--comp <path>] [--out DESIGN.md]
//
// Reads .bumpist/theme.tokens.json, .bumpist/tokens/tokens.json, .bumpist/screens.json,
// .bumpist/catalog.json and .bumpist/references/<id>/{DESIGN.md,SOURCE.json}.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { frontMatter } from "./specimen.mjs";

const loadJson = (p) => JSON.parse(readFileSync(p, "utf8"));
const COLORS = ["bg", "surface", "surface-raised", "text", "text-muted", "primary", "primary-fg", "accent", "accent-fg", "positive", "notice", "negative", "focus-ring", "input"];
const TAILWIND = {
  bg: "bg-bg",
  surface: "bg-surface",
  "surface-raised": "bg-surface-raised",
  text: "text-fg",
  "text-muted": "text-fg-muted",
  primary: "bg-primary",
  "primary-fg": "text-on-primary",
  accent: "bg-accent",
  "accent-fg": "text-on-accent",
  positive: "text-positive",
  notice: "text-notice",
  negative: "text-negative",
  "focus-ring": "ring-focus-ring",
  input: "border-input",
};
// Fields of a reference component that hold its own colors. The service's colors come from the theme.
const COLOR_FIELDS = /^(backgroundColor|textColor|border|borderColor|hover|pressed|focus|active|shadow|color|background)$/i;
const HEADING = /^(h\d|display|headline|heading|title|hero)/i;

const q = (v) => `'${String(v).replace(/'/g, "''")}'`;

function yaml(obj, indent = 0) {
  const pad = " ".repeat(indent);
  return Object.entries(obj)
    .filter(([, v]) => v !== undefined && v !== null && !(typeof v === "object" && !Object.keys(v).length))
    .map(([k, v]) => (typeof v === "object" ? `${pad}${k}:\n${yaml(v, indent + 2)}` : `${pad}${k}: ${q(v)}`))
    .join("\n");
}

function profileOf(doc) {
  if (typeof doc.profile === "string") return doc.profile;
  const values = Object.values(doc.profile ?? {});
  return values[0] ?? "consumer";
}

export function designMd({ theme, tokens, screens, catalog, reference, source, compPath }) {
  const id = theme.id;
  const profile = profileOf(screens);
  const mode = ["light", "dark", "system"].includes(screens.mode) ? screens.mode : "light";
  const byMode = (m) => tokens?.[id]?.[m]?.[profile] ?? tokens?.[id]?.[m]?.consumer ?? {};
  const light = byMode("light");
  const dark = byMode("dark");
  const main = mode === "dark" ? dark : light;
  const fm = frontMatter(reference);
  const refName = fm.name ?? source?.id ?? "reference";
  const typography = {};
  for (const [k, v] of Object.entries(fm.typography ?? {})) {
    if (!v || typeof v !== "object") continue;
    typography[k] = { ...v, fontFamily: HEADING.test(k) ? theme.inputs?.fontHeading : theme.inputs?.fontBody };
  }
  const components = {};
  for (const [k, v] of Object.entries(fm.components ?? {})) {
    if (!v || typeof v !== "object") continue;
    components[k] = Object.fromEntries(Object.entries(v).filter(([f]) => !COLOR_FIELDS.test(f)));
  }
  const rounded = { control: main.radius?.control, container: main.radius?.container };
  if (Object.values(fm.rounded ?? {}).some((r) => parseFloat(r) >= 999)) rounded.full = "9999px";
  const head = {
    name: screens.service ?? theme.name ?? id,
    description: `bumpist-design theme ${id}, mapped from ${refName} (${source?.archive ?? "archive"} ${String(source?.commit ?? "").slice(0, 7)}). Colors are the ${mode === "dark" ? "dark" : "light"} values after the contrast gate; the other mode is in Colors.`.replace(/\s+\)/, ")"),
    colors: Object.fromEntries(COLORS.map((c) => [c, main.color?.[c]])),
    typography,
    rounded,
    spacing: Object.keys(fm.spacing ?? {}).length ? fm.spacing : { stack: main.space?.stack, section: main.space?.section },
    components,
  };
  const rows = COLORS.map((c) => `| \`--bp-sys-color-${c}\` | \`${TAILWIND[c]}\` | ${light.color?.[c] ?? "-"} | ${dark.color?.[c] ?? "-"} |`).join("\n");
  const list = (catalog?.components ?? []).map((c) => `- ${c.name} (\`${c.import}\`): ${c.use}`).join("\n");
  const refPath = `.bumpist/references/${source?.id ?? "<id>"}/DESIGN.md`;
  return `---
${yaml(head)}
---

# Design

## Overview
${head.name} uses its own bumpist-design theme \`${id}\`, mapped from the ${refName} design system. Mode: ${mode === "system" ? "follows the device" : mode}. Profile: ${typeof screens.profile === "string" ? screens.profile : JSON.stringify(screens.profile)}. Only these tokens exist. In code they are \`var(--bp-sys-color-<name>)\`, \`var(--bp-sys-radius-control)\`, \`var(--bp-sys-radius-container)\`, \`var(--bp-sys-shadow-overlay)\` and the Tailwind names in Colors. Tailwind's default colors, radii and shadows are reset.

## Reference design
${refName} from ${source?.archive ?? "its archive"} (${source?.url ?? ""}), commit ${String(source?.commit ?? "unknown").slice(0, 7)}. The design belongs to its company and is used here as a reference only.
- Values: only from this file's front matter and tables.
- Layout, density, component anatomy, Do's and Don'ts: read \`${refPath}\`.
- Approved comp: ${compPath ? `\`${compPath}\`` : "none yet"}.

## Colors
| Token | Tailwind | Light | Dark |
| --- | --- | --- | --- |
${rows}

## Typography
Headings: ${theme.inputs?.fontHeading ?? "-"}. Body: ${theme.inputs?.fontBody ?? "-"}. Sizes, weights, line heights and letter spacing: \`typography\` in the front matter, taken from the reference. A brand face appears only when its licence lets anyone install it. Body text never below 15px on consumer screens.

## Layout
consumer: 375px base, stack gap ${byMode("light").space?.stack ?? "24px"}, section ${byMode("light").space?.section ?? "48px"}. workspace: 1280px base. Use \`gap-stack\` and \`py-section\`, and the reference's spacing steps in the front matter.

## Shape and depth
Radius: \`rounded-control\` ${main.radius?.control ?? "-"} for controls, \`rounded-container\` ${main.radius?.container ?? "-"} for cards and dialogs, from the reference's \`rounded\`.${rounded.full ? " Pills: 9999px where the reference uses them." : ""} One overlay shadow: \`shadow-overlay\` (${main.shadow?.overlay ?? "-"}).

## Components
${list || "- See .bumpist/catalog.json."}

## Rules
- No pure white backgrounds or pure black text (UI-003). Status colors only from positive, notice, negative (UI-010).
- Every state in .bumpist/screens.json exists in the UI. Words come from its \`copy\`.
- Follow the reference's Do and Don't lists. Never copy its logo, name, illustrations, photos, page copy or a closed brand face.
- Don't add colors, fonts or radii. Propose changes to the person instead.
`;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const args = process.argv.slice(2);
  const take = (flag) => {
    const at = args.indexOf(flag);
    return at >= 0 ? args.splice(at, 2)[1] : null;
  };
  const ref = take("--reference");
  const comp = take("--comp");
  const out = take("--out") ?? "DESIGN.md";
  const ws = resolve(args[0] ?? ".bumpist");
  if (!ref) {
    console.error("usage: node design-md.mjs [.bumpist] --reference <id> [--comp <path>] [--out DESIGN.md]");
    process.exit(2);
  }
  const files = {
    theme: join(ws, "theme.tokens.json"),
    tokens: join(ws, "tokens", "tokens.json"),
    screens: join(ws, "screens.json"),
    reference: join(ws, "references", ref, "DESIGN.md"),
    source: join(ws, "references", ref, "SOURCE.json"),
  };
  const missing = Object.values(files).filter((p) => !existsSync(p));
  if (missing.length) {
    console.log("✗ DESIGN.md was not written");
    for (const p of missing) console.log(`  - ${p} not found`);
    process.exit(1);
  }
  const catalogPath = join(ws, "catalog.json");
  const text = designMd({
    theme: loadJson(files.theme),
    tokens: loadJson(files.tokens),
    screens: loadJson(files.screens),
    catalog: existsSync(catalogPath) ? loadJson(catalogPath) : null,
    reference: readFileSync(files.reference, "utf8"),
    source: { id: ref, ...loadJson(files.source) },
    compPath: comp,
  });
  writeFileSync(resolve(out), text);
  console.log(`✓ ${resolve(out)}`);
}
