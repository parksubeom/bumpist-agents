#!/usr/bin/env node
// Draws the comps the person picks from, so the agent never lays out a look of its own. Every option
// gets the same page: the core screen's words in one fixed arrangement. What differs between options
// comes only from the reference: its colors (through the option's bumpist-design theme), fonts, radii,
// type scale and the size of its buttons, inputs and cards (from the DESIGN.md front matter).
//
//   node specimen.mjs [.bumpist] <screen>    write .bumpist/comps/<screen>/<option>/index.html for every option
//   node specimen.mjs [.bumpist] <screen> --final <option> [--force]
//       copy the chosen option to .bumpist/comps/<screen>/final/ with its tokens and the open-licence
//       fonts its theme names (fonts/ and fonts.css), so oh-my-design and the preview see the real faces
//
// Input, written by the design stage:
//   .bumpist/comps/<screen>/options.json            the options and their references (see choose.mjs)
//   .bumpist/comps/<screen>/content.json            which words go where, as keys of the screen's copy:
//     { "lang": "ko", "service": "<key>", "badge": "<key>", "title": "<key>", "lead": "<key>",
//       "field": { "label": "<key>", "placeholder": "<key>" }, "primary": "<key>", "secondary": "<key>",
//       "note": "<key>", "nav": ["<key>"], "section": "<key>",
//       "items": [{ "title": "<key>", "body": "<key>", "status": "positive" | "notice" | "negative", "statusLabel": "<key>" }],
//       "message": "<key>" }
//     Only "service" and "title" are required. A key that isn't in the copy stops the run, so no word
//     on the page can be made up.
//   .bumpist/comps/<screen>/<option>/theme.tokens.json and tokens/tokens.css   the option's theme
//   .bumpist/references/<reference>/DESIGN.md       the reference (references.mjs get)
//   .bumpist/screens.json                           the screen's copy and the profile
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { FONTS, availableFonts, fontDir, fontFaceCss, fontsFor, getFonts } from "./fonts.mjs";

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const loadJson = (p) => JSON.parse(readFileSync(p, "utf8"));

/* ── Reading the reference ────────────────────────────────────── */

const unquote = (v) => {
  const t = v.trim();
  if ((t.startsWith("'") && t.endsWith("'")) || (t.startsWith('"') && t.endsWith('"'))) return t.slice(1, -1).replace(/''/g, "'");
  return t;
};

// The front matter of a DESIGN.md: nested maps of scalars, two spaces per level. Lists and block
// strings are skipped; nothing here needs them.
export function frontMatter(text) {
  const m = String(text ?? "").match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) return {};
  const root = {};
  const stack = [{ indent: -1, node: root }];
  let skipIndent = null;
  for (const raw of m[1].split(/\r?\n/)) {
    if (!raw.trim() || raw.trim().startsWith("#")) continue;
    const indent = raw.match(/^ */)[0].length;
    if (skipIndent !== null) {
      if (indent > skipIndent) continue;
      skipIndent = null;
    }
    const line = raw.trim();
    if (line.startsWith("- ")) continue;
    const kv = line.match(/^("[^"]+"|'[^']+'|[^:]+):(?:\s+(.*))?$/);
    if (!kv) continue;
    while (stack.length > 1 && indent <= stack[stack.length - 1].indent) stack.pop();
    const parent = stack[stack.length - 1].node;
    const key = unquote(kv[1]);
    const value = kv[2];
    if (value === undefined || value === "") {
      parent[key] = {};
      stack.push({ indent, node: parent[key] });
    } else if (/^[|>][-+]?$/.test(value.trim())) {
      skipIndent = indent;
    } else {
      parent[key] = unquote(value);
    }
  }
  return root;
}

const px = (v) => {
  const n = parseFloat(String(v ?? ""));
  return Number.isFinite(n) ? n : null;
};

const ROLES = {
  title: ["h1", "display", "display-lg", "display-md", "display-xl", "hero", "headline-lg", "headline", "heading-xl", "heading-1", "title-lg", "heading"],
  section: ["h2", "heading", "h3", "headline-md", "heading-2", "heading-lg", "title", "title-md", "subheading", "h4"],
  body: ["body", "body-md", "body-medium", "body-m", "paragraph", "text", "body-lg", "body1"],
  small: ["caption", "small", "body-sm", "body-small", "label", "navigation", "control", "footnote", "body2", "meta"],
};
const DEFAULTS = {
  title: { size: 32, weight: 700, line: "1.3" },
  section: { size: 20, weight: 600, line: "1.4" },
  body: { size: 16, weight: 400, line: "1.6" },
  small: { size: 13, weight: 400, line: "1.5" },
};

