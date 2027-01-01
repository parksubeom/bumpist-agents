// Tests for plugins/bumpist/scripts/validate.mjs. Run with: node --test test/validate.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const VALIDATE = "plugins/bumpist/scripts/validate.mjs";

function run(files, extra = []) {
  const dir = mkdtempSync(join(tmpdir(), "bumpist-validate-"));
  const paths = Object.entries(files).map(([name, doc]) => {
    const p = join(dir, name);
    writeFileSync(p, typeof doc === "string" ? doc : JSON.stringify(doc));
    return p;
  });
  const r = spawnSync(process.execPath, [VALIDATE, ...paths, ...extra], { encoding: "utf8" });
  return { code: r.status, out: r.stdout + r.stderr };
}

const state = {
  $schema: "https://parksubeom.github.io/bumpist-agents/schemas/workspace/v0.json#/$defs/state",
  stage: "brief",
  approvals: [{ stage: "brief", by: "someone", at: "2026-11-01T12:00:00Z" }],
  updatedAt: "2026-11-01T12:00:00Z",
};

const dataModel = {
  $schema: "https://parksubeom.github.io/bumpist-agents/schemas/data/v0.json",
  tenancy: "team",
  roles: ["owner", "reviewer"],
  entities: [
    {
      name: "workspace",
      fields: [{ name: "id", type: "uuid", required: true }],
      owner: "id",
      access: { owner: ["read", "update"], reviewer: ["read"] },
    },
    {
      name: "request",
      fields: [
        { name: "id", type: "uuid", required: true },
        { name: "workspace_id", type: "uuid", required: true, references: "workspace.id" },
        { name: "status", type: "enum", values: ["pending", "approved"] },
      ],
      owner: "workspace_id",
      access: { owner: ["read", "update"], reviewer: ["read", "update"] },
    },
  ],
};

test("valid state and data model pass", () => {
  const r = run({ "state.json": state, "data-model.json": dataModel }, ["--approved", "brief"]);
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /✓ .*state\.json \(C4 state\)/);
  assert.match(r.out, /✓ .*data-model\.json \(C6 data model\)/);
});

test("state errors are reported per item", () => {
  const bad = { stage: "planning", approvals: [{ stage: "brief", at: "yesterday" }], updatedAt: "2026-11-01" };
  const r = run({ "state.json": bad });
  assert.equal(r.code, 1);
  assert.match(r.out, /stage: "planning" is not one of brief, spec/);
  assert.match(r.out, /approvals\[0\]: missing required "by"/);
  assert.match(r.out, /approvals\[0\]\.at: "yesterday" is not an ISO 8601 date-time/);
  assert.match(r.out, /updatedAt: "2026-11-01" is not an ISO 8601 date-time/);
});

test("--approved fails when the stage has no approval", () => {
  const r = run({ "state.json": { ...state, approvals: [] } }, ["--approved", "brief"]);
  assert.equal(r.code, 1);
  assert.match(r.out, /no approval for stage "brief"/);
});

test("data model rules a schema can't express", () => {
  const bad = structuredClone(dataModel);
  bad.entities[1].owner = "author_id";
  bad.entities[1].access.admin = ["read"];
  bad.entities[1].fields[1].references = "team.id";
  bad.entities[1].fields[2].values = [];
  const r = run({ "data-model.json": bad });
  assert.equal(r.code, 1);
  assert.match(r.out, /request\)\.owner: "author_id" is not one of the entity's fields/);
  assert.match(r.out, /role "admin" is not listed in roles/);
  assert.match(r.out, /references "team\.id", which is not an existing entity\.field/);
  assert.match(r.out, /status: enum field needs a non-empty "values" list/);
});

test("data model schema errors are reported", () => {
  const bad = { ...structuredClone(dataModel), tenancy: "org", roles: [] };
  delete bad.entities[0].owner;
  bad.entities[0].fields[0].type = "string";
  const r = run({ "data-model.json": bad });
  assert.equal(r.code, 1);
  assert.match(r.out, /tenancy: "org" is not one of user, team/);
  assert.match(r.out, /roles: needs at least 1 item/);
  assert.match(r.out, /entities\[0\]: missing required "owner"/);
  assert.match(r.out, /entities\[0\]\.fields\[0\]\.type: "string" is not one of/);
});

test("unknown file names and invalid JSON fail", () => {
  assert.match(run({ "brief.json": {} }).out, /unknown file/);
  assert.match(run({ "state.json": "{ not json" }).out, /invalid JSON/);
});

