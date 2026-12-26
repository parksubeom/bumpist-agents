// Tests for status.mjs, preview.mjs and doctor.mjs. Run with: node --test test/scripts.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { status } from "../plugins/bumpist/scripts/status.mjs";
import { previewHtml } from "../plugins/bumpist/scripts/preview.mjs";
import { impeccableFor, OMD_AGENTS, OMD_SKILLS, omdFor, skillFor, STAGE_NEEDS, STAGE_OPTIONAL } from "../plugins/bumpist/scripts/doctor.mjs";

const at = "2026-12-13T10:00:00Z";
function service(files) {
  const dir = mkdtempSync(join(tmpdir(), "bumpist-status-"));
  mkdirSync(join(dir, ".bumpist"));
  for (const [name, doc] of Object.entries(files)) writeFileSync(join(dir, ".bumpist", name), JSON.stringify(doc));
  return dir;
}
const approved = (...stages) => stages.map((stage) => ({ stage, by: "수범", at }));

test("status: nothing started", () => {
  const s = status(service({}));
  assert.equal(s.started, false);
  assert.equal(s.next, "brief");
});

test("status: a gate is done only when approved", () => {
  assert.equal(status(service({ "state.json": { stage: "brief", approvals: [], updatedAt: at } })).next, "brief");
  const s = status(service({ "state.json": { stage: "spec", approvals: approved("brief", "spec"), updatedAt: at } }));
  assert.equal(s.next, "design");
  assert.equal(s.stages[1].approvedBy, "수범");
});

test("status: open tasks send the pipeline back to build", () => {
  const dir = service({
    "state.json": { stage: "verify", approvals: approved("brief", "spec", "design"), updatedAt: at },
    "tasks.json": { tasks: [{ id: "a", kind: "screen", title: "홈", done: true }, { id: "b", kind: "screen", title: "lint 고치기", done: false, from: "verify" }] },
    "quality.json": { checks: [{ id: "lint", status: "failure" }, { id: "visual-qa", status: "failure", blocking: false }] },
  });
  const s = status(dir);
  assert.equal(s.next, "build");
  assert.deepEqual(s.tasks, { done: 1, total: 2, open: ["lint 고치기"] });
  assert.deepEqual(s.quality.failed, ["lint"], "non-blocking failures are not listed");
});

test("status: ship needs the person's approval, then retro", () => {
  const base = { stage: "ship", updatedAt: at };
  assert.equal(status(service({ "state.json": { ...base, approvals: approved("brief", "spec", "design") } })).next, "ship");
  assert.equal(status(service({ "state.json": { ...base, approvals: approved("brief", "spec", "design", "ship") } })).next, "retro");
});

test("status: going back asks for the human checks again", () => {
  const all = approved("brief", "spec", "design", "ship");
  // A change after publishing: stage back to build, the old ship approval no longer counts.
  const change = status(service({
    "state.json": { stage: "verify", approvals: all, updatedAt: at },
    "tasks.json": { tasks: [{ id: "a", kind: "screen", title: "홈", screen: "home", done: true, from: "person" }] },
  }));
  assert.equal(change.next, "ship");
  // A next version: approvals from before the new run are history.
  const next = status(service({
    "state.json": { stage: "brief", approvals: all, updatedAt: at },
    "metrics.json": { runs: [{ startedAt: "2026-11-01T00:00:00Z" }, { startedAt: "2026-12-14T00:00:00Z" }] },
  }));
  assert.equal(next.next, "brief");
  assert.equal(next.stages[0].approvedBy, undefined);
  // Approvals in the current run count.
  const run = status(service({
    "state.json": { stage: "spec", approvals: approved("brief", "spec"), updatedAt: at },
    "metrics.json": { runs: [{ startedAt: at }] },
  }));
  assert.equal(run.next, "design");
});

test("status: a later approval can't skip an unfinished stage", () => {
  const s = status(service({ "state.json": { stage: "brief", approvals: approved("brief", "design"), updatedAt: at } }));
  assert.equal(s.next, "spec");
  assert.equal(s.stages.find((x) => x.id === "design").done, false);
});

test("preview: frames follow the profile and text is escaped", () => {
  const html = previewHtml({
    profile: { "/": "consumer", "/admin": "workspace" },
    theme: "paper",
    screens: [
      { id: "home", route: "/", blocks: ["목록"], states: ["ready", "empty"], copy: { empty: "<b>없어요</b>" } },
      { id: "admin", route: "/admin/users", blocks: ["표"], states: ["ready"] },
    ],
  });
  assert.match(html, /<html lang="ko" data-theme="paper"/);
  assert.match(html, /frame frame--consumer/);
  assert.match(html, /frame frame--workspace/);
  assert.match(html, /아직 아무것도 없을 때/);
  assert.match(html, /&lt;b&gt;없어요&lt;\/b&gt;/);
  assert.doesNotMatch(html, /<b>없어요<\/b>/);
});