const lineHeight = (v, size) => {
  if (v == null) return null;
  const s = String(v).trim();
  if (/px$/.test(s)) return `${px(s)}px`;
  const n = parseFloat(s);
  if (!Number.isFinite(n)) return null;
  return n > 4 ? `${n}px` : String(n);
};
const letterSpacing = (v) => {
  if (v == null) return null;
  const s = String(v).trim();
  return /^-?\d*\.?\d+(px|em)$/.test(s) ? s : /^-?\d*\.?\d+$/.test(s) ? `${s}px` : null;
};

// The four text sizes the page uses, each traced to a key of the reference's `typography`.
export function typeScale(fm) {
  const t = fm.typography && typeof fm.typography === "object" ? fm.typography : {};
  const used = new Set();
  const out = {};
  for (const role of ["title", "section", "body", "small"]) {
    const key = ROLES[role].find((k) => t[k] && typeof t[k] === "object" && px(t[k].fontSize) && !used.has(k));
    if (!key) {
      out[role] = { ...DEFAULTS[role], from: "default" };
      continue;
    }
    used.add(key);
    const s = t[key];
    const size = px(s.fontSize);
    out[role] = {
      size,
      weight: Number(s.fontWeight) || DEFAULTS[role].weight,
      line: lineHeight(s.lineHeight, size) ?? DEFAULTS[role].line,
      tracking: letterSpacing(s.letterSpacing),
      from: `typography.${key}`,
    };
  }
  return out;
}

// The first component of a type, preferring names that say it is the main one.
function component(fm, type, prefer = /primary|main|cta|default/) {
  const c = fm.components && typeof fm.components === "object" ? fm.components : {};
  const list = Object.entries(c).filter(([name, v]) => v && typeof v === "object" && (v.type === type || (!v.type && name.includes(type))));
  return (list.find(([name]) => prefer.test(name)) ?? list[0] ?? [])[1] ?? null;
}

const typoOf = (v) => {
  const m = String(v ?? "").match(/(\d+(?:\.\d+)?)px\s*\/\s*(\d{3})/);
  return m ? { size: Number(m[1]), weight: Number(m[2]) } : null;
};
// Radii the comp linter accepts as they are; anything else goes through the theme's radius tokens.
const radiusOf = (v, token) => {
  const n = px(v);
  if (n === null) return token;
  if (n >= 999) return "9999px";
  if (n === 0) return "0";
  return token;
};
const PADDING = /^(\d+(\.\d+)?px|0)(\s+(\d+(\.\d+)?px|0)){0,3}$/;
const paddingOf = (v) => (PADDING.test(String(v ?? "").trim()) ? String(v).trim() : null);

// Sizes of the controls, each traced to the reference's `components`.
export function shapes(fm, profile = "consumer") {
  const base = profile === "workspace" ? 40 : 48;
  const button = component(fm, "button");
  const secondary = component(fm, "button", /secondary|ghost|outline|tertiary/);
  const input = component(fm, "input", /search|text|default|field/);
  const card = component(fm, "card");
  const bt = typoOf(button?.typography);
  return {
    button: {
      height: px(button?.height) ?? base,
      padding: paddingOf(button?.padding) ?? "0 20px",
      radius: radiusOf(button?.rounded, "var(--bp-sys-radius-control)"),
      size: bt?.size ?? null,
      weight: bt?.weight ?? 600,
      from: button ? "components (button)" : "default",
    },
    secondary: { radius: radiusOf(secondary?.rounded ?? button?.rounded, "var(--bp-sys-radius-control)") },
    input: {
      height: px(input?.height) ?? px(button?.height) ?? base,
      radius: radiusOf(input?.rounded, "var(--bp-sys-radius-control)"),
      padding: paddingOf(input?.padding) ?? "0 14px",
      from: input ? "components (input)" : "button height",
    },
    card: {
      padding: paddingOf(card?.padding) ?? (profile === "workspace" ? "16px" : "20px"),
      flat: /transparent|none/i.test(String(card?.backgroundColor ?? "")),
      radius: radiusOf(card?.rounded, "var(--bp-sys-radius-container)"),
      from: card ? "components (card)" : "default",
    },
  };
}