test("plugin schema copies match the published schemas", () => {
  for (const name of ["workspace", "data"]) {
    assert.deepEqual(
      JSON.parse(readFileSync(`plugins/bumpist/schemas/${name}/v0.json`, "utf8")),
      JSON.parse(readFileSync(`schemas/${name}/v0.json`, "utf8")),
      `plugins/bumpist/schemas/${name}/v0.json drifted from schemas/${name}/v0.json`,
    );
  }
});

/* ── 0.1.0: decisions, screens, tasks, catalog, quality ───────────────── */

const catalog = JSON.parse(readFileSync("plugins/bumpist/catalog/provisional.json", "utf8"));

const screens = {
  $schema: "https://parksubeom.github.io/bumpist-agents/schemas/workspace/v0.json#/$defs/screens",
  profile: { "/": "consumer", "/admin": "workspace" },
  theme: "paper",
  screens: [
    { id: "home", route: "/", blocks: ["hero", "request-list"], components: ["Card", "Button"], states: ["ready", "loading", "empty", "error"], entities: ["request"] },
    { id: "admin-requests", route: "/admin/requests", blocks: ["table"], components: ["Table"], states: ["ready", "loading", "empty", "error", "forbidden"], entities: ["request"] },
  ],
};

const tasks = {
  tasks: [
    { id: "data", kind: "data", title: "tables and policies", acceptance: ["a reviewer can't read another workspace's requests"], done: false },
    { id: "home", kind: "screen", screen: "home", title: "home", dependsOn: ["data"], acceptance: ["empty list shows the first action"], done: false },
    { id: "admin", kind: "screen", screen: "admin-requests", title: "admin list", dependsOn: ["data"], acceptance: ["a member sees the forbidden state"], done: false },
  ],
};

test("provisional catalog passes C2", () => {
  const r = run({ "catalog.json": catalog });
  assert.equal(r.code, 0, r.out);
});

test("screens, tasks and decisions pass together", () => {
  const decisions = {
    decisions: [
      { id: "profile", stage: "design", question: "주로 어디서 쓰나요?", options: ["휴대폰", "컴퓨터"], choice: "휴대폰", by: "someone", at: "2026-12-13T10:00:00Z" },
      { id: "profile-admin", stage: "design", question: "관리 화면은?", choice: "컴퓨터", by: "pipeline", why: "UI rule: tables need 1280px", at: "2026-12-13T10:01:00Z", supersedes: "profile" },
    ],
  };
  const r = run({ "data-model.json": dataModel, "catalog.json": catalog, "screens.json": screens, "tasks.json": tasks, "decisions.json": decisions });
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /✓ .*screens\.json \(C4 screens\)/);
  assert.match(r.out, /✓ .*tasks\.json \(C4 tasks\)/);
  assert.match(r.out, /✓ .*decisions\.json \(C4 decisions\)/);
});

test("screens are checked against the data model and the catalog", () => {
  const bad = structuredClone(screens);
  bad.screens[0].components.push("Carousel");
  bad.screens[0].components.push("Table"); // workspace-only component on a consumer screen
  bad.screens[0].entities = ["invoice"];
  bad.screens[1].route = "/";
  bad.screens[1].states = ["loading"];
  const r = run({ "data-model.json": dataModel, "catalog.json": catalog, "screens.json": bad });
  assert.equal(r.code, 1);
  assert.match(r.out, /"Carousel" is not in catalog\.json/);
  assert.match(r.out, /"Table" is for workspace screens, but this screen is consumer/);
  assert.match(r.out, /"invoice" is not an entity in data-model\.json/);
  assert.match(r.out, /route "\/" is used more than once/);
  assert.match(r.out, /states: must include "ready"/);
});

