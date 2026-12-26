// Comps the person picks from are drawn by a script, not by the agent.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { finalizeSpecimen, frontMatter, resolveContent, shapes, specimenHtml, typeScale, writeSpecimens } from "../plugins/bumpist/scripts/specimen.mjs";
import { fontFaceCss, fontsFor, getFonts } from "../plugins/bumpist/scripts/fonts.mjs";
import { lintComp, nativeMode, withFonts } from "../plugins/bumpist/scripts/choose.mjs";

const LINEAR = `---
name: Linear
colors:
  primary: '#5e6ad2'
typography:
  display:
    fontSize: 48px
    fontWeight: 510
    lineHeight: 1
    letterSpacing: '-1.056px'
  heading:
    fontSize: 24px
    fontWeight: 590
    lineHeight: 1.33
  body:
    fontSize: 15px
    fontWeight: 400
    lineHeight: 1.6
  navigation:
    fontSize: 13px
    fontWeight: 400
description: |
  a block string: with a colon
  that is skipped
rounded:
  product-control: 6px
  card: 8px
components:
  primary-action:
    type: button
    rounded: 9999px
    padding: 0 20px
    height: 44px
    typography: 16px / 510
  customer-card:
    type: card
    backgroundColor: transparent
    padding: 24px
tags:
  - dark
---
# Linear
`;

const THEME = { id: "svc-a", inputs: { fontHeading: "Inter Variable, Pretendard Variable, system-ui, sans-serif", fontBody: "Inter Variable, Pretendard Variable, system-ui, sans-serif" } };
const COPY = { brand: "쇼츠 프리플라이트", "hero.title": "업로드 전 검사 <빠르게>", "hero.body": "브라우저 안에서 검사해요.", "form.submit": "출시 알림 받기", "row.a": "길이", "row.a.v": "60초", pass: "통과" };

test("specimen: front matter is read as nested maps, block strings and lists are skipped", () => {
  const fm = frontMatter(LINEAR);
  assert.equal(fm.name, "Linear");
  assert.equal(fm.colors.primary, "#5e6ad2");
  assert.equal(fm.typography.display.letterSpacing, "-1.056px");
  assert.equal(fm.rounded.card, "8px");
  assert.equal(fm.components["primary-action"].height, "44px");
  assert.equal(fm.description, undefined);
  assert.deepEqual(fm.tags, {});
  assert.deepEqual(frontMatter("# no front matter"), {});
});

test("specimen: the type scale traces every size to the reference", () => {
  const t = typeScale(frontMatter(LINEAR));
  assert.deepEqual([t.title.size, t.title.weight, t.title.from], [48, 510, "typography.display"]);
  assert.equal(t.title.tracking, "-1.056px");
  assert.equal(t.section.from, "typography.heading");
  assert.equal(t.body.from, "typography.body");
  assert.equal(t.small.from, "typography.navigation");
  const none = typeScale({});
  assert.equal(none.title.from, "default");
  assert.equal(none.body.size, 16);
});

test("specimen: control sizes come from the reference's components", () => {
  const s = shapes(frontMatter(LINEAR));
  assert.equal(s.button.height, 44);
  assert.equal(s.button.radius, "9999px");
  assert.equal(s.button.weight, 510);
  assert.equal(s.card.flat, true);
  assert.equal(s.card.padding, "24px");
  assert.equal(s.input.height, 44, "no input component: the button height");
  const plain = shapes({}, "workspace");
  assert.equal(plain.button.height, 40);
  assert.equal(plain.button.radius, "var(--bp-sys-radius-control)");
  assert.equal(shapes({ components: { b: { type: "button", padding: "calc(1px)" } } }).button.padding, "0 20px", "odd padding falls back");
});