/* ── Words ────────────────────────────────────────────────────── */

const STATUS = ["positive", "notice", "negative"];

// Looks up every key of content.json in the screen's copy. Returns the words and the problems.
export function resolveContent(content, copy) {
  const problems = [];
  const word = (key, where, required = false) => {
    if (key === undefined || key === null || key === "") {
      if (required) problems.push(`content.json: ${where} is required`);
      return null;
    }
    if (typeof key !== "string") {
      problems.push(`content.json: ${where} must be a key of the screen's copy`);
      return null;
    }
    if (!Object.prototype.hasOwnProperty.call(copy, key)) {
      problems.push(`content.json: ${where} "${key}" is not a key of the screen's copy`);
      return null;
    }
    return String(copy[key]);
  };
  const c = content && typeof content === "object" ? content : {};
  const items = (Array.isArray(c.items) ? c.items : []).slice(0, 4).map((it, i) => {
    if (it?.status !== undefined && !STATUS.includes(it.status)) problems.push(`content.json: items[${i}].status must be ${STATUS.join(", ")}`);
    return {
      title: word(it?.title, `items[${i}].title`, true),
      body: word(it?.body, `items[${i}].body`),
      status: STATUS.includes(it?.status) ? it.status : null,
      statusLabel: word(it?.statusLabel, `items[${i}].statusLabel`),
    };
  });
  return {
    problems,
    words: {
      lang: typeof c.lang === "string" && /^[a-z]{2,3}(-[A-Za-z0-9]+)?$/.test(c.lang) ? c.lang : "ko",
      service: word(c.service, "service", true),
      badge: word(c.badge, "badge"),
      title: word(c.title, "title", true),
      lead: word(c.lead, "lead"),
      label: word(c.field?.label, "field.label"),
      placeholder: word(c.field?.placeholder, "field.placeholder"),
      primary: word(c.primary, "primary"),
      secondary: word(c.secondary, "secondary"),
      note: word(c.note, "note"),
      nav: (Array.isArray(c.nav) ? c.nav : []).slice(0, 4).map((k, i) => word(k, `nav[${i}]`)).filter(Boolean),
      section: word(c.section, "section"),
      items,
      message: word(c.message, "message"),
    },
  };
}

/* ── The page ─────────────────────────────────────────────────── */

const font = (stack) => String(stack ?? "system-ui, sans-serif");
const textCss = (t, family) =>
  [`font-family: ${family};`, `font-size: ${t.size}px;`, `font-weight: ${t.weight};`, `line-height: ${t.line};`, t.tracking ? `letter-spacing: ${t.tracking};` : ""].join(" ");