test("screens: a chosen comp must exist in the service folder, and mode is light, dark or system", () => {
  const svc = mkdtempSync(join(tmpdir(), "bumpist-comp-"));
  for (const d of [".bumpist", ".bumpist/comps", ".bumpist/comps/home", ".bumpist/comps/home/a"]) mkdirSync(join(svc, d));
  writeFileSync(join(svc, ".bumpist/comps/home/a/index.html"), "<!doctype html><html></html>");
  const doc = structuredClone(screens);
  doc.mode = "dark";
  doc.screens[0].comp = ".bumpist/comps/home/a/index.html";
  const file = join(svc, ".bumpist", "screens.json");
  const check = (d) => {
    writeFileSync(file, JSON.stringify(d));
    const r = spawnSync(process.execPath, [VALIDATE, file], { encoding: "utf8" });
    return { code: r.status, out: r.stdout + r.stderr };
  };
  assert.equal(check(doc).code, 0, check(doc).out);

  // The core screen oh-my-design draws lives in comps/<screen>/final/ (design skill step 9).
  mkdirSync(join(svc, ".bumpist/comps/home/final"));
  writeFileSync(join(svc, ".bumpist/comps/home/final/index.html"), "<!doctype html><html></html>");
  const drawn = structuredClone(doc);
  drawn.screens[0].comp = ".bumpist/comps/home/final/index.html";
  assert.equal(check(drawn).code, 0, check(drawn).out);

  const missing = structuredClone(doc);
  missing.screens[0].comp = ".bumpist/comps/home/b/index.html";
  assert.match(check(missing).out, /comp: \.bumpist\/comps\/home\/b\/index\.html not found/);

  const outside = structuredClone(doc);
  outside.screens[0].comp = "../elsewhere/a/index.html";
  outside.mode = "sepia";
  const r = check(outside);
  assert.equal(r.code, 1);
  assert.match(r.out, /screens\[0\]\.comp: ".*" does not match/);
  assert.doesNotMatch(r.out, /elsewhere\/a\/index\.html not found/, "paths outside .bumpist/comps are not looked up");
  assert.match(r.out, /mode: "sepia" is not one of light, dark, system/);
});

test("tasks: unknown screens, missing coverage, cycles and empty acceptance", () => {
  const bad = structuredClone(tasks);
  bad.tasks[0].dependsOn = ["admin"];
  bad.tasks[1].screen = "settings";
  bad.tasks[2].acceptance = [];
  bad.tasks.push({ id: "orphan", kind: "screen", title: "no screen", acceptance: ["x"], done: false });
  const r = run({ "screens.json": screens, "tasks.json": bad });
  assert.equal(r.code, 1);
  assert.match(r.out, /"settings" is not a screen in screens\.json/);
  assert.match(r.out, /screen "home" from screens\.json has no screen task/);
  assert.match(r.out, /dependsOn forms a cycle through data, home, admin/);
  assert.match(r.out, /\(admin\)\.acceptance: needs at least 1 check/);
  assert.match(r.out, /\(orphan\): a screen task needs "screen"/);
});

test("decisions: duplicate ids and supersedes that point nowhere", () => {
  const d = { id: "theme", stage: "design", question: "q", choice: "a", by: "someone", at: "2026-12-13T10:00:00Z" };
  const r = run({ "decisions.json": { decisions: [d, d, { ...d, id: "later", supersedes: "nope" }] } });
  assert.equal(r.code, 1);
  assert.match(r.out, /id "theme" is used more than once/);
  assert.match(r.out, /supersedes: "nope" is not an earlier decision/);
});

test("quality reports follow bumpist-ship's C5", () => {
  const ok = {
    $schema: "https://parksubeom.github.io/bumpist-ship/schemas/quality/v0.json",
    source: "bumpist:verify",
    commit: "3c84a2d",
    previewUrl: "https://example-git-main.vercel.app",
    checks: [{ id: "typecheck", status: "success" }, { id: "visual-qa", status: "warning", blocking: false, score: 72 }],
  };
  assert.equal(run({ "quality.json": ok }).code, 0);
  assert.equal(run({ "quality-ci.json": ok }).code, 0);
  const bad = { ...ok, $schema: "x", commit: "HEAD", extra: 1, checks: [{ id: "lint", status: "passed", score: 120 }] };
  const r = run({ "quality.json": bad });
  assert.equal(r.code, 1);
  assert.match(r.out, /\$schema: must be "https:\/\/parksubeom\.github\.io\/bumpist-ship/);
  assert.match(r.out, /commit: "HEAD" does not match/);
  assert.match(r.out, /unknown property "extra"/);
  assert.match(r.out, /status: "passed" is not one of/);
  assert.match(r.out, /score: 120 is above the maximum 100/);
  assert.match(r.out, /only visual-qa has a score/);
});

test("state accepts a guide level and rejects unknown ones", () => {
  assert.equal(run({ "state.json": { ...state, guide: "plain" } }).code, 0);
  assert.match(run({ "state.json": { ...state, guide: "easy" } }).out, /guide: "easy" is not one of plain, technical/);
});

test("vendored schemas keep their owners' $id", () => {
  const owner = (p) => JSON.parse(readFileSync(p, "utf8")).$id;
  assert.equal(owner("plugins/bumpist/schemas/vendor/bumpist-design/catalog/v0.json"), "https://parksubeom.github.io/bumpist-design/schemas/catalog/v0.json");
  assert.equal(owner("plugins/bumpist/schemas/vendor/bumpist-ship/quality/v0.json"), "https://parksubeom.github.io/bumpist-ship/schemas/quality/v0.json");
});
