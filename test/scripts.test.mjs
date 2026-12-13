// Tests for status.mjs, preview.mjs and doctor.mjs. Run with: node --test test/scripts.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { status } from "../plugins/bumpist/scripts/status.mjs";
import { previewHtml } from "../plugins/bumpist/scripts/preview.mjs";
import { impeccableFor } from "../plugins/bumpist/scripts/doctor.mjs";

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

test("doctor: impeccable must be usable in this folder", () => {
  const here = join(tmpdir(), "svc");
  assert.deepEqual(impeccableFor(here, {}), { ok: false, why: "missing" });
  assert.equal(impeccableFor(here, { "impeccable@impeccable": [{ scope: "user", version: "4.13.1" }] }).ok, true);
  const elsewhere = impeccableFor(here, { "impeccable@impeccable": [{ scope: "local", projectPath: join(tmpdir(), "other") }] });
  assert.equal(elsewhere.why, "elsewhere");
  assert.equal(impeccableFor(join(here, "app"), { "impeccable@impeccable": [{ scope: "project", projectPath: here, version: "4" }] }).ok, true);
});