export function specimenHtml({ words, theme, type, shape, profile = "consumer", label = "" }) {
  const heading = font(theme?.inputs?.fontHeading);
  const body = font(theme?.inputs?.fontBody);
  const ws = profile === "workspace";
  const titleSize = ws ? type.title.size : `min(${type.title.size}px, 11vw)`;
  const css = `
* { box-sizing: border-box; }
html, body { margin: 0; }
body { background: var(--bp-sys-color-bg); color: var(--bp-sys-color-text); ${textCss(type.body, body)} word-break: keep-all; overflow-wrap: anywhere; -webkit-font-smoothing: antialiased; }
.bar { display: flex; align-items: center; gap: 12px; padding: 0 ${ws ? 32 : 20}px; height: ${ws ? 56 : 60}px; border-bottom: 1px solid var(--bp-sys-color-input); }
.brand { ${textCss({ ...type.body, weight: 700 }, heading)} }
.badge { ${textCss(type.small, body)} padding: 2px 8px; border-radius: var(--bp-sys-radius-control); background: color-mix(in srgb, var(--bp-sys-color-primary) 12%, transparent); color: var(--bp-sys-color-primary); }
.nav { display: none; margin-left: auto; gap: 20px; ${textCss(type.small, body)} color: var(--bp-sys-color-text-muted); }
.page { padding: ${ws ? "40px 32px" : "32px 20px 40px"}; display: grid; gap: ${ws ? 40 : 40}px; ${ws ? "grid-template-columns: minmax(0, 5fr) minmax(0, 6fr); align-items: start;" : ""} }
h1 { margin: 0; ${textCss(type.title, heading)} font-size: ${ws ? `${titleSize}px` : titleSize}; }
h2 { margin: 0 0 12px; ${textCss(type.section, heading)} }
h3 { margin: 0; ${textCss({ ...type.body, weight: Math.max(type.body.weight, 600) }, heading)} }
.lead { margin: 12px 0 0; color: var(--bp-sys-color-text-muted); }
.form { margin-top: 28px; display: grid; gap: 10px; }
.form label { display: grid; gap: 6px; ${textCss({ ...type.small, weight: 600 }, body)} }
input { height: ${shape.input.height}px; padding: ${shape.input.padding}; border-radius: ${shape.input.radius}; border: 1px solid var(--bp-sys-color-input); background: var(--bp-sys-color-surface-raised); color: var(--bp-sys-color-text); ${textCss(type.body, body)} width: 100%; }
input::placeholder { color: var(--bp-sys-color-text-muted); }
.actions { display: flex; flex-wrap: wrap; gap: 8px; }
.btn { height: ${shape.button.height}px; padding: ${shape.button.padding}; border-radius: ${shape.button.radius}; border: 1px solid transparent; ${textCss({ ...type.body, size: shape.button.size ?? type.body.size, weight: shape.button.weight }, body)} cursor: pointer; }
.primary { background: var(--bp-sys-color-primary); color: var(--bp-sys-color-primary-fg); ${ws ? "" : "flex: 1 1 100%;"} }
.secondary { background: var(--bp-sys-color-surface); color: var(--bp-sys-color-text); border-color: var(--bp-sys-color-input); border-radius: ${shape.secondary.radius}; ${ws ? "" : "flex: 1 1 100%;"} }
.btn:focus-visible, input:focus-visible { outline: 2px solid var(--bp-sys-color-focus-ring); outline-offset: 2px; }
.note { margin: 4px 0 0; ${textCss(type.small, body)} color: var(--bp-sys-color-text-muted); }
.items { list-style: none; margin: 0; padding: 0; display: grid; gap: 12px; }
.item { padding: ${shape.card.padding}; border-radius: ${shape.card.radius}; border: 1px solid var(--bp-sys-color-input); background: ${shape.card.flat ? "transparent" : "var(--bp-sys-color-surface-raised)"}; display: grid; gap: 6px; }
.item p { margin: 0; color: var(--bp-sys-color-text-muted); }
.item-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.chip { flex: none; ${textCss({ ...type.small, weight: 600 }, body)} padding: 2px 8px; border-radius: var(--bp-sys-radius-control); }
.chip.positive { color: var(--bp-sys-color-positive); background: color-mix(in srgb, var(--bp-sys-color-positive) 14%, transparent); }
.chip.notice { color: var(--bp-sys-color-notice); background: color-mix(in srgb, var(--bp-sys-color-notice) 14%, transparent); }
.chip.negative { color: var(--bp-sys-color-negative); background: color-mix(in srgb, var(--bp-sys-color-negative) 14%, transparent); }
.message { margin-top: 12px; padding: 12px 14px; border-radius: var(--bp-sys-radius-control); border: 1px solid color-mix(in srgb, var(--bp-sys-color-negative) 40%, transparent); background: color-mix(in srgb, var(--bp-sys-color-negative) 8%, transparent); color: var(--bp-sys-color-text); ${textCss(type.small, body)} }
.surface { background: var(--bp-sys-color-surface); border-radius: var(--bp-sys-radius-container); padding: ${ws ? 24 : 16}px; }
@media (min-width: 900px) { .nav { display: flex; } }
@media (prefers-reduced-motion: reduce) { * { transition: none !important; } }`;

  const w = words;
  const field = w.label || w.placeholder ? `<label>${esc(w.label ?? "")}<input type="text"${w.placeholder ? ` placeholder="${esc(w.placeholder)}"` : ""}></label>` : "";
  const buttons = [w.primary ? `<button type="button" class="btn primary">${esc(w.primary)}</button>` : "", w.secondary ? `<button type="button" class="btn secondary">${esc(w.secondary)}</button>` : ""]
    .filter(Boolean)
    .join("");
  const form = field || buttons || w.note ? `<div class="form">${field}${buttons ? `<div class="actions">${buttons}</div>` : ""}${w.note ? `<p class="note">${esc(w.note)}</p>` : ""}</div>` : "";
  const items = w.items.length
    ? `<ul class="items">${w.items
        .map(
          (it) =>
            `<li class="item"><div class="item-head"><h3>${esc(it.title)}</h3>${it.status && it.statusLabel ? `<span class="chip ${it.status}">${esc(it.statusLabel)}</span>` : ""}</div>${it.body ? `<p>${esc(it.body)}</p>` : ""}</li>`,
        )
        .join("")}</ul>`
    : "";
  const list = w.section || items || w.message ? `<section class="surface" aria-label="${esc(w.section ?? w.title)}">${w.section ? `<h2>${esc(w.section)}</h2>` : ""}${items}${w.message ? `<p class="message">${esc(w.message)}</p>` : ""}</section>` : "";

  return `<!doctype html>
<html lang="${esc(w.lang)}" data-theme="${esc(theme?.id ?? "")}" data-mode="light" data-profile="${ws ? "workspace" : "consumer"}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(w.service)} · ${esc(label)}</title>
<link rel="stylesheet" href="tokens/tokens.css">
<style>${css}
</style>
</head>
<body>
<header class="bar"><span class="brand">${esc(w.service)}</span>${w.badge ? `<span class="badge">${esc(w.badge)}</span>` : ""}${w.nav.length ? `<nav class="nav">${w.nav.map((n) => `<span>${esc(n)}</span>`).join("")}</nav>` : ""}</header>
<main class="page">
<section><h1>${esc(w.title)}</h1>${w.lead ? `<p class="lead">${esc(w.lead)}</p>` : ""}${form}</section>
${list}
</main>
</body>
</html>
`;
}

