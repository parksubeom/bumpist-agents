// Tests for choose.mjs: comp lint, the choice page and the local server. Run with: node --test test/choose.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { galleryHtml, lintComp, parseChoice, readComps, serve, withMode } from "../plugins/bumpist/scripts/choose.mjs";

const FONT = "Pretendard Variable, Inter, system-ui, sans-serif";
const comp = (theme, body = "", style = "") => `<!doctype html>
<html lang="ko" data-theme="${theme}" data-mode="light" data-profile="consumer">
<head><meta charset="utf-8"><link rel="stylesheet" href="tokens/tokens.css">
<style>body { margin: 0; background: var(--bp-sys-color-bg); color: var(--bp-sys-color-text); font-family: "Pretendard Variable", Inter, system-ui, sans-serif; }
.btn { border-radius: var(--bp-sys-radius-control); background: var(--bp-sys-color-primary); }${style}</style></head>
<body><h1>쇼츠를 올리기 전에</h1>${body}</body></html>`;

// A service folder with comps a and b for the screen "landing", ready for the page.
function service({ a = comp("svc-a"), b = comp("svc-b") } = {}) {
  const svc = mkdtempSync(join(tmpdir(), "bumpist-choose-"));
  const ws = join(svc, ".bumpist");
  for (const d of [ws, join(ws, "references"), join(ws, "comps"), join(ws, "comps", "landing")]) mkdirSync(d);
  for (const [ref, url] of [["toss", "https://oh-my-design.kr/toss/design.md"], ["linear.app", "https://oh-my-design.kr/linear.app/design.md"]]) {
    mkdirSync(join(ws, "references", ref));
    writeFileSync(join(ws, "references", ref, "SOURCE.json"), JSON.stringify({ id: ref, archive: "oh-my-design", url }));
  }
  const options = [
    { id: "a", reference: "toss", label: "토스 디자인 참고", summary: "파일 놓는 칸이 먼저", darkFrom: "paper" },
    { id: "b", reference: "linear.app", label: "Linear 디자인 참고", summary: "결과 목록이 먼저", darkFrom: "reference", lightFrom: "paper" },
  ];
  writeFileSync(join(ws, "comps", "landing", "options.json"), JSON.stringify({ screen: "landing", round: 1, options }));
  for (const [id, html] of [["a", a], ["b", b]]) {
    const dir = join(ws, "comps", "landing", id);
    mkdirSync(dir);
    mkdirSync(join(dir, "tokens"));
    writeFileSync(join(dir, "index.html"), html);
    writeFileSync(join(dir, "tokens", "tokens.css"), ":root { --bp-sys-color-bg: #fff; }");
    writeFileSync(join(dir, "theme.tokens.json"), JSON.stringify({ id: `svc-${id}`, inputs: { fontHeading: FONT, fontBody: FONT } }));
    writeFileSync(join(dir, "SOURCE.md"), "| role | from |");
  }
  return ws;
}

test("lint: a comp that only uses its tokens and fonts passes", () => {
  assert.deepEqual(lintComp(comp("svc-a"), { themeId: "svc-a", fonts: [FONT] }), []);
});

