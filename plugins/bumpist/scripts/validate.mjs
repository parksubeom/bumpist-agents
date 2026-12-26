#!/usr/bin/env node
// Validates Bumpist pipeline files against their contracts, with no dependencies.
//   state.json      → C4 state       (schemas/workspace/v0.json#/$defs/state)
//   decisions.json  → C4 decisions   (schemas/workspace/v0.json#/$defs/decisions)
//   screens.json    → C4 screens     (schemas/workspace/v0.json#/$defs/screens)
//   tasks.json      → C4 tasks       (schemas/workspace/v0.json#/$defs/tasks)
//   metrics.json    → C4 metrics     (schemas/workspace/v0.json#/$defs/metrics)
//   data-model.json → C6 data model  (schemas/data/v0.json)
//   catalog.json    → C2 catalog     (copy of bumpist-design's schema in schemas/vendor/)
//   quality*.json   → C5 quality     (copy of bumpist-ship's schema in schemas/vendor/)
// Covers the JSON Schema subset the contracts use (type, required, properties, items, enum, const,
// pattern, minItems, minimum, maximum, additionalProperties, $ref, oneOf, date-time, uri) plus checks a
// schema can't express. Files in the same folder are checked against each other: screens against the
// data model and the catalog, tasks against the screens.
//
//   node validate.mjs <file>... [--approved <stage>]
// Prints a reason per problem and exits 1 if any file fails.
import { existsSync, readFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const loadJson = (p) => JSON.parse(readFileSync(p, "utf8"));
const WORKSPACE = loadJson(join(here, "../schemas/workspace/v0.json"));
const DATA = loadJson(join(here, "../schemas/data/v0.json"));
const CATALOG = loadJson(join(here, "../schemas/vendor/bumpist-design/catalog/v0.json"));
const QUALITY = loadJson(join(here, "../schemas/vendor/bumpist-ship/quality/v0.json"));
const DATE_TIME = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?(Z|[+-]\d\d:\d\d)$/;
const URI = /^[a-z][a-z0-9+.-]*:\/\/\S+$/i;

const typeOf = (v) =>
  Array.isArray(v) ? "array" : v === null ? "null" : Number.isInteger(v) ? "integer" : typeof v;
const at = (path) => path || "(root)";

function resolveRef(root, ref) {
  return ref.replace(/^#\//, "").split("/").reduce((node, key) => node[key], root);
}

function check(value, schema, root, path, errors) {
  if (schema.$ref) return check(value, resolveRef(root, schema.$ref), root, path, errors);
  if (schema.oneOf) {
    const matches = schema.oneOf.filter((s) => {
      const e = [];
      check(value, s, root, path, e);
      return e.length === 0;
    }).length;
    if (matches !== 1) errors.push(`${at(path)}: does not match any allowed form`);
    return;
  }
  if ("const" in schema && value !== schema.const) {
    errors.push(`${at(path)}: must be ${JSON.stringify(schema.const)}`);
    return;
  }
  if (schema.enum && !schema.enum.includes(value)) {
    errors.push(`${at(path)}: ${JSON.stringify(value)} is not one of ${schema.enum.join(", ")}`);
    return;
  }
  if (schema.type) {
    const t = typeOf(value);
    if (t !== schema.type && !(schema.type === "number" && t === "integer")) {
      errors.push(`${at(path)}: expected ${schema.type}, got ${t}`);
      return;
    }
  }
  if (typeof value === "string") {
    if (schema.pattern && !new RegExp(schema.pattern).test(value))
      errors.push(`${at(path)}: "${value}" does not match ${schema.pattern}`);
    if (schema.format === "date-time" && !DATE_TIME.test(value))
      errors.push(`${at(path)}: "${value}" is not an ISO 8601 date-time`);
    if (schema.format === "uri" && !URI.test(value)) errors.push(`${at(path)}: "${value}" is not a URI`);
  }
  if (typeof value === "number") {
    if (schema.minimum !== undefined && value < schema.minimum)
      errors.push(`${at(path)}: ${value} is below the minimum ${schema.minimum}`);
    if (schema.maximum !== undefined && value > schema.maximum)
      errors.push(`${at(path)}: ${value} is above the maximum ${schema.maximum}`);
  }
  if (Array.isArray(value)) {
    if (schema.minItems && value.length < schema.minItems)
      errors.push(`${at(path)}: needs at least ${schema.minItems} item(s)`);
    if (schema.items) value.forEach((v, i) => check(v, schema.items, root, `${path}[${i}]`, errors));
  }
  if (typeOf(value) === "object") {
    for (const key of schema.required ?? [])
      if (!(key in value)) errors.push(`${at(path)}: missing required "${key}"`);
    for (const [key, v] of Object.entries(value)) {
      const sub = schema.properties?.[key] ?? (typeof schema.additionalProperties === "object" ? schema.additionalProperties : null);
      if (sub) check(v, sub, root, path ? `${path}.${key}` : key, errors);
      else if (schema.additionalProperties === false) errors.push(`${at(path)}: unknown property "${key}"`);
    }
  }
}

/* ── Rules a schema can't express ─────────────────────────────── */

const duplicates = (list) => list.filter((v, i) => v !== undefined && list.indexOf(v) !== i);

function dataModelRules(model, errors) {
  if (model.$schema !== DATA.$id) errors.push(`$schema: must be "${DATA.$id}"`);
  const roles = new Set(model.roles ?? []);
  const entities = Array.isArray(model.entities) ? model.entities : [];
  const fieldsOf = new Map();
  for (const e of entities) {
    if (fieldsOf.has(e.name)) errors.push(`entities: "${e.name}" is defined more than once`);
    fieldsOf.set(e.name, new Set((e.fields ?? []).map((f) => f.name)));
  }
  entities.forEach((e, i) => {
    const where = `entities[${i}] (${e.name})`;
    const seen = new Set();
    for (const f of e.fields ?? []) {
      if (seen.has(f.name)) errors.push(`${where}.fields: "${f.name}" is defined more than once`);
      seen.add(f.name);
      if (f.type === "enum" && !(f.values?.length > 0))
        errors.push(`${where}.fields.${f.name}: enum field needs a non-empty "values" list`);
      if (f.references) {
        const [entity, field] = f.references.split(".");
        if (!fieldsOf.get(entity)?.has(field))
          errors.push(`${where}.fields.${f.name}: references "${f.references}", which is not an existing entity.field`);
      }
    }
    if (e.owner !== undefined && !seen.has(e.owner))
      errors.push(`${where}.owner: "${e.owner}" is not one of the entity's fields`);
    for (const role of Object.keys(e.access ?? {}))
      if (!roles.has(role)) errors.push(`${where}.access: role "${role}" is not listed in roles`);
  });
}

function decisionRules(doc, errors) {
  const list = Array.isArray(doc.decisions) ? doc.decisions : [];
  for (const id of new Set(duplicates(list.map((d) => d.id)))) errors.push(`decisions: id "${id}" is used more than once`);
  list.forEach((d, i) => {
    if (d.supersedes === undefined) return;
    const target = list.findIndex((x) => x.id === d.supersedes);
    if (target === -1) errors.push(`decisions[${i}] (${d.id}).supersedes: "${d.supersedes}" is not an earlier decision`);
    else if (target >= i) errors.push(`decisions[${i}] (${d.id}).supersedes: "${d.supersedes}" must come before it`);
  });
}

// The profile a route gets: a single profile, or the longest matching route prefix.
function profileFor(route, profile) {
  if (typeof profile === "string") return profile;
  const prefixes = Object.keys(profile ?? {})
    .filter((p) => route === p || route.startsWith(p.endsWith("/") ? p : `${p}/`) || p === "/")
    .sort((a, b) => b.length - a.length);
  return prefixes.length ? profile[prefixes[0]] : undefined;
}

function screenRules(doc, errors, sibling, dir) {
  const screens = Array.isArray(doc.screens) ? doc.screens : [];
  for (const id of new Set(duplicates(screens.map((s) => s.id)))) errors.push(`screens: id "${id}" is used more than once`);
  for (const r of new Set(duplicates(screens.map((s) => s.route)))) errors.push(`screens: route "${r}" is used more than once`);
  if (doc.profile && typeof doc.profile === "object")
    for (const prefix of Object.keys(doc.profile))
      if (!prefix.startsWith("/")) errors.push(`profile: route prefix "${prefix}" must start with "/"`);

  const model = sibling("data-model.json");
  const entities = model ? new Set((model.entities ?? []).map((e) => e.name)) : null;
  const catalog = sibling("catalog.json");
  const components = catalog ? new Map((catalog.components ?? []).map((c) => [c.name, c])) : null;

  screens.forEach((s, i) => {
    const where = `screens[${i}] (${s.id})`;
    if (typeof s.route === "string" && !s.route.startsWith("/")) errors.push(`${where}.route: "${s.route}" must start with "/"`);
    if (Array.isArray(s.states) && !s.states.includes("ready")) errors.push(`${where}.states: must include "ready"`);
    if (Array.isArray(s.blocks) && s.blocks.length === 0) errors.push(`${where}.blocks: needs at least 1 block`);
    // The chosen comp is a file in the service folder (the folder that holds .bumpist/).
    if (typeof s.comp === "string" && s.comp.startsWith(".bumpist/comps/") && !s.comp.includes("..") && dir && !existsSync(resolve(dirname(dir), s.comp)))
      errors.push(`${where}.comp: ${s.comp} not found`);
    if (entities)
      for (const e of s.entities ?? [])
        if (!entities.has(e)) errors.push(`${where}.entities: "${e}" is not an entity in data-model.json`);
    if (components) {
      const profile = profileFor(s.route ?? "", doc.profile);
      for (const name of s.components ?? []) {
        const c = components.get(name);
        if (!c) errors.push(`${where}.components: "${name}" is not in catalog.json`);
        else if (profile && c.profiles && !c.profiles.includes(profile))
          errors.push(`${where}.components: "${name}" is for ${c.profiles.join(", ")} screens, but this screen is ${profile}`);
      }
    }
  });
}

function taskRules(doc, errors, sibling) {
  const tasks = Array.isArray(doc.tasks) ? doc.tasks : [];
  const ids = new Set(tasks.map((t) => t.id));
  for (const id of new Set(duplicates(tasks.map((t) => t.id)))) errors.push(`tasks: id "${id}" is used more than once`);
  const screensDoc = sibling("screens.json");
  const screenIds = screensDoc ? new Set((screensDoc.screens ?? []).map((s) => s.id)) : null;

  tasks.forEach((t, i) => {
    const where = `tasks[${i}] (${t.id})`;
    if (!(t.acceptance?.length > 0)) errors.push(`${where}.acceptance: needs at least 1 check a person can see`);
    for (const dep of t.dependsOn ?? []) {
      if (dep === t.id) errors.push(`${where}.dependsOn: a task can't depend on itself`);
      else if (!ids.has(dep)) errors.push(`${where}.dependsOn: "${dep}" is not a task id`);
    }
    if (t.kind === "screen" && !t.screen) errors.push(`${where}: a screen task needs "screen"`);
    if (t.screen && screenIds && !screenIds.has(t.screen))
      errors.push(`${where}.screen: "${t.screen}" is not a screen in screens.json`);
  });

  // Every designed screen gets built.
  if (screenIds) {
    const built = new Set(tasks.filter((t) => t.kind === "screen").map((t) => t.screen));
    for (const id of screenIds) if (!built.has(id)) errors.push(`tasks: screen "${id}" from screens.json has no screen task`);
  }

  // No cycles: repeatedly take tasks whose dependencies are all taken.
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const done = new Set();
  let progress = true;
  while (progress) {
    progress = false;
    for (const t of byId.values()) {
      if (done.has(t.id)) continue;
      if ((t.dependsOn ?? []).every((d) => done.has(d) || !byId.has(d))) {
        done.add(t.id);
        progress = true;
      }
    }
  }
  const stuck = [...byId.keys()].filter((id) => !done.has(id));
  if (stuck.length) errors.push(`tasks: dependsOn forms a cycle through ${stuck.join(", ")}`);
}

function catalogRules(doc, errors) {
  const names = (doc.components ?? []).map((c) => c.name);
  for (const n of new Set(duplicates(names))) errors.push(`components: "${n}" is listed more than once`);
}

function qualityRules(doc, errors) {
  const ids = (doc.checks ?? []).map((c) => c.id);
  for (const id of new Set(duplicates(ids))) errors.push(`checks: "${id}" is reported more than once`);
  (doc.checks ?? []).forEach((c, i) => {
    if (c.score !== undefined && c.id !== "visual-qa") errors.push(`checks[${i}] (${c.id}).score: only visual-qa has a score`);
  });
}

/* ── File kinds ───────────────────────────────────────────────── */

const C4 = (def, label, rules) => ({
  label,
  validate(doc, errors, sibling, dir) {
    check(doc, WORKSPACE.$defs[def], WORKSPACE, "", errors);
    rules?.(doc, errors, sibling, dir);
  },
});

const KINDS = {
  "state.json": C4("state", "C4 state"),
  "decisions.json": C4("decisions", "C4 decisions", decisionRules),
  "screens.json": C4("screens", "C4 screens", screenRules),
  "tasks.json": C4("tasks", "C4 tasks", taskRules),
  "metrics.json": C4("metrics", "C4 metrics"),
  "data-model.json": {
    label: "C6 data model",
    validate(doc, errors) {
      check(doc, DATA, DATA, "", errors);
      dataModelRules(doc, errors);
    },
  },
  "catalog.json": {
    label: "C2 catalog",
    validate(doc, errors) {
      check(doc, CATALOG, CATALOG, "", errors);
      catalogRules(doc, errors);
    },
  },
  "quality.json": {
    label: "C5 quality",
    validate(doc, errors) {
      check(doc, QUALITY, QUALITY, "", errors);
      qualityRules(doc, errors);
    },
  },
};

// quality.json and fragments such as quality-ci.json are all C5.
const kindOf = (file) => KINDS[basename(file)] ?? (/^quality-[\w-]+\.json$/.test(basename(file)) ? KINDS["quality.json"] : undefined);

const args = process.argv.slice(2);
const flag = args.indexOf("--approved");
const approved = flag >= 0 ? args.splice(flag, 2)[1] : null;
if (args.length === 0) {
  console.error(`usage: node validate.mjs <${Object.keys(KINDS).join(" | ")}>... [--approved <stage>]`);
  process.exit(2);
}

// A file next to the one being checked, or null when it is missing or not JSON.
function siblingOf(file) {
  return (name) => {
    const p = join(dirname(file), name);
    if (!existsSync(p)) return null;
    try {
      return loadJson(p);
    } catch {
      return null;
    }
  };
}

let failed = 0;
for (const file of args) {
  const kind = kindOf(file);
  const errors = [];
  let doc;
  if (!kind) errors.push(`unknown file: expected ${Object.keys(KINDS).join(", ")}`);
  else if (!existsSync(file)) errors.push("file not found");
  else {
    try {
      doc = loadJson(file);
    } catch (e) {
      errors.push(`invalid JSON (${e.message})`);
    }
  }
  if (doc !== undefined) {
    kind.validate(doc, errors, siblingOf(file), dirname(resolve(file)));
    if (approved && basename(file) === "state.json" && !(doc.approvals ?? []).some((a) => a?.stage === approved))
      errors.push(`approvals: no approval for stage "${approved}"`);
  }
  const label = kind ? ` (${kind.label})` : "";
  if (errors.length) {
    failed++;
    console.log(`✗ ${file}${label}`);
    for (const e of errors) console.log(`  - ${e}`);
  } else console.log(`✓ ${file}${label}`);
}
process.exit(failed ? 1 : 0);