/* ── Command ──────────────────────────────────────────────────── */

function profileOf(doc, screen) {
  if (typeof doc.profile === "string") return doc.profile;
  const route = screen?.route ?? "/";
  const prefixes = Object.keys(doc.profile ?? {})
    .filter((q) => route === q || q === "/" || route.startsWith(q.endsWith("/") ? q : `${q}/`))
    .sort((a, b) => b.length - a.length);
  return prefixes.length ? doc.profile[prefixes[0]] : "consumer";
}

// Writes one specimen per option. Returns { written, problems, stacks }.
export function writeSpecimens(ws, screenId) {
  const problems = [];
  const dir = join(ws, "comps", screenId);
  const need = (p) => {
    if (!existsSync(p)) problems.push(`${p} not found`);
    return existsSync(p);
  };
  if (!/^[a-z0-9][a-z0-9-]*$/.test(String(screenId))) return { written: [], problems: [`"${screenId}" is not a screen id (kebab-case)`] };
  if (!need(join(ws, "screens.json"))) return { written: [], problems };
  const doc = loadJson(join(ws, "screens.json"));
  const screen = (doc.screens ?? []).find((s) => s.id === screenId);
  if (!screen) return { written: [], problems: [`screens.json has no screen "${screenId}"`] };
  if (!need(join(dir, "options.json")) || !need(join(dir, "content.json"))) return { written: [], problems };
  const profile = profileOf(doc, screen);
  const { words, problems: wordProblems } = resolveContent(loadJson(join(dir, "content.json")), screen.copy ?? {});
  if (wordProblems.length) return { written: [], problems: wordProblems };
  const options = loadJson(join(dir, "options.json")).options ?? [];
  const written = [];
  const stacks = [];
  for (const o of options) {
    const odir = join(dir, String(o.id));
    const themePath = join(odir, "theme.tokens.json");
    const refPath = join(ws, "references", String(o.reference), "DESIGN.md");
    if (!need(themePath) || !need(refPath)) continue;
    const fm = frontMatter(readFileSync(refPath, "utf8"));
    const theme = loadJson(themePath);
    stacks.push(theme?.inputs?.fontHeading, theme?.inputs?.fontBody);
    const html = specimenHtml({ words, theme, type: typeScale(fm), shape: shapes(fm, profile), profile, label: o.label });
    writeFileSync(join(odir, "index.html"), html);
    written.push(o.id);
  }
  return { written, problems, stacks: stacks.filter(Boolean) };
}