test("lint: raw colors, other fonts, scripts and outside files are refused", () => {
  const html = comp(
    "svc-a",
    '<script>alert(1)</script><img src="https://example.com/x.png"><p style="color: #333">x</p>',
    ".x { box-shadow: 0 1px 2px rgba(0,0,0,.2); } .y { color: white; } .z { font-family: Georgia, serif; } .w { font: 16px Arial; } .r { border-radius: 6px; } @import url(https://fonts.example/x.css);",
  );
  const problems = lintComp(html, { themeId: "svc-a", fonts: [FONT] }).join("\n");
  assert.match(problems, /scripts are not allowed/);
  assert.match(problems, /outside file: https:\/\/example\.com\/x\.png/);
  assert.match(problems, /raw color: color: #333/);
  assert.match(problems, /raw color: box-shadow/);
  assert.match(problems, /named color: color: white/);
  assert.match(problems, /font not in the theme: font-family: Georgia, serif/);
  assert.match(problems, /font shorthand/);
  assert.match(problems, /@import is not allowed/);
  assert.match(problems, /raw radius: border-radius: 6px/);
});

test("lint: the comp must name its own theme and link its tokens", () => {
  const html = comp("paper").replace('<link rel="stylesheet" href="tokens/tokens.css">', "");
  const problems = lintComp(html, { themeId: "svc-a", fonts: [FONT] }).join("\n");
  assert.match(problems, /data-theme> is "paper", expected "svc-a"/);
  assert.match(problems, /missing <link rel="stylesheet" href="tokens\/tokens\.css">/);
  assert.deepEqual(lintComp(comp("svc-a", "", ".m { font-family: ui-monospace, monospace; } .t { color: transparent; } .pill { border-radius: 999px; } .top { border-top-left-radius: var(--bp-sys-radius-container); } .sq { border-radius: 0 0 50% 50%; }"), { themeId: "svc-a", fonts: [FONT] }), []);
});

test("withMode: sets data-mode once and adds a base for srcdoc", () => {
  const out = withMode(comp("svc-a"), "dark", "/comps/landing/a/");
  assert.match(out, /<html lang="ko" data-theme="svc-a" data-profile="consumer" data-mode="dark">/);
  assert.equal(out.match(/data-mode=/g).length, 1);
  assert.match(out, /<head><base href="\/comps\/landing\/a\/">/);
  assert.match(out, /<link rel="stylesheet" href="\/comps\/landing\/a\/tokens\/tokens\.css">/, "Chrome's preload scanner ignores <base> in srcdoc");
  const kept = withMode('<html><head></head><body><a href="#top">x</a><a href="https://example.com">y</a><img src="/abs.png"><img src="./shot.png"></body></html>', "light", "/c/a/");
  assert.match(kept, /href="#top"/);
  assert.match(kept, /href="https:\/\/example\.com"/);
  assert.match(kept, /src="\/abs\.png"/);
  assert.match(kept, /src="\/c\/a\/shot\.png"/);
});

test("readComps: reports every missing piece", () => {
  const ws = service();
  assert.deepEqual(readComps(ws, "landing").problems, []);
  writeFileSync(join(ws, "comps", "landing", "options.json"), JSON.stringify({ options: [{ id: "a", reference: "kakao", label: "x", summary: "y", darkFrom: "maybe" }] }));
  const problems = readComps(ws, "landing").problems.join("\n");
  assert.match(problems, /needs at least 2 options/);
  assert.match(problems, /darkFrom: "reference" or "paper"/);
  writeFileSync(join(ws, "comps", "landing", "options.json"), JSON.stringify({ options: [{ id: "a", reference: "toss", label: "x", summary: "y", darkFrom: "paper", lightFrom: "paper" }, { id: "b", reference: "toss", label: "x", summary: "y", darkFrom: "reference", lightFrom: "dim" }] }));
  const both = readComps(ws, "landing").problems.join("\n");
  assert.match(both, /can't both be "paper"/);
  assert.match(both, /lightFrom: "reference" or "paper"/);
  assert.match(problems, /references.mjs get kakao/);
  assert.match(readComps(ws, "../etc").problems[0], /not a screen id/);
});

test("gallery: comps are embedded safely, with the reference and the dark note", () => {
  const ws = service({ a: comp("svc-a", "<p>&lt;/script&gt; </script><b>x</b></p>") });
  const comps = readComps(ws, "landing");
  const html = galleryHtml({ screen: "landing", options: comps.options, served: true, token: "t0k", baseFor: (o) => `/comps/landing/${o.id}/` });
  assert.equal(html.match(/<\/script>/g).length, 2, "a comp can't close the page's script tags");
  assert.match(html, /토스 디자인 참고/);
  assert.match(html, /href="https:\/\/oh-my-design\.kr\/toss\/design\.md"/);
  assert.match(html, /toss DESIGN\.md에 어두운 화면 값이 없어/);
  assert.match(html, /linear\.app DESIGN\.md에 밝은 화면 값이 없어/);
  assert.match(html, /이 시안으로 보내기/);
  const file = galleryHtml({ screen: "landing", options: comps.options, baseFor: () => "file:///x/" });
  assert.doesNotMatch(file, /이 시안으로 보내기/);
  assert.match(file, /채팅에서 해 주세요/);
});

test("parseChoice: only known options, modes and short notes", () => {
  assert.deepEqual(parseChoice({ action: "choose", option: "a", mode: "dark", note: " A 좋아요 " }, ["a", "b"]).value, { action: "choose", option: "a", mode: "dark", note: "A 좋아요" });
  assert.match(parseChoice({ action: "choose", option: "c", mode: "dark" }, ["a", "b"]).error, /option must be/);
  assert.match(parseChoice({ action: "choose", option: "a", mode: "sepia" }, ["a", "b"]).error, /mode must be/);
  assert.match(parseChoice({ action: "choose", option: "a", mode: "light", note: "x".repeat(2001) }, ["a", "b"]).error, /note must be/);
  assert.equal(parseChoice({ action: "again", mode: "system" }, ["a", "b"]).value.option, null);
});

test("serve: the page needs the token, a choice is saved once and the server stops", async () => {
  const ws = service();
  const comps = readComps(ws, "landing");
  let url;
  const waiting = serve({ ws, screen: "landing", profile: "consumer", comps, now: () => "2026-12-26T00:00:00Z", onListen: (u) => (url = u) });
  while (!url) await new Promise((r) => setTimeout(r, 10));
  const origin = new URL(url).origin;
  const token = new URL(url).searchParams.get("token");

  assert.equal((await fetch(`${origin}/`)).status, 403, "no token, no page");
  const page = await fetch(url);
  assert.equal(page.status, 200);
  assert.match(await page.text(), /시안 고르기 · landing/);
  assert.equal((await fetch(`${origin}/comps/landing/a/index.html?mode=dark`)).status, 200);
  assert.match(await (await fetch(`${origin}/comps/landing/a/index.html?mode=dark`)).text(), /data-mode="dark"/);
  assert.equal((await fetch(`${origin}/comps/landing/..%2F..%2Freferences%2Ftoss%2FSOURCE.json`)).status, 404, "no files outside the screen's comps");

  const post = (body, headers = {}, t = token) =>
    fetch(`${origin}/choice?token=${t}`, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body) });
  assert.equal((await post({ action: "choose", option: "a", mode: "dark" }, {}, "nope")).status, 403);
  assert.equal((await post({ action: "choose", option: "a", mode: "dark" }, { origin: "https://evil.example" })).status, 403);
  assert.equal((await fetch(`${origin}/choice?token=${token}`, { method: "POST", headers: { "content-type": "text/plain" }, body: "{}" })).status, 415);
  assert.equal((await post({ action: "choose", option: "z", mode: "dark" })).status, 400);
  const ok = await post({ action: "choose", option: "b", mode: "dark", note: "B로 할게요" }, { origin });
  assert.equal(ok.status, 200);

  const choice = await waiting;
  assert.deepEqual(choice, { screen: "landing", round: 1, action: "choose", option: "b", mode: "dark", note: "B로 할게요", at: "2026-12-26T00:00:00Z" });
  const saved = JSON.parse(readFileSync(join(ws, "comps", "landing", "choice.json"), "utf8"));
  assert.equal(saved.option, "b");
});

test("serve: no choice within the time limit resolves to null and writes nothing", async () => {
  const ws = service();
  const choice = await serve({ ws, screen: "landing", profile: "consumer", comps: readComps(ws, "landing"), timeoutMs: 50 });
  assert.equal(choice, null);
  assert.equal(existsSync(join(ws, "comps", "landing", "choice.json")), false);
});
