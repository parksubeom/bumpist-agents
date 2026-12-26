#!/usr/bin/env node
// screens.json → one HTML page a person can open to see every screen before anything is built:
// its purpose, its blocks as a wireframe at the real width (375px consumer, 1280px workspace),
// the components it uses, every state and the words on it. A screen with a chosen comp (`comp` in
// screens.json, picked on the choose.mjs page) shows that comp instead of the wireframe.
//   node preview.mjs [.bumpist folder] [--out <file>]     (default out: .bumpist/preview/index.html)
// Uses the service's theme when .bumpist/tokens/tokens.css exists (written by build-theme.mjs).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { withMode } from "./choose.mjs";

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const STATE_LABEL = {
  ready: "평소 화면",
  loading: "불러오는 중",
  empty: "아직 아무것도 없을 때",
  error: "문제가 생겼을 때",
  forbidden: "볼 권한이 없을 때",
};
const PROFILE_LABEL = { consumer: "소비자형 · 휴대폰 375px 기준", workspace: "작업 공간형 · 컴퓨터 1280px 기준" };

function profileFor(route, profile) {
  if (typeof profile === "string") return profile;
  const prefixes = Object.keys(profile ?? {})
    .filter((p) => route === p || p === "/" || route.startsWith(p.endsWith("/") ? p : `${p}/`))
    .sort((a, b) => b.length - a.length);
  return prefixes.length ? profile[prefixes[0]] : "consumer";
}