test("specimen: every word is a key of the screen's copy", () => {
  const ok = resolveContent({ service: "brand", title: "hero.title", lead: "hero.body", primary: "form.submit", items: [{ title: "row.a", body: "row.a.v", status: "positive", statusLabel: "pass" }] }, COPY);
  assert.deepEqual(ok.problems, []);
  assert.equal(ok.words.title, "업로드 전 검사 <빠르게>");
  assert.equal(ok.words.items[0].statusLabel, "통과");
  const bad = resolveContent({ title: "made up", items: [{ title: "row.a", status: "green" }], nav: [1] }, COPY);
  assert.match(bad.problems.join("\n"), /service is required/);
  assert.match(bad.problems.join("\n"), /title "made up" is not a key/);
  assert.match(bad.problems.join("\n"), /items\[0\]\.status must be/);
  assert.match(bad.problems.join("\n"), /nav\[0\] must be a key/);
});

test("specimen: the page passes the comp linter and escapes the words", () => {
  const fm = frontMatter(LINEAR);
  const { words } = resolveContent({ service: "brand", title: "hero.title", lead: "hero.body", primary: "form.submit", field: { label: "row.a" }, items: [{ title: "row.a", status: "notice", statusLabel: "pass" }] }, COPY);
  for (const profile of ["consumer", "workspace"]) {
    const html = specimenHtml({ words, theme: THEME, type: typeScale(fm), shape: shapes(fm, profile), profile, label: "Linear 디자인 참고" });
    assert.deepEqual(lintComp(html, { themeId: "svc-a", fonts: [THEME.inputs.fontHeading, THEME.inputs.fontBody] }), [], profile);
    assert.match(html, /업로드 전 검사 &lt;빠르게&gt;/);
    assert.match(html, new RegExp(`data-profile="${profile}"`));
    assert.match(html, /border-radius: 9999px/);
    assert.doesNotMatch(html, /<script/);
  }
});

test("specimen: writes one page per option from the workspace files", () => {
  const ws = mkdtempSync(join(tmpdir(), "bp-spec-"));
  mkdirSync(join(ws, "comps"));
  mkdirSync(join(ws, "comps", "landing"));
  mkdirSync(join(ws, "references"));
  writeFileSync(join(ws, "screens.json"), JSON.stringify({ profile: "consumer", screens: [{ id: "landing", route: "/", copy: COPY }] }));
  writeFileSync(join(ws, "comps", "landing", "options.json"), JSON.stringify({ screen: "landing", options: [{ id: "a", reference: "linear.app", label: "Linear" }, { id: "b", reference: "missing", label: "X" }] }));
  writeFileSync(join(ws, "comps", "landing", "content.json"), JSON.stringify({ service: "brand", title: "hero.title" }));
  for (const id of ["a", "b"]) {
    mkdirSync(join(ws, "comps", "landing", id));
    writeFileSync(join(ws, "comps", "landing", id, "theme.tokens.json"), JSON.stringify({ ...THEME, id: `svc-${id}` }));
  }
  mkdirSync(join(ws, "references", "linear.app"));
  writeFileSync(join(ws, "references", "linear.app", "DESIGN.md"), LINEAR);
  const r = writeSpecimens(ws, "landing");
  assert.deepEqual(r.written, ["a"]);
  assert.match(r.problems.join("\n"), /references[\\/]missing[\\/]DESIGN\.md not found/);
  assert.match(readFileSync(join(ws, "comps", "landing", "a", "index.html"), "utf8"), /data-theme="svc-a"/);
  assert.match(writeSpecimens(ws, "nope").problems[0], /no screen "nope"/);
  writeFileSync(join(ws, "comps", "landing", "content.json"), JSON.stringify({ service: "brand", title: "nope" }));
  assert.match(writeSpecimens(ws, "landing").problems[0], /not a key/);
});