test("preview: a chosen comp replaces the wireframe and the page follows its mode", () => {
  const comp = '<html lang="ko" data-theme="svc-a" data-mode="light"><head><link rel="stylesheet" href="tokens/tokens.css"></head><body><h1>시안</h1></body></html>';
  const html = previewHtml(
    {
      profile: "consumer",
      theme: "svc-a",
      mode: "dark",
      screens: [
        { id: "landing", route: "/", blocks: ["첫 화면"], states: ["ready"], comp: ".bumpist/comps/landing/a/index.html" },
        { id: "done", route: "/done", blocks: ["완료"], states: ["ready"] },
      ],
    },
    { comps: { landing: { html: comp, base: "file:///svc/.bumpist/comps/landing/a/" } } },
  );
  assert.match(html, /<html lang="ko" data-theme="svc-a" data-mode="dark">/);
  assert.match(html, /comp comp--consumer/);
  assert.match(html, /srcdoc="[^"]*data-mode=&quot;dark&quot;/, "the comp is shown in the chosen mode");
  assert.match(html, /&lt;base href=&quot;file:\/\/\/svc\/\.bumpist\/comps\/landing\/a\/&quot;&gt;/);
  assert.equal(html.match(/frame frame--consumer/g).length, 1, "the screen without a comp keeps its wireframe");
});

test("doctor: oh-my-design is found in the user's or the project's .claude, and the design stage needs it", () => {
  const base = mkdtempSync(join(tmpdir(), "bumpist-claude-"));
  const svc = mkdtempSync(join(tmpdir(), "bumpist-svc-"));
  assert.deepEqual(skillFor("hangul", svc, base), { ok: false });
  for (const d of [join(base, "skills"), join(base, "skills", "hangul")]) mkdirSync(d);
  writeFileSync(join(base, "skills", "hangul", "SKILL.md"), "---\nname: hangul\n---");
  assert.equal(skillFor("hangul", svc, base).ok, true);
  for (const d of [join(svc, ".claude"), join(svc, ".claude", "skills"), join(svc, ".claude", "skills", "omd-restraint")]) mkdirSync(d);
  writeFileSync(join(svc, ".claude", "skills", "omd-restraint", "SKILL.md"), "x");
  assert.equal(skillFor("omd-restraint", svc, base).where, join(svc, ".claude", "skills", "omd-restraint"));
  for (const [stage, skills] of Object.entries(STAGE_OPTIONAL)) for (const s of skills) assert.ok(!STAGE_NEEDS[stage].includes(s), `${stage} must not require ${s}`);
  assert.ok(STAGE_NEEDS.design.includes("oh-my-design"));
  assert.deepEqual(STAGE_OPTIONAL.verify, ["oh-my-design"]);
  const partial = omdFor(svc, base);
  assert.equal(partial.ok, false);
  assert.ok(partial.missing.includes("omd-landing") && partial.missing.includes("omd-designer-review"));
  for (const name of Object.keys(OMD_SKILLS)) {
    if (!skillFor(name, svc, base).ok) {
      mkdirSync(join(base, "skills", name));
      writeFileSync(join(base, "skills", name, "SKILL.md"), "x");
    }
  }
  assert.deepEqual(omdFor(svc, base).missing, OMD_AGENTS.map((a) => `${a} 역할`), "skills alone are not enough: omd:landing hands work to its sub-agents");
  mkdirSync(join(svc, ".claude", "agents"));
  for (const a of OMD_AGENTS) writeFileSync(join(svc, ".claude", "agents", `${a}.md`), "x");
  assert.equal(omdFor(svc, base).ok, true);
});

test("doctor: impeccable must be usable in this folder", () => {
  const here = join(tmpdir(), "svc");
  assert.deepEqual(impeccableFor(here, {}), { ok: false, why: "missing" });
  assert.equal(impeccableFor(here, { "impeccable@impeccable": [{ scope: "user", version: "4.13.1" }] }).ok, true);
  const elsewhere = impeccableFor(here, { "impeccable@impeccable": [{ scope: "local", projectPath: join(tmpdir(), "other") }] });
  assert.equal(elsewhere.why, "elsewhere");
  assert.equal(impeccableFor(join(here, "app"), { "impeccable@impeccable": [{ scope: "project", projectPath: here, version: "4" }] }).ok, true);
});