// comps: { [screen id]: { html, base } } for screens whose chosen comp could be read.
export function previewHtml(screensDoc, { tokensCss = "", title = "화면 미리보기", comps = {} } = {}) {
  const pageMode = screensDoc.mode === "dark" ? "dark" : "light";
  const screens = screensDoc.screens ?? [];
  const nav = screens.map((s) => `<a href="#${esc(s.id)}">${esc(s.id)}</a>`).join("");
  const cards = screens
    .map((s) => {
      const profile = profileFor(s.route ?? "/", screensDoc.profile);
      const blocks = (s.blocks ?? []).map((b) => `<div class="block">${esc(b)}</div>`).join("");
      const parts = (s.components ?? []).map((c) => `<li>${esc(c)}</li>`).join("");
      const states = (s.states ?? []).map((st) => `<li><b>${esc(STATE_LABEL[st] ?? st)}</b> <code>${esc(st)}</code></li>`).join("");
      const copy = Object.entries(s.copy ?? {})
        .map(([k, v]) => `<tr><th scope="row"><code>${esc(k)}</code></th><td>${esc(v)}</td></tr>`)
        .join("");
      const entities = (s.entities ?? []).map((e) => `<li>${esc(e)}</li>`).join("");
      return `
    <section class="screen" id="${esc(s.id)}" aria-labelledby="h-${esc(s.id)}">
      <header>
        <h2 id="h-${esc(s.id)}">${esc(s.id)} <code>${esc(s.route)}</code></h2>
        ${s.purpose ? `<p class="purpose">${esc(s.purpose)}</p>` : ""}
        <p class="meta">${esc(PROFILE_LABEL[profile] ?? profile)}</p>
      </header>
      <div class="body">
        ${
          comps[s.id]
            ? `<div class="comp comp--${esc(profile)}"><p class="meta">고른 시안 <code>${esc(s.comp ?? "")}</code></p><iframe title="${esc(s.id)} 시안" sandbox="allow-same-origin" srcdoc="${esc(withMode(comps[s.id].html, pageMode, comps[s.id].base))}"></iframe></div>`
            : `<div class="frame frame--${esc(profile)}" data-profile="${esc(profile)}" aria-label="${esc(s.id)} 와이어프레임">${blocks}</div>`
        }
        <div class="facts">
          <h3>화면 상태</h3><ul class="chips">${states}</ul>
          ${parts ? `<h3>쓰는 부품</h3><ul class="chips">${parts}</ul>` : ""}
          ${entities ? `<h3>다루는 데이터</h3><ul class="chips">${entities}</ul>` : ""}
          ${copy ? `<h3>화면 문구</h3><table class="copy"><tbody>${copy}</tbody></table>` : ""}
        </div>
      </div>
    </section>`;
    })
    .join("\n");

  return `<!doctype html>
<html lang="ko" data-theme="${esc(screensDoc.theme ?? "paper")}" data-mode="${pageMode}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<style>
${tokensCss}
:root {
  --bg: var(--bp-sys-color-bg, #f6f7f9);
  --surface: var(--bp-sys-color-surface, #eceff3);
  --raised: var(--bp-sys-color-surface-raised, #fbfcfd);
  --fg: var(--bp-sys-color-text, #16181d);
  --muted: var(--bp-sys-color-text-muted, #4a5260);
  --primary: var(--bp-sys-color-primary, #4a4ad8);
  --line: var(--bp-sys-color-input, #8d9099);
  --radius: var(--bp-sys-radius-container, 12px);
}
* { box-sizing: border-box; }
body { margin: 0; background: var(--bg); color: var(--fg); font: 15px/1.6 "Pretendard Variable", Pretendard, system-ui, sans-serif; }
.top { position: sticky; top: 0; z-index: 1; background: var(--raised); border-bottom: 1px solid var(--surface); padding: 12px 16px; }
.top h1 { margin: 0 0 6px; font-size: 18px; }
.top nav { display: flex; flex-wrap: wrap; gap: 6px 12px; }
.top a { color: var(--primary); }
main { padding: 16px; display: grid; gap: 24px; }
.screen { background: var(--raised); border-radius: var(--radius); padding: 16px; }
.screen h2 { margin: 0; font-size: 17px; }
.screen h2 code { color: var(--muted); font-weight: 400; margin-left: 6px; }
.purpose { margin: 4px 0 0; }
.meta { margin: 2px 0 0; color: var(--muted); font-size: 13px; }
.body { display: grid; gap: 16px; margin-top: 12px; grid-template-columns: minmax(0, auto) minmax(260px, 1fr); align-items: start; }
.frame { border: 1px solid var(--line); border-radius: var(--radius); padding: 12px; display: grid; gap: 8px; background: var(--bg); overflow: hidden; }
.frame--consumer { width: min(375px, 100%); }
.frame--workspace { width: min(1280px, 100%); min-width: min(640px, 100%); }
.comp iframe { display: block; border: 1px solid var(--line); border-radius: var(--radius); background: var(--bg); }
.comp--consumer { width: 375px; max-width: 100%; }
.comp--workspace { width: 1280px; max-width: 100%; }
.comp iframe { width: 100%; }
.comp--consumer iframe { height: 812px; }
.comp--workspace iframe { height: 800px; }
.block { border: 1px dashed var(--line); border-radius: 8px; padding: 14px 10px; color: var(--muted); background: var(--surface); }
.facts h3 { margin: 12px 0 4px; font-size: 13px; color: var(--muted); }
.facts h3:first-child { margin-top: 0; }
.chips { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 6px; }
.chips li { background: var(--surface); border-radius: 999px; padding: 2px 10px; font-size: 13px; }
.chips code { color: var(--muted); font-size: 12px; }
.copy { border-collapse: collapse; width: 100%; font-size: 14px; }
.copy th, .copy td { text-align: left; padding: 4px 6px; border-top: 1px solid var(--surface); vertical-align: top; }
.copy th { font-weight: 400; color: var(--muted); white-space: nowrap; }
@media (max-width: 900px) { .body { grid-template-columns: 1fr; } }
</style>
</head>
<body>
<div class="top">
  <h1>${esc(title)}</h1>
  <nav aria-label="화면 목록">${nav}</nav>
</div>
<main>
${cards}
</main>
</body>
</html>
`;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const args = process.argv.slice(2);
  const outAt = args.indexOf("--out");
  const outArg = outAt >= 0 ? args.splice(outAt, 2)[1] : null;
  const ws = resolve(args[0] ?? ".bumpist");
  const screensPath = join(ws, "screens.json");
  if (!existsSync(screensPath)) {
    console.error(`✗ ${screensPath} not found. Run /bumpist:design first.`);
    process.exit(1);
  }
  const doc = JSON.parse(readFileSync(screensPath, "utf8"));
  const tokensPath = join(ws, "tokens", "tokens.css");
  const tokensCss = existsSync(tokensPath) ? readFileSync(tokensPath, "utf8") : "";
  const comps = {};
  for (const s of doc.screens ?? []) {
    if (typeof s.comp !== "string") continue;
    const file = resolve(dirname(ws), s.comp);
    if (existsSync(file)) comps[s.id] = { html: readFileSync(file, "utf8"), base: `${pathToFileURL(dirname(file)).href}/` };
    else console.error(`! ${s.id}: ${s.comp} not found, showing the wireframe`);
  }
  const out = resolve(outArg ?? join(ws, "preview", "index.html"));
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, previewHtml(doc, { tokensCss, comps }));
  console.log(`✓ ${out}`);
}
