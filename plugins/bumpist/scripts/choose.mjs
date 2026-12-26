#!/usr/bin/env node
// The person picks the look by seeing it. Shows the comps of one screen side by side at their real
// width, with a light/dark switch, and lets the person choose one in the browser (or ask for new ones).
//
//   node choose.mjs [.bumpist] <screen> --check              lint the comps, print problems, exit 1 on any
//   node choose.mjs [.bumpist] <screen> --serve [--open] [--port 0] [--timeout <minutes>]
//        serve the choice page on 127.0.0.1, wait for the person, write
//        .bumpist/comps/<screen>/choice.json, print it and exit 0 (exit 2 on timeout)
//   node choose.mjs [.bumpist] <screen>                       write .bumpist/preview/choose-<screen>.html
//        to look at only; the choice is then asked with a decision card
//
// Input, written by the design stage:
//   .bumpist/comps/<screen>/options.json   { screen, round, options: [{ id, reference, label, summary, darkFrom, lightFrom? }] }
//   .bumpist/comps/<screen>/<id>/index.html          one static first-viewport comp
//   .bumpist/comps/<screen>/<id>/theme.tokens.json   its bumpist-design theme (C1), built into <id>/tokens/
//   .bumpist/comps/<screen>/<id>/SOURCE.md           where every token value came from
//   .bumpist/references/<reference>/SOURCE.json      the reference DESIGN.md it follows (references.mjs)
// A comp may only use its theme's tokens and fonts: a raw color, a font the theme doesn't name, a script
// or an outside file stops the page, because that is a look nobody chose.
import { spawn } from "node:child_process";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, parse, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { FONTS, availableFonts, fontDir, fontFaceCss, fontsFor } from "./fonts.mjs";

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const loadJson = (p) => JSON.parse(readFileSync(p, "utf8"));
const MODES = ["light", "dark", "system"];
const NOTE_MAX = 2000;

// Non-recursive on purpose: recursive fs calls crash Node 24 on Windows paths with non-ASCII characters.
function mkdirs(p) {
  const target = resolve(p);
  const { root } = parse(target);
  let cur = root;
  for (const part of target.slice(root.length).split(/[\\/]/).filter(Boolean)) {
    cur = join(cur, part);
    if (!existsSync(cur)) mkdirSync(cur);
  }
}

/* ── Comps ────────────────────────────────────────────────────── */

