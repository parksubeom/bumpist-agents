// Tests for references.mjs with a fake fetch (no network). Run with: node --test test/references.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { get, info, list, validId } from "../plugins/bumpist/scripts/references.mjs";

const SHA = { "kwakseongjae/oh-my-design": "omd111", "VoltAgent/awesome-design-md": "awe222" };
// A tiny GitHub: commits, folder listings and raw files at a commit.
function fakeFetch(files) {
  const calls = [];
  const impl = async (url) => {
    calls.push(url);
    const res = (status, body) => ({ ok: status === 200, status, json: async () => JSON.parse(body), text: async () => body });
    let m = url.match(/^https:\/\/api\.github\.com\/repos\/([^/]+\/[^/]+)\/commits\/HEAD$/);
    if (m) return res(200, JSON.stringify({ sha: SHA[m[1]] }));
    m = url.match(/^https:\/\/api\.github\.com\/repos\/([^/]+\/[^/]+)\/contents\/(.+)$/);
    if (m) {
      const prefix = `${m[1]}@${SHA[m[1]]}/${m[2]}/`;
      const dirs = [...new Set(Object.keys(files).filter((k) => k.startsWith(prefix)).map((k) => k.slice(prefix.length).split("/")[0]))];
      return res(200, JSON.stringify([...dirs.map((name) => ({ name, type: "dir" })), { name: "README.md", type: "file" }]));
    }
    m = url.match(/^https:\/\/raw\.githubusercontent\.com\/([^/]+\/[^/]+)\/([^/]+)\/(.+)$/);
    if (m) {
      const sha = m[2] === "HEAD" ? SHA[m[1]] : m[2];
      const body = files[`${m[1]}@${sha}/${m[3]}`];
      return body === undefined ? res(404, "Not Found") : res(200, body);
    }
    return res(500, "unexpected");
  };
  return { impl, calls };
}

const FILES = {
  "kwakseongjae/oh-my-design@omd111/web/references/toss/DESIGN.md": "# Toss\n## Colors\nprimary #3182f6",
  "kwakseongjae/oh-my-design@omd111/web/references/toss/reference.json": JSON.stringify({
    catalog: { name: "Toss", display_name_kr: "토스", country: "KR", category: "fintech", primary_color: "#0064ff", verified: "2026-07-11", ds: { name: "TDS Mobile" } },
  }),
  "VoltAgent/awesome-design-md@awe222/design-md/vercel/DESIGN.md": "# Vercel",
};

test("ids can't leave the archive folder", () => {
  for (const ok of ["toss", "linear.app", "bmw-m", "together.ai"]) assert.equal(validId(ok), true, ok);
  for (const bad of ["../x", "a/b", "", "..", ".hidden", "a\\b"]) assert.equal(validId(bad), false, bad);
});

test("list reads folder names only", async () => {
  const { impl } = fakeFetch(FILES);
  assert.deepEqual(await list("omd", impl), ["toss"]);
  assert.deepEqual(await list("awesome", impl), ["vercel"]);
});

test("info reads oh-my-design's catalog facts", async () => {
  const { impl } = fakeFetch(FILES);
  assert.deepEqual(await info("toss", impl), {
    id: "toss", found: true, name: "Toss", nameKo: "토스", country: "KR", category: "fintech", primary: "#0064ff", verified: "2026-07-11", designSystem: "TDS Mobile",
  });
  assert.deepEqual(await info("nope", impl), { id: "nope", found: false });
  await assert.rejects(info("../etc", impl), /not a valid reference id/);
});

test("get prefers oh-my-design, falls back to awesome-design-md, and pins the commit", async () => {
  const to = mkdtempSync(join(tmpdir(), "bumpist-refs-"));
  const { impl, calls } = fakeFetch(FILES);
  const now = () => "2026-12-26T00:00:00Z";
  const commits = {};

  const toss = await get("toss", { to, fetchImpl: impl, now, commits });
  assert.equal(toss.archive, "oh-my-design");
  assert.match(readFileSync(join(to, "toss", "DESIGN.md"), "utf8"), /primary #3182f6/);
  assert.equal(existsSync(join(to, "toss", "reference.json")), true);
  const src = JSON.parse(readFileSync(join(to, "toss", "SOURCE.json"), "utf8"));
  assert.equal(src.commit, "omd111");
  assert.equal(src.url, "https://oh-my-design.kr/toss/design.md");
  assert.equal(src.fetchedAt, "2026-12-26T00:00:00Z");
  assert.ok(calls.some((c) => c.includes("/omd111/web/references/toss/DESIGN.md")), "read at the pinned commit");

  const vercel = await get("vercel", { to, fetchImpl: impl, now, commits });
  assert.equal(vercel.archive, "awesome-design-md");
  assert.equal(existsSync(join(to, "vercel", "reference.json")), false);
  assert.equal(JSON.parse(readFileSync(join(to, "vercel", "SOURCE.json"), "utf8")).commit, "awe222");

  assert.equal(calls.filter((c) => c.endsWith("/commits/HEAD")).length, 2, "one commit lookup per archive");
  assert.deepEqual(await get("nope", { to, fetchImpl: impl, now, commits }), { id: "nope", dir: null, archive: null });
  assert.equal((await get("toss", { to, source: "awesome", fetchImpl: impl, now, commits })).dir, null, "--source limits the archives");
});