test("specimen: the chosen option is copied to final/ with its tokens and the fonts its theme names", () => {
  const ws = mkdtempSync(join(tmpdir(), "bp-final-"));
  for (const d of ["comps", join("comps", "landing"), join("comps", "landing", "a"), join("comps", "landing", "a", "tokens"), ".cache", join(".cache", "fonts")]) mkdirSync(join(ws, d));
  const a = join(ws, "comps", "landing", "a");
  writeFileSync(join(a, "theme.tokens.json"), JSON.stringify(THEME));
  writeFileSync(join(a, "tokens", "tokens.css"), ":root{}");
  writeFileSync(join(a, "SOURCE.md"), "| Value | Used | From |");
  writeFileSync(join(a, "index.html"), '<!doctype html><html><head>\n<link rel="stylesheet" href="tokens/tokens.css">\n</head><body>a</body></html>');
  writeFileSync(join(ws, ".cache", "fonts", "inter-latin-wght-normal.woff2"), "x");
  const r = finalizeSpecimen(ws, "landing", "a");
  assert.deepEqual(r.problems, []);
  assert.deepEqual(r.fonts, ["inter"], "pretendard isn't downloaded, so only inter is copied");
  const dir = join(ws, "comps", "landing", "final");
  for (const f of ["index.html", "fonts.css", "theme.tokens.json", "SOURCE.md", join("tokens", "tokens.css"), join("fonts", "inter-latin-wght-normal.woff2")]) assert.ok(existsSync(join(dir, f)), f);
  assert.match(readFileSync(join(dir, "index.html"), "utf8"), /<link rel="stylesheet" href="fonts\.css">\n<link rel="stylesheet" href="tokens\/tokens\.css">/);
  assert.match(readFileSync(join(dir, "fonts.css"), "utf8"), /url\("fonts\/inter-latin-wght-normal\.woff2"\)/);
  assert.match(finalizeSpecimen(ws, "landing", "a").problems[0], /already exists/);
  assert.deepEqual(finalizeSpecimen(ws, "landing", "a", { force: true }).problems, []);
  assert.equal((readFileSync(join(dir, "index.html"), "utf8").match(/fonts\.css/g) ?? []).length, 1, "the link is added once");
  assert.match(finalizeSpecimen(ws, "landing", "b").problems[0], /not found/);
  assert.match(finalizeSpecimen(ws, "landing", "final").problems[0], /not an option id/);
});

test("fonts: only open-licence faces the theme names, fetched once", async () => {
  assert.deepEqual(fontsFor(["Toss Product Sans, IBM Plex Sans, Pretendard Variable, sans-serif"]), ["pretendard", "ibm-plex-sans"]);
  assert.deepEqual(fontsFor(['"inter", system-ui']), ["inter"]);
  assert.deepEqual(fontsFor(["Söhne, sans-serif"]), []);
  const css = fontFaceCss(["inter", "pretendard"], (f) => `/fonts/${f}`);
  assert.match(css, /font-family:"Inter Variable";src:url\("\/fonts\/inter-latin-wght-normal\.woff2"\)/);
  assert.match(css, /unicode-range:U\+0000-00FF/);
  assert.doesNotMatch(css.split("\n").find((l) => l.includes("Pretendard Variable")), /unicode-range/);
  const ws = mkdtempSync(join(tmpdir(), "bp-fonts-"));
  mkdirSync(join(ws, ".cache"));
  let calls = 0;
  const fake = async (url) => {
    calls++;
    return url.includes("inter") ? { ok: true, arrayBuffer: async () => new Uint8Array([1, 2]).buffer } : { ok: false, status: 404 };
  };
  const r = await getFonts(ws, ["inter", "pretendard"], fake);
  assert.deepEqual(r.ready, ["inter"]);
  assert.match(r.failed[0], /pretendard: HTTP 404/);
  assert.ok(existsSync(join(ws, ".cache", "fonts", "inter-latin-wght-normal.woff2")));
  await getFonts(ws, ["inter"], fake);
  assert.equal(calls, 2, "a downloaded font isn't fetched again");
});

test("choose: fonts are added to a comp only when it is shown, and dark-only references open dark", () => {
  assert.match(withFonts("<html><head><title>x</title></head></html>", "@font-face{}"), /<head><style data-bumpist-fonts>@font-face\{\}<\/style><title>/);
  assert.equal(withFonts("<html></html>", ""), "<html></html>");
  assert.equal(nativeMode({ darkFrom: "reference", lightFrom: "paper" }), "dark");
  assert.equal(nativeMode({ darkFrom: "paper" }), "light");
});