// Sets data-mode on the <html> tag and points relative files at the comp's folder, so they still load
// when the comp is shown through srcdoc. Relative href and src attributes are rewritten too: Chrome's
// preload scanner fetches them against the parent page before it reads the <base>.
const RELATIVE_URL = /^(?![a-z][a-z0-9+.-]*:|\/|#|\?)./i;
export function withMode(html, mode, baseHref) {
  let out = html.replace(/<html\b([^>]*)>/i, (_, attrs) => {
    const rest = attrs.replace(/\sdata-mode\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/i, "");
    return `<html${rest} data-mode="${mode}">`;
  });
  if (baseHref) {
    out = out.replace(/(\s(?:href|src)\s*=\s*)(["'])([^"']*)\2/gi, (m, pre, q, v) =>
      RELATIVE_URL.test(v) ? `${pre}${q}${esc(baseHref)}${v.replace(/^\.\//, "")}${q}` : m,
    );
    const base = `<base href="${esc(baseHref)}">`;
    out = /<head\b[^>]*>/i.test(out) ? out.replace(/<head\b[^>]*>/i, (h) => `${h}${base}`) : `${base}${out}`;
  }
  return out;
}

const normFont = (v) =>
  String(v ?? "")
    .toLowerCase()
    .replace(/["']/g, "")
    .replace(/\s*!important\s*$/, "")
    .split(",")
    .map((s) => s.trim().replace(/\s+/g, " "))
    .filter(Boolean)
    .join(",");

const COLOR_LITERAL = /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\s*\(/i;
const RADIUS_OK = /^(?:0|0px|50%|9{3,}px|inherit|initial|unset|)$/i;
const NAMED_OK = /^(?:transparent|currentcolor|inherit|initial|unset|none)$/i;
const COLOR_PROPS = /(?:^|-)(?:color|background|border|outline|shadow|fill|stroke|caret|accent|decoration|column-rule)(?:-|$)/i;
const GENERIC_ONLY = /^(?:(?:serif|sans-serif|monospace|system-ui|ui-sans-serif|ui-serif|ui-monospace)(?:,|$))+$/;
const CSS_NAMED_COLORS = /\b(?:white|black|red|blue|green|gray|grey|silver|navy|orange|yellow|purple|pink|teal|aqua|lime|maroon|olive|fuchsia|gold|beige|ivory|tan|brown|crimson|coral|salmon|indigo|violet)\b/i;

function declarations(css) {
  const out = [];
  const text = css.replace(/\/\*[\s\S]*?\*\//g, "");
  for (const m of text.matchAll(/(?:^|[;{])\s*(-{0,2}[a-z][a-z0-9-]*)\s*:\s*([^;{}]+)/gi)) out.push({ prop: m[1].toLowerCase(), value: m[2].trim() });
  return out;
}

// Problems that mean the comp shows something the theme and the reference don't account for.
export function lintComp(html, { themeId, fonts = [] } = {}) {
  const problems = [];
  const htmlTag = html.match(/<html\b[^>]*>/i)?.[0] ?? "";
  const theme = htmlTag.match(/\sdata-theme\s*=\s*["']?([^"'\s>]+)/i)?.[1];
  if (!htmlTag) problems.push("no <html> tag");
  else if (themeId && theme !== themeId) problems.push(`<html data-theme> is "${theme ?? ""}", expected "${themeId}" (the comp's theme id)`);
  const links = [...html.matchAll(/<link\b[^>]*>/gi)].map((m) => m[0]);
  if (!links.some((l) => /rel\s*=\s*["']?stylesheet/i.test(l) && /href\s*=\s*["']?(?:\.\/)?tokens\/tokens\.css["'\s>]/i.test(l)))
    problems.push('missing <link rel="stylesheet" href="tokens/tokens.css">');
  for (const l of links) if (/href\s*=\s*["']?(?:https?:)?\/\//i.test(l)) problems.push(`outside file: ${l}`);
  if (/<script\b/i.test(html)) problems.push("scripts are not allowed in a comp");
  for (const m of html.matchAll(/\b(?:src|srcset)\s*=\s*["']?((?:https?:)?\/\/[^"'\s>]+)/gi)) problems.push(`outside file: ${m[1]}`);

  const css = [
    ...[...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]),
    ...[...html.matchAll(/\sstyle\s*=\s*"([^"]*)"/gi)].map((m) => `;${m[1]}`),
    ...[...html.matchAll(/\sstyle\s*=\s*'([^']*)'/gi)].map((m) => `;${m[1]}`),
  ].join("\n");
  if (/@import\b/i.test(css)) problems.push("@import is not allowed; the only stylesheet is tokens/tokens.css");
  if (/url\(\s*["']?(?:https?:)?\/\//i.test(css)) problems.push("outside file in url()");
  const allowedFonts = new Set(fonts.map(normFont));
  for (const { prop, value } of declarations(css)) {
    const shown = `${prop}: ${value}`;
    if (prop.startsWith("--")) {
      if (COLOR_LITERAL.test(value)) problems.push(`custom property with a raw color: ${shown}`);
      continue;
    }
    if (COLOR_LITERAL.test(value)) problems.push(`raw color: ${shown} (use var(--bp-sys-color-…))`);
    else if (COLOR_PROPS.test(prop) && CSS_NAMED_COLORS.test(value.replace(/var\([^)]*\)/g, "")))
      problems.push(`named color: ${shown} (use var(--bp-sys-color-…))`);
    if (prop === "font") problems.push(`font shorthand: ${shown} (use font-family with the theme's fonts)`);
    if (/^border(?:-[a-z]+)*-radius$/.test(prop) && !/var\(--bp-sys-radius-/.test(value) && !value.split(/[\s/]+/).every((t) => RADIUS_OK.test(t)))
      problems.push(`raw radius: ${shown} (use var(--bp-sys-radius-control) or var(--bp-sys-radius-container); 0, 50% and 999px are fine)`);
    if (prop === "font-family" && !NAMED_OK.test(value) && !GENERIC_ONLY.test(normFont(value)) && !allowedFonts.has(normFont(value)))
      problems.push(`font not in the theme: ${shown} (theme fonts: ${fonts.join(" | ")})`);
  }
  return [...new Set(problems)];
}

// Reads options.json and every comp. Problems are collected, not thrown, so --check can list them all.
export const validScreenId = (id) => typeof id === "string" && /^[a-z0-9][a-z0-9-]*$/.test(id);

export function readComps(ws, screen) {
  if (!validScreenId(screen)) return { problems: [`"${screen}" is not a screen id (kebab-case)`], options: [] };
  const problems = [];
  const dir = join(ws, "comps", screen);
  const optionsPath = join(dir, "options.json");
  if (!existsSync(optionsPath)) return { problems: [`${optionsPath} not found`], options: [] };
  let doc;
  try {
    doc = loadJson(optionsPath);
  } catch (e) {
    return { problems: [`options.json: invalid JSON (${e.message})`], options: [] };
  }
  const list = Array.isArray(doc.options) ? doc.options : [];
  if (list.length < 2) problems.push("options.json: needs at least 2 options");
  const ids = new Set();
  const options = list.map((o, i) => {
    const where = `options[${i}]`;
    if (!/^[a-z]$/.test(o.id ?? "")) problems.push(`${where}.id: one lowercase letter (a, b, c)`);
    if (ids.has(o.id)) problems.push(`${where}.id: "${o.id}" is used more than once`);
    ids.add(o.id);
    for (const k of ["reference", "label", "summary"]) if (!o[k]) problems.push(`${where}.${k}: missing`);
    if (!["reference", "paper"].includes(o.darkFrom)) problems.push(`${where}.darkFrom: "reference" or "paper"`);
    if (o.lightFrom !== undefined && !["reference", "paper"].includes(o.lightFrom)) problems.push(`${where}.lightFrom: "reference" or "paper"`);
    if (o.darkFrom === "paper" && o.lightFrom === "paper") problems.push(`${where}: darkFrom and lightFrom can't both be "paper" (the reference has to give one of them)`);
    const odir = join(dir, o.id ?? "_");
    const read = (name) => (existsSync(join(odir, name)) ? readFileSync(join(odir, name), "utf8") : null);
    const html = read("index.html");
    const themeText = read("theme.tokens.json");
    if (html === null) problems.push(`${o.id}/index.html not found`);
    if (themeText === null) problems.push(`${o.id}/theme.tokens.json not found`);
    if (!existsSync(join(odir, "tokens", "tokens.css"))) problems.push(`${o.id}/tokens/tokens.css not found (build-theme.mjs --input … --out …)`);
    if (!existsSync(join(odir, "SOURCE.md"))) problems.push(`${o.id}/SOURCE.md not found (where each token value came from)`);
    let theme = null;
    try {
      theme = themeText ? JSON.parse(themeText) : null;
    } catch (e) {
      problems.push(`${o.id}/theme.tokens.json: invalid JSON (${e.message})`);
    }
    let source = null;
    const sourcePath = join(ws, "references", o.reference ?? "_", "SOURCE.json");
    if (!existsSync(sourcePath)) problems.push(`${where}.reference: ${sourcePath} not found (references.mjs get ${o.reference})`);
    else source = loadJson(sourcePath);
    const fonts = [theme?.inputs?.fontHeading, theme?.inputs?.fontBody].filter(Boolean);
    if (html !== null) for (const p of lintComp(html, { themeId: theme?.id, fonts })) problems.push(`${o.id}/index.html: ${p}`);
    return { ...o, html: html ?? "", themeId: theme?.id, source, dir: odir, fontIds: fontsFor(fonts) };
  });
  return { problems, options, round: Number.isInteger(doc.round) ? doc.round : 1, screen: doc.screen ?? screen };
}

/* ── The page ─────────────────────────────────────────────────── */

const PROFILE = { consumer: { width: 375, height: 720, scale: 1 }, workspace: { width: 1280, height: 800, scale: 0.42 } };

// The mode a comp is shown in by default: the one its reference documents.
export const nativeMode = (o) => (o.lightFrom === "paper" ? "dark" : "light");

// Adds @font-face rules to a comp, so it shows the reference's open-licence typeface.
export function withFonts(html, css) {
  if (!css) return html;
  const style = `<style data-bumpist-fonts>${css}</style>`;
  return /<head\b[^>]*>/i.test(html) ? html.replace(/<head\b[^>]*>/i, (h) => `${h}${style}`) : `${style}${html}`;
}

export function galleryHtml({ screen, round = 1, profile = "consumer", options, served = false, token = "", baseFor, fontCssFor = () => "", pageFontCss = "" }) {
  const frame = PROFILE[profile] ?? PROFILE.consumer;
  const data = options.map((o) => ({
    id: o.id,
    native: nativeMode(o),
    darkPaper: o.darkFrom === "paper",
    lightPaper: o.lightFrom === "paper",
    light: withFonts(withMode(o.html, "light", baseFor(o)), fontCssFor(o)),
    dark: withFonts(withMode(o.html, "dark", baseFor(o)), fontCssFor(o)),
  }));
  // JSON inside <script>: escape "<" so a comp can't close the tag early.
  const json = JSON.stringify(data).replace(/</g, "\\u003c");
  const cards = options
    .map((o) => {
      const letter = o.id.toUpperCase();
      const ref = o.source;
      const big = served ? `/comps/${encodeURIComponent(screen)}/${o.id}/index.html` : pathToFileURL(join(o.dir, "index.html")).href;
      return `
    <article class="card" data-id="${esc(o.id)}" aria-labelledby="t-${esc(o.id)}">
      <div class="card-head">
        <span class="letter" aria-hidden="true">${esc(letter)}</span>
        <div>
          <h2 id="t-${esc(o.id)}">${esc(o.label)}</h2>
          <p class="ref">${ref?.url ? `<a href="${esc(ref.url)}" target="_blank" rel="noopener noreferrer">${esc(o.reference)} DESIGN.md</a>` : `${esc(o.reference)} DESIGN.md`}${ref?.archive ? ` · ${esc(ref.archive)}` : ""}</p>
        </div>
      </div>
      <p class="summary">${esc(o.summary)}</p>
      ${o.darkFrom === "paper" ? `<p class="mode-note dark-note" hidden>어두운 화면: ${esc(o.reference)} DESIGN.md에 어두운 화면 값이 없어 Bumpist 기본 어두운 색에 주색만 맞췄어요.</p>` : ""}
      ${o.lightFrom === "paper" ? `<p class="mode-note light-note" hidden>밝은 화면: ${esc(o.reference)} DESIGN.md에 밝은 화면 값이 없어 Bumpist 기본 밝은 색에 주색만 맞췄어요.</p>` : ""}
      <div class="device" style="--w:${frame.width}px;--h:${frame.height}px;--s:${frame.scale}">
        <iframe title="시안 ${esc(letter)}: ${esc(o.label)}" sandbox="allow-same-origin" loading="lazy" data-frame="${esc(o.id)}"></iframe>
      </div>
      <div class="card-actions">
        ${served ? `<button type="button" class="pick" data-pick="${esc(o.id)}" aria-pressed="false">이 시안 고르기</button>` : ""}
        <a class="big" href="${esc(big)}" data-href="${esc(big)}" target="_blank" rel="noopener">크게 보기</a>
      </div>
    </article>`;
    })
    .join("");

  const dock = served
    ? `
<section class="dock" aria-label="고르기">
  <div class="dock-in">
    <p id="picked" aria-live="polite">아직 고르지 않았어요</p>
    <fieldset class="seg seg-sm">
      <legend class="sr">서비스 화면 밝기</legend>
      <label><input type="radio" name="mode" value="light" checked><span>밝게</span></label>
      <label><input type="radio" name="mode" value="dark"><span>어둡게</span></label>
      <label><input type="radio" name="mode" value="system"><span>기기 설정</span></label>
    </fieldset>
    <label class="note"><span class="sr">메모 (선택)</span>
      <textarea id="note" maxlength="${NOTE_MAX}" rows="1" placeholder="메모 (선택) 예: A에 B의 결과 목록을 넣어 주세요"></textarea>
    </label>
    <div class="actions">
      <button type="button" id="again" class="btn ghost">다시 만들어 주세요</button>
      <button type="button" id="send" class="btn primary" disabled>이 시안으로 보내기</button>
    </div>
  </div>
  <p id="status" role="status"></p>
</section>`
    : `
<section class="dock" aria-label="고르기">
  <div class="dock-in"><p>고르기는 Claude Code 채팅에서 해 주세요. 시안 이름(${options.map((o) => o.id.toUpperCase()).join(", ")})으로 답하면 돼요.</p></div>
</section>`;

  return `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>시안 고르기 · ${esc(screen)}</title>
<style>${pageFontCss}
:root { --bg: #f4f5f7; --panel: #fdfdfe; --line: #e1e4e8; --text: #1b1f24; --muted: #5b636e; --accent: #2b59d1; --accent-weak: #e9effc; color-scheme: light; }
* { box-sizing: border-box; }
html, body { margin: 0; }
body { background: var(--bg); color: var(--text); font: 15px/1.55 "Pretendard Variable", Pretendard, system-ui, -apple-system, "Segoe UI", sans-serif; word-break: keep-all; -webkit-font-smoothing: antialiased; padding-bottom: 96px; }
.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
.top { position: sticky; top: 0; z-index: 3; display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 12px 28px; background: color-mix(in srgb, var(--panel) 92%, transparent); backdrop-filter: blur(8px); border-bottom: 1px solid var(--line); }
.top h1 { margin: 0; font-size: 17px; font-weight: 700; letter-spacing: -0.01em; }
.top p { margin: 0; color: var(--muted); font-size: 13px; }
.intro { max-width: 1240px; margin: 20px auto 0; padding: 0 28px; color: var(--muted); font-size: 14px; }
.seg { display: inline-flex; padding: 3px; gap: 2px; border-radius: 10px; background: #e8eaee; border: 0; margin: 0; }
.seg button, .seg label span { display: block; border: 0; background: transparent; padding: 6px 14px; border-radius: 8px; font: inherit; font-size: 14px; color: var(--muted); cursor: pointer; }
.seg button[aria-pressed="true"], .seg input:checked + span { background: var(--panel); color: var(--text); font-weight: 600; box-shadow: 0 1px 2px rgba(16, 24, 40, .12); }
.seg label { position: relative; }
.seg input { position: absolute; opacity: 0; inset: 0; margin: 0; cursor: pointer; }
.seg input:focus-visible + span, .seg button:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
.grid { max-width: 1320px; margin: 16px auto 0; padding: 0 28px; display: grid; grid-template-columns: repeat(auto-fit, minmax(calc(var(--w-card) + 2px), max-content)); justify-content: center; gap: 24px; }
.card { width: var(--w-card); display: flex; flex-direction: column; gap: 10px; }
.card-head { display: flex; gap: 10px; align-items: flex-start; }
.letter { flex: none; display: grid; place-items: center; width: 28px; height: 28px; border-radius: 8px; background: var(--text); color: var(--panel); font-weight: 700; font-size: 14px; margin-top: 2px; }
.card h2 { margin: 0; font-size: 16px; font-weight: 700; letter-spacing: -0.01em; }
.ref { margin: 0; color: var(--muted); font-size: 13px; }
.ref a { color: inherit; text-decoration: underline; text-decoration-color: var(--line); text-underline-offset: 3px; }
.summary { margin: 0; font-size: 14px; color: var(--text); min-height: 2.9em; }
.mode-note { margin: 0; font-size: 13px; color: #8a5300; background: #fff4e0; padding: 6px 10px; border-radius: 8px; }
.device { position: relative; width: calc(var(--w) * var(--s)); height: calc(var(--h) * var(--s)); border-radius: 18px; overflow: hidden; background: var(--panel); box-shadow: 0 0 0 1px var(--line), 0 8px 24px rgba(16, 24, 40, .08); transition: box-shadow .15s; }
.device iframe { width: var(--w); height: var(--h); border: 0; display: block; transform: scale(var(--s)); transform-origin: 0 0; }
.card.picked .device { box-shadow: 0 0 0 3px var(--accent), 0 8px 24px rgba(43, 89, 209, .18); }
.card-actions { display: flex; align-items: center; gap: 12px; }
.btn, .pick { font: inherit; font-size: 14px; font-weight: 600; height: 40px; padding: 0 16px; border-radius: 10px; border: 1px solid transparent; cursor: pointer; }
.pick { flex: 1; background: var(--panel); color: var(--text); border-color: var(--line); }
.pick:hover { border-color: #c5cad1; }
.pick[aria-pressed="true"] { background: var(--accent-weak); color: var(--accent); border-color: var(--accent); }
.big { font-size: 14px; color: var(--muted); }
.primary { background: var(--accent); color: #fdfdfe; }
.ghost { background: transparent; color: var(--text); border-color: var(--line); }
.btn:disabled { opacity: .4; cursor: not-allowed; }
.btn:focus-visible, .pick:focus-visible, .big:focus-visible, textarea:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.dock { position: fixed; left: 0; right: 0; bottom: 0; z-index: 3; background: color-mix(in srgb, var(--panel) 94%, transparent); backdrop-filter: blur(8px); border-top: 1px solid var(--line); }
.dock-in { max-width: 1320px; margin: 0 auto; padding: 12px 28px; display: flex; flex-wrap: wrap; align-items: center; gap: 10px 16px; }
.dock p { margin: 0; }
#picked { font-weight: 600; min-width: 180px; }
.note { flex: 1 1 260px; display: flex; }
textarea { flex: 1; font: inherit; font-size: 14px; height: 40px; min-height: 40px; max-height: 160px; padding: 9px 12px; border-radius: 10px; border: 1px solid var(--line); background: var(--panel); color: var(--text); resize: vertical; }
.actions { display: flex; gap: 8px; }
#status { max-width: 1320px; margin: 0 auto; padding: 0 28px 10px; color: var(--muted); font-size: 13px; }
#status:empty { display: none; }
@media (max-width: 720px) { .top, .dock-in, .grid, .intro { padding-left: 16px; padding-right: 16px; } body { padding-bottom: 200px; } }
@media (prefers-reduced-motion: reduce) { * { transition: none !important; } }
</style>
</head>
<body data-view="native" style="--w-card:${Math.round(frame.width * frame.scale)}px">
<header class="top">
  <div>
    <h1>시안 고르기</h1>
    <p>${esc(screen)} · 시안 ${options.length}개${round > 1 ? ` · ${round}번째` : ""}</p>
  </div>
  <div class="seg" role="group" aria-label="미리보기 밝기">
    <button type="button" data-view="native" aria-pressed="true">원래 밝기</button>
    <button type="button" data-view="light" aria-pressed="false">밝게</button>
    <button type="button" data-view="dark" aria-pressed="false">어둡게</button>
  </div>
</header>
<p class="intro">시안마다 실제 서비스 한 곳의 디자인 시스템(DESIGN.md) 값으로 그렸어요. 배치는 모두 같고 색, 글꼴, 둥글기, 글자 크기가 달라요. 문구는 이 서비스에 쓸 문구 그대로예요.</p>
<main class="grid">${cards}
</main>${dock}
<script type="application/json" id="comps">${json}</script>
<script>
(() => {
  const comps = JSON.parse(document.getElementById("comps").textContent);
  const served = ${served ? "true" : "false"};
  let view = "native", picked = null, modeTouched = false;
  const shown = (c) => (view === "native" ? c.native : view);
  const paint = () => comps.forEach((c) => {
    const m = shown(c);
    const f = document.querySelector('[data-frame="' + c.id + '"]');
    if (f) f.srcdoc = c[m];
    const card = document.querySelector('.card[data-id="' + c.id + '"]');
    const dn = card && card.querySelector(".dark-note"), ln = card && card.querySelector(".light-note");
    if (dn) dn.hidden = !(m === "dark" && c.darkPaper);
    if (ln) ln.hidden = !(m === "light" && c.lightPaper);
    const a = card && card.querySelector(".big");
    if (a && served) a.href = a.dataset.href + "?mode=" + m;
  });
  const syncMode = () => {
    if (modeTouched) return;
    const c = comps.find((x) => x.id === picked);
    const m = view === "native" ? (c ? c.native : "light") : view;
    const r = document.querySelector('input[name="mode"][value="' + m + '"]');
    if (r) r.checked = true;
  };
  paint();
  document.querySelectorAll(".top .seg button").forEach((b) => b.addEventListener("click", () => {
    view = b.dataset.view;
    document.body.dataset.view = view;
    document.querySelectorAll(".top .seg button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    paint();
    syncMode();
  }));
  const send = document.getElementById("send");
  if (!send) return;
  const token = ${JSON.stringify(token)};
  const labels = ${JSON.stringify(Object.fromEntries(options.map((o) => [o.id, o.label])))};
  document.querySelectorAll('input[name="mode"]').forEach((r) => r.addEventListener("change", () => { modeTouched = true; }));
  document.querySelectorAll(".pick").forEach((b) => b.addEventListener("click", () => {
    picked = b.dataset.pick;
    document.querySelectorAll(".pick").forEach((x) => { x.setAttribute("aria-pressed", String(x === b)); x.textContent = x === b ? "고른 시안" : "이 시안 고르기"; });
    document.querySelectorAll(".card").forEach((c) => c.classList.toggle("picked", c.dataset.id === picked));
    document.getElementById("picked").textContent = "고른 시안: " + picked.toUpperCase() + " · " + labels[picked];
    send.disabled = false;
    syncMode();
  }));
  const status = document.getElementById("status");
  const post = async (body) => {
    status.textContent = "보내는 중이에요…";
    try {
      const r = await fetch("/choice?token=" + encodeURIComponent(token), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      if (!r.ok) throw new Error(await r.text());
      document.querySelector(".dock").innerHTML = '<div class="dock-in"><p>보냈어요. Claude Code로 돌아가 주세요. 이 창은 닫아도 돼요.</p></div>';
    } catch (e) {
      status.textContent = "보내지 못했어요. Claude Code 채팅에 시안 이름을 적어 주세요. (" + e.message + ")";
    }
  };
  const mode = () => document.querySelector('input[name="mode"]:checked').value;
  const note = () => document.getElementById("note").value.trim();
  send.addEventListener("click", () => picked && post({ action: "choose", option: picked, mode: mode(), note: note() }));
  document.getElementById("again").addEventListener("click", () => post({ action: "again", option: picked, mode: mode(), note: note() }));
})();
</script>
</body>
</html>
`;
}

/* ── Choice and server ────────────────────────────────────────── */

export function parseChoice(body, optionIds) {
  if (!body || typeof body !== "object") return { error: "body must be a JSON object" };
  const { action, option, mode, note = "" } = body;
  if (!["choose", "again"].includes(action)) return { error: 'action must be "choose" or "again"' };
  if (action === "choose" && !optionIds.includes(option)) return { error: `option must be one of ${optionIds.join(", ")}` };
  if (action === "again" && option != null && !optionIds.includes(option)) return { error: "unknown option" };
  if (!MODES.includes(mode)) return { error: `mode must be ${MODES.join(", ")}` };
  if (typeof note !== "string" || note.length > NOTE_MAX) return { error: `note must be text up to ${NOTE_MAX} characters` };
  return { value: { action, option: option ?? null, mode, note: note.trim() } };
}

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".woff2": "font/woff2",
  ".md": "text/plain; charset=utf-8",
};

const sameToken = (a, b) => {
  const x = Buffer.from(String(a ?? ""));
  const y = Buffer.from(String(b ?? ""));
  return x.length === y.length && timingSafeEqual(x, y);
};

// Resolves after the person sends a choice (the parsed choice) or the time runs out (null).
export function serve({ ws, screen, profile, comps, port = 0, timeoutMs = 30 * 60 * 1000, now = () => new Date().toISOString(), onListen }) {
  const token = randomBytes(16).toString("hex");
  const fontUrl = (f) => `/fonts/${encodeURIComponent(f)}`;
  const compsDir = resolve(ws, "comps", screen);
  const ids = comps.options.map((o) => o.id);
  return new Promise((done, failed) => {
    let finished = false;
    let timer;
    const server = createServer((req, res) => {
      const at = server.address().port;
      const hosts = [`127.0.0.1:${at}`, `localhost:${at}`];
      if (!hosts.includes(req.headers.host)) return void res.writeHead(421).end("wrong host");
      const url = new URL(req.url, `http://${req.headers.host}`);
      const reply = (code, type, body) => res.writeHead(code, { "content-type": type, "cache-control": "no-store", "x-content-type-options": "nosniff" }).end(body);

      if (req.method === "GET" && url.pathname === "/") {
        if (!sameToken(url.searchParams.get("token"), token)) return reply(403, "text/plain; charset=utf-8", "주소가 맞지 않아요. Claude Code가 알려 준 주소로 열어 주세요.");
        const html = galleryHtml({
          screen,
          round: comps.round,
          profile,
          options: comps.options,
          served: true,
          token,
          baseFor: (o) => `/comps/${encodeURIComponent(screen)}/${o.id}/`,
          fontCssFor: (o) => fontFaceCss(availableFonts(ws, o.fontIds ?? []), fontUrl),
          pageFontCss: fontFaceCss(availableFonts(ws, ["pretendard"]), fontUrl),
        });
        return reply(200, TYPES[".html"], html);
      }
      if (req.method === "GET" && url.pathname.startsWith(`/comps/${encodeURIComponent(screen)}/`)) {
        const rel = decodeURIComponent(url.pathname.slice(`/comps/${encodeURIComponent(screen)}/`.length));
        const file = resolve(compsDir, rel);
        if (!file.startsWith(compsDir + sep) || !existsSync(file) || !TYPES[extname(file).toLowerCase()]) return reply(404, "text/plain; charset=utf-8", "not found");
        let body = readFileSync(file);
        const mode = url.searchParams.get("mode");
        if (extname(file).toLowerCase() === ".html") {
          const option = comps.options.find((o) => file.startsWith(resolve(o.dir) + sep));
          let text = body.toString("utf8");
          if (mode === "light" || mode === "dark") text = withMode(text, mode);
          body = withFonts(text, option ? fontFaceCss(availableFonts(ws, option.fontIds ?? []), fontUrl) : "");
        }
        return reply(200, TYPES[extname(file).toLowerCase()], body);
      }
      if (req.method === "POST" && url.pathname === "/choice") {
        if (!sameToken(url.searchParams.get("token"), token)) return reply(403, "text/plain; charset=utf-8", "wrong token");
        if (req.headers.origin && !hosts.map((h) => `http://${h}`).includes(req.headers.origin)) return reply(403, "text/plain; charset=utf-8", "wrong origin");
        if (!/^application\/json\b/i.test(req.headers["content-type"] ?? "")) return reply(415, "text/plain; charset=utf-8", "JSON only");
        let size = 0;
        const chunks = [];
        req.on("data", (c) => {
          size += c.length;
          if (size > 16 * 1024) req.destroy();
          else chunks.push(c);
        });
        req.on("end", () => {
          let body;
          try {
            body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
          } catch {
            return reply(400, "text/plain; charset=utf-8", "invalid JSON");
          }
          const parsed = parseChoice(body, ids);
          if (parsed.error) return reply(400, "text/plain; charset=utf-8", parsed.error);
          if (finished) return reply(409, "text/plain; charset=utf-8", "이미 보냈어요");
          finished = true;
          const choice = { screen, round: comps.round, ...parsed.value, at: now() };
          writeFileSync(join(compsDir, "choice.json"), `${JSON.stringify(choice, null, 2)}\n`);
          res.on("finish", () => {
            clearTimeout(timer);
            server.close();
            server.closeAllConnections?.();
            done(choice);
          });
          reply(200, "application/json; charset=utf-8", JSON.stringify({ ok: true }));
        });
        return;
      }
      if (req.method === "GET" && url.pathname.startsWith("/fonts/")) {
        const name = decodeURIComponent(url.pathname.slice("/fonts/".length));
        const known = Object.values(FONTS).some((f) => f.file === name);
        const file = join(fontDir(ws), name);
        if (!known || !existsSync(file)) return reply(404, "text/plain; charset=utf-8", "not found");
        return reply(200, "font/woff2", readFileSync(file));
      }
      if (url.pathname === "/favicon.ico") return void res.writeHead(204).end();
      reply(404, "text/plain; charset=utf-8", "not found");
    });
    server.on("error", failed);
    server.listen(port, "127.0.0.1", () => {
      const url = `http://127.0.0.1:${server.address().port}/?token=${token}`;
      timer = setTimeout(() => {
        if (finished) return;
        finished = true;
        server.close();
        server.closeAllConnections?.();
        done(null);
      }, timeoutMs);
      onListen?.(url);
    });
  });
}

function openBrowser(url) {
  const [cmd, args] =
    process.platform === "win32" ? ["cmd", ["/c", "start", '""', `"${url}"`]] : process.platform === "darwin" ? ["open", [url]] : ["xdg-open", [url]];
  try {
    const child = spawn(cmd, args, { detached: true, stdio: "ignore", windowsVerbatimArguments: process.platform === "win32" });
    child.on("error", () => {});
    child.unref();
  } catch {
    // The address is printed anyway.
  }
}

function profileOf(ws, screen) {
  const p = join(ws, "screens.json");
  if (!existsSync(p)) return "consumer";
  const doc = loadJson(p);
  const s = (doc.screens ?? []).find((x) => x.id === screen);
  if (typeof doc.profile === "string") return doc.profile;
  const route = s?.route ?? "/";
  const prefixes = Object.keys(doc.profile ?? {})
    .filter((q) => route === q || q === "/" || route.startsWith(q.endsWith("/") ? q : `${q}/`))
    .sort((a, b) => b.length - a.length);
  return prefixes.length ? doc.profile[prefixes[0]] : "consumer";
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const args = process.argv.slice(2);
  const take = (flag) => {
    const at = args.indexOf(flag);
    return at >= 0 ? args.splice(at, 2)[1] : null;
  };
  const has = (flag) => {
    const at = args.indexOf(flag);
    if (at >= 0) args.splice(at, 1);
    return at >= 0;
  };
  const check = has("--check");
  const doServe = has("--serve");
  const open = has("--open");
  const port = Number(take("--port") ?? 0);
  const minutes = Number(take("--timeout") ?? 30);
  const [a, b] = args;
  const ws = resolve(b ? a : ".bumpist");
  const screen = b ?? a;
  if (!screen) {
    console.error("usage: node choose.mjs [.bumpist] <screen> [--check | --serve [--open] [--port N] [--timeout minutes]]");
    process.exit(2);
  }
  const comps = readComps(ws, screen);
  if (comps.problems.length) {
    console.log(`✗ comps for "${screen}" are not ready`);
    for (const p of comps.problems) console.log(`  - ${p}`);
    process.exit(1);
  }
  if (check) {
    console.log(`✓ comps for "${screen}": ${comps.options.map((o) => `${o.id.toUpperCase()} ${o.label}`).join(" · ")}`);
    process.exit(0);
  }
  const profile = profileOf(ws, screen);
  if (!doServe) {
    const out = join(ws, "preview", `choose-${screen}.html`);
    mkdirs(join(ws, "preview"));
    const fontUrl = (f) => pathToFileURL(join(fontDir(ws), f)).href;
    writeFileSync(
      out,
      galleryHtml({
        screen,
        round: comps.round,
        profile,
        options: comps.options,
        baseFor: (o) => `${pathToFileURL(o.dir).href}/`,
        fontCssFor: (o) => fontFaceCss(availableFonts(ws, o.fontIds ?? []), fontUrl),
        pageFontCss: fontFaceCss(availableFonts(ws, ["pretendard"]), fontUrl),
      }),
    );
    console.log(`✓ ${out}`);
    process.exit(0);
  }
  try {
    const choice = await serve({
      ws,
      screen,
      profile,
      comps,
      port,
      timeoutMs: minutes * 60 * 1000,
      onListen: (url) => {
        console.log(`✓ 시안 페이지: ${url}`);
        console.log(`  사람이 고르면 ${join(ws, "comps", screen, "choice.json")}에 저장하고 끝나요. ${minutes}분 동안 기다려요.`);
        if (open) openBrowser(url);
      },
    });
    if (!choice) {
      console.log(`✗ ${minutes}분 동안 선택이 없어서 페이지를 닫았어요.`);
      process.exit(2);
    }
    console.log(choice.action === "choose" ? `✓ 골랐어요: ${choice.option.toUpperCase()} (${choice.mode})` : "✓ 다시 만들어 달라고 했어요");
    console.log(JSON.stringify(choice));
    process.exit(0);
  } catch (e) {
    console.error(`✗ 시안 페이지를 열지 못했어요: ${e.message}`);
    process.exit(1);
  }
}
