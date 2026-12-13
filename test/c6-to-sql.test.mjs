// Tests for plugins/bumpist/scripts/c6-to-sql.mjs. Run with: node --test test/c6-to-sql.test.mjs
// These check the generated text. The policies were also run on Postgres (PGlite) with two users
// acting on each other's rows; see the 0.1.0 notes in README.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { toSql } from "../plugins/bumpist/scripts/c6-to-sql.mjs";

const SCRIPT = "plugins/bumpist/scripts/c6-to-sql.mjs";
const $schema = "https://parksubeom.github.io/bumpist-agents/schemas/data/v0.json";

const team = {
  $schema,
  tenancy: "team",
  roles: ["owner", "reviewer"],
  entities: [
    { name: "workspace", fields: [{ name: "id", type: "uuid", required: true }], owner: "id", access: { owner: ["read", "create", "update"], reviewer: ["read"] } },
    {
      name: "order",
      fields: [
        { name: "id", type: "uuid", required: true },
        { name: "workspace_id", type: "uuid", required: true, references: "workspace.id" },
        { name: "status", type: "enum", values: ["open", "it's done"] },
      ],
      owner: "workspace_id",
      access: { owner: ["read", "create", "delete"], reviewer: ["read"] },
    },
  ],
};

const user = {
  $schema,
  tenancy: "user",
  roles: ["writer"],
  entities: [
    { name: "profile", fields: [{ name: "id", type: "uuid", required: true }, { name: "nickname", type: "text", unique: true }], owner: "id", access: { writer: ["read", "update"] }, public: ["read"] },
    { name: "note", fields: [{ name: "owner_id", type: "uuid", required: true }, { name: "body", type: "text" }], owner: "owner_id", access: { writer: ["read", "create"] } },
  ],
};

test("every table gets row-level security (DATA-001)", () => {
  for (const model of [team, user]) {
    const sql = toSql(model);
    const tables = [...sql.matchAll(/^create table (public\.\S+)/gm)].map((m) => m[1]);
    assert.ok(tables.length >= 3);
    for (const t of tables) assert.match(sql, new RegExp(`alter table ${t.replace(/[."]/g, "\\$&")} enable row level security;`), t);
  }
});

test("team tenancy: membership decides, and the creator joins before the row exists", () => {
  const sql = toSql(team);
  assert.match(sql, /create policy "order: read \(owner, reviewer\)" on public\."order" for select to authenticated using \(public\.bumpist_has_role\("workspace_id", array\['owner', 'reviewer'\]\)\);/);
  assert.match(sql, /create policy "order: delete \(owner\)"/);
  assert.doesNotMatch(sql, /"order: update/, "no role may update orders, so there is no update policy");
  assert.match(sql, /language sql volatile security definer/, "must see the membership written by the trigger in the same statement");
  assert.match(sql, /before insert on public\."workspace"/);
  assert.match(sql, /deferrable initially deferred/);
  assert.match(sql, /'it''s done'/, "quotes in enum values are escaped");
  assert.doesNotMatch(sql, /create policy[^\n]*bumpist_members[^\n]*for (insert|update|delete)/, "nobody but the server writes memberships");
});

test("user tenancy: rows are the signed-in person's, roles can't be self-assigned", () => {
  const sql = toSql(user);
  assert.match(sql, /"id" uuid primary key default auth\.uid\(\)/, "a self-owned profile is keyed by the person's id");
  assert.match(sql, /"owner_id" uuid not null default auth\.uid\(\)/);
  assert.match(sql, /  id uuid primary key default gen_random_uuid\(\)/, "an entity without id gets one");
  assert.match(sql, /"nickname" text unique/);
  assert.match(sql, /using \("owner_id" = auth\.uid\(\) and public\.bumpist_role\(\) in \('writer'\)\)/);
  assert.match(sql, /"profile: public read" on public\."profile" for select to anon, authenticated using \(true\)/);
  assert.doesNotMatch(sql, /create policy[^\n]*bumpist_profiles[^\n]*for (insert|update|delete)/);
});

test("team tenancy without exactly one team entity is refused", () => {
  const noTeam = structuredClone(team);
  noTeam.entities[0].owner = "workspace_id_missing";
  assert.throws(() => toSql({ ...noTeam, entities: [noTeam.entities[1]] }), /exactly one entity whose owner is its own "id"/);
});

test("--check passes on the same output and fails after the model changes", () => {
  const dir = mkdtempSync(join(tmpdir(), "bumpist-sql-"));
  const model = join(dir, "data-model.json");
  const migration = join(dir, "init.sql");
  writeFileSync(model, JSON.stringify(user));
  writeFileSync(migration, toSql(user).replace(/\n/g, "\r\n"));
  const ok = spawnSync(process.execPath, [SCRIPT, model, "--check", migration], { encoding: "utf8" });
  assert.equal(ok.status, 0, ok.stdout + ok.stderr);
  writeFileSync(model, JSON.stringify({ ...user, roles: ["writer", "editor"] }));
  const drift = spawnSync(process.execPath, [SCRIPT, model, "--check", migration], { encoding: "utf8" });
  assert.equal(drift.status, 1);
  assert.match(drift.stdout, /no longer matches/);
});

test("the output is the same every time", () => {
  assert.equal(toSql(team), toSql(structuredClone(team)));
});