// Copies the chosen option to comps/<screen>/final/ for oh-my-design to draw on: its page, theme and
// tokens, plus the open-licence fonts its theme names (fonts/ and fonts.css, linked from the page).
// Returns { dir, fonts, problems }. An existing final page is kept unless force is set.
export function finalizeSpecimen(ws, screenId, optionId, { force = false } = {}) {
  const id = /^[a-z0-9][a-z0-9-]*$/;
  if (!id.test(String(screenId))) return { problems: [`"${screenId}" is not a screen id (kebab-case)`] };
  if (!id.test(String(optionId)) || optionId === "final") return { problems: [`"${optionId}" is not an option id`] };
  const src = join(ws, "comps", screenId, optionId);
  const missing = ["index.html", "theme.tokens.json", join("tokens", "tokens.css")].map((f) => join(src, f)).filter((p) => !existsSync(p));
  if (missing.length) return { problems: missing.map((p) => `${p} not found`) };
  const dir = join(ws, "comps", screenId, "final");
  if (existsSync(join(dir, "index.html")) && !force) return { problems: [`${join(dir, "index.html")} already exists (pass --force to replace it)`] };
  // One level at a time: recursive mkdir fails on some Windows paths with non-ASCII names.
  for (const d of [dir, join(dir, "tokens"), join(dir, "fonts")]) if (!existsSync(d)) mkdirSync(d);
  for (const f of readdirSync(join(src, "tokens"))) if (statSync(join(src, "tokens", f)).isFile()) copyFileSync(join(src, "tokens", f), join(dir, "tokens", f));
  for (const f of ["theme.tokens.json", "SOURCE.md"]) if (existsSync(join(src, f))) copyFileSync(join(src, f), join(dir, f));
  const theme = loadJson(join(src, "theme.tokens.json"));
  const wanted = [...new Set(["pretendard", ...fontsFor([theme?.inputs?.fontHeading, theme?.inputs?.fontBody].filter(Boolean))])];
  const fonts = availableFonts(ws, wanted);
  for (const f of fonts) copyFileSync(join(fontDir(ws), FONTS[f].file), join(dir, "fonts", FONTS[f].file));
  writeFileSync(join(dir, "fonts.css"), fontFaceCss(fonts, (file) => `fonts/${file}`) + "\n");
  let html = readFileSync(join(src, "index.html"), "utf8");
  const link = '<link rel="stylesheet" href="fonts.css">';
  if (!html.includes(link)) html = html.includes('<link rel="stylesheet" href="tokens/tokens.css">') ? html.replace('<link rel="stylesheet" href="tokens/tokens.css">', `${link}\n<link rel="stylesheet" href="tokens/tokens.css">`) : html.replace(/<head>/i, `<head>\n${link}`);
  writeFileSync(join(dir, "index.html"), html);
  return { dir, fonts, problems: [] };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const argv = process.argv.slice(2);
  const fi = argv.indexOf("--final");
  const option = fi >= 0 ? argv[fi + 1] : null;
  const force = argv.includes("--force");
  const args = argv.filter((x, i) => !x.startsWith("--") && !(fi >= 0 && i === fi + 1));
  const [a, b] = args;
  const ws = resolve(b ? a : ".bumpist");
  const screen = b ?? a;
  if (!screen || (fi >= 0 && !option)) {
    console.error("usage: node specimen.mjs [.bumpist] <screen> [--final <option> [--force]]");
    process.exit(2);
  }
  if (option) {
    const r = finalizeSpecimen(ws, screen, option, { force });
    if (r.problems.length) {
      console.log(`✗ ${screen}/${option} was not copied`);
      for (const p of r.problems) console.log(`  - ${p}`);
      process.exit(1);
    }
    console.log(`✓ ${screen}/final/index.html from ${screen}/${option} · fonts: ${r.fonts.join(", ") || "none (run specimen.mjs first to download them)"}`);
    process.exit(0);
  }
  const { written, problems, stacks } = writeSpecimens(ws, screen);
  if (problems.length) {
    console.log(`✗ comps for "${screen}" were not drawn`);
    for (const p of problems) console.log(`  - ${p}`);
    process.exit(1);
  }
  console.log(`✓ ${written.map((id) => `${screen}/${id}/index.html`).join(" · ")}`);
  // The page itself uses Pretendard; the comps use the open-licence faces their themes name.
  const { ready, failed } = await getFonts(ws, [...new Set(["pretendard", ...fontsFor(stacks)])]);
  if (ready.length) console.log(`✓ fonts: ${ready.join(", ")}`);
  for (const f of failed) console.log(`  ! font not downloaded, the comps show an installed face instead: ${f}`);
}
