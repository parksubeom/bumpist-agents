#!/usr/bin/env node
// Fetches real products' DESIGN.md files, so the design stage starts from a documented design
// instead of one the agent makes up. Two archives, both MIT:
//   omd      → oh-my-design (github.com/kwakseongjae/oh-my-design), web/references/<id>/
//              graded files; a value nobody could confirm is left out. Has Korean products.
//   awesome  → awesome-design-md (github.com/VoltAgent/awesome-design-md), design-md/<id>/
// Each DESIGN.md describes a company's design, which belongs to that company. The pipeline uses it
// as a reference and records where it came from; it never copies logos, names or brand fonts.
//
//   node references.mjs list [--source omd|awesome]          ids in each archive
//   node references.mjs info <id>...                          oh-my-design metadata (country, category, ...)
//   node references.mjs get <id>... [--source omd|awesome] [--to .bumpist/references]
//
// get writes <to>/<id>/DESIGN.md, reference.json (oh-my-design only) and SOURCE.json with the archive,
// the commit it was read at and the URL. Files are read at one commit so a later run gets the same text.
// Without --source, oh-my-design is tried first.
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join, parse, resolve } from "node:path";
import { pathToFileURL } from "node:url";

export const ARCHIVES = {
  omd: {
    name: "oh-my-design",
    repo: "kwakseongjae/oh-my-design",
    dir: "web/references",
    page: (id) => `https://oh-my-design.kr/${id}/design.md`,
  },
  awesome: {
    name: "awesome-design-md",
    repo: "VoltAgent/awesome-design-md",
    dir: "design-md",
    page: (id) => `https://github.com/VoltAgent/awesome-design-md/tree/main/design-md/${id}`,
  },
};

const HEADERS = { "user-agent": "bumpist-agents", accept: "application/vnd.github+json" };

// Ids are folder names such as "toss" or "linear.app". Anything else could leave the archive folder.
export const validId = (id) => typeof id === "string" && /^[a-z0-9][a-z0-9._-]*$/i.test(id) && !id.includes("..");

// Non-recursive on purpose: recursive fs calls crash Node 24 on Windows paths with non-ASCII characters.
function mkdirs(p) {
  const target = resolve(p);
  if (existsSync(target)) return;
  const { root } = parse(target);
  let cur = root;
  for (const part of target.slice(root.length).split(/[\\/]/).filter(Boolean)) {
    cur = join(cur, part);
    if (!existsSync(cur)) mkdirSync(cur);
  }
}

async function getJson(fetchImpl, url) {
  const r = await fetchImpl(url, { headers: HEADERS });
  if (!r.ok) throw new Error(`${url} → HTTP ${r.status}`);
  return r.json();
}

async function getText(fetchImpl, url) {
  const r = await fetchImpl(url, { headers: { "user-agent": HEADERS["user-agent"] } });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`${url} → HTTP ${r.status}`);
  return r.text();
}

export async function headCommit(source, fetchImpl = fetch) {
  const a = ARCHIVES[source];
  const c = await getJson(fetchImpl, `https://api.github.com/repos/${a.repo}/commits/HEAD`);
  return c.sha;
}

const raw = (a, sha, path) => `https://raw.githubusercontent.com/${a.repo}/${sha}/${path}`;

export async function list(source, fetchImpl = fetch) {
  const a = ARCHIVES[source];
  const items = await getJson(fetchImpl, `https://api.github.com/repos/${a.repo}/contents/${a.dir}`);
  return items.filter((i) => i.type === "dir" && validId(i.name)).map((i) => i.name).sort();
}

// oh-my-design keeps catalog facts in reference.json: name, Korean name, country, category, verified date.
export async function info(id, fetchImpl = fetch, sha = "HEAD") {
  if (!validId(id)) throw new Error(`"${id}" is not a valid reference id`);
  const a = ARCHIVES.omd;
  const text = await getText(fetchImpl, raw(a, sha, `${a.dir}/${id}/reference.json`));
  if (text === null) return { id, found: false };
  const c = JSON.parse(text).catalog ?? {};
  return {
    id,
    found: true,
    name: c.name,
    nameKo: c.display_name_kr,
    country: c.country,
    category: c.category,
    primary: c.primary_color,
    verified: c.verified,
    designSystem: c.ds?.name,
  };
}

// Reads one reference at a fixed commit. Returns null when the archive doesn't have it.
export async function fetchReference(id, source, fetchImpl = fetch, sha) {
  if (!validId(id)) throw new Error(`"${id}" is not a valid reference id`);
  const a = ARCHIVES[source];
  const commit = sha ?? (await headCommit(source, fetchImpl));
  const designMd = await getText(fetchImpl, raw(a, commit, `${a.dir}/${id}/DESIGN.md`));
  if (designMd === null) return null;
  const referenceJson = source === "omd" ? await getText(fetchImpl, raw(a, commit, `${a.dir}/${id}/reference.json`)) : null;
  return {
    designMd,
    referenceJson,
    source: {
      id,
      archive: a.name,
      repo: `https://github.com/${a.repo}`,
      commit,
      url: a.page(id),
      file: raw(a, commit, `${a.dir}/${id}/DESIGN.md`),
      license: "MIT (archive). The design described belongs to its company; used here as a reference.",
    },
  };
}

export async function get(id, { source, to, fetchImpl = fetch, now = () => new Date().toISOString(), commits = {} } = {}) {
  const order = source ? [source] : ["omd", "awesome"];
  for (const s of order) {
    commits[s] ??= await headCommit(s, fetchImpl);
    const ref = await fetchReference(id, s, fetchImpl, commits[s]);
    if (!ref) continue;
    const dir = join(to, id);
    mkdirs(dir);
    writeFileSync(join(dir, "DESIGN.md"), ref.designMd);
    if (ref.referenceJson) writeFileSync(join(dir, "reference.json"), ref.referenceJson);
    writeFileSync(join(dir, "SOURCE.json"), `${JSON.stringify({ ...ref.source, fetchedAt: now() }, null, 2)}\n`);
    return { id, dir, archive: ref.source.archive };
  }
  return { id, dir: null, archive: null };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const args = process.argv.slice(2);
  const take = (flag) => {
    const at = args.indexOf(flag);
    return at >= 0 ? args.splice(at, 2)[1] : null;
  };
  const source = take("--source");
  const to = resolve(take("--to") ?? join(".bumpist", "references"));
  const [cmd, ...ids] = args;
  if (source && !ARCHIVES[source]) {
    console.error(`--source must be ${Object.keys(ARCHIVES).join(" or ")}`);
    process.exit(2);
  }
  try {
    if (cmd === "list") {
      for (const s of source ? [source] : Object.keys(ARCHIVES)) {
        const ids = await list(s);
        console.log(`${ARCHIVES[s].name} (${ids.length}): ${ids.join(" ")}`);
      }
    } else if (cmd === "info" && ids.length) {
      for (const id of ids) {
        const i = await info(id);
        if (!i.found) console.log(`${id}: oh-my-design에 없음`);
        else console.log(`${id}: ${i.name}${i.nameKo ? ` (${i.nameKo})` : ""} · ${i.country ?? "?"} · ${i.category ?? "?"} · primary ${i.primary ?? "?"} · verified ${i.verified ?? "?"}${i.designSystem ? ` · ${i.designSystem}` : ""}`);
      }
    } else if (cmd === "get" && ids.length) {
      mkdirs(to);
      const commits = {};
      let missing = 0;
      for (const id of ids) {
        const r = await get(id, { source, to, commits });
        if (r.dir) console.log(`✓ ${id} ← ${r.archive} (${r.dir})`);
        else {
          missing++;
          console.log(`✗ ${id}: ${source ? ARCHIVES[source].name : "두 아카이브 모두"}에 없어요`);
        }
      }
      process.exit(missing ? 1 : 0);
    } else {
      console.error("usage: node references.mjs list [--source omd|awesome] | info <id>... | get <id>... [--source omd|awesome] [--to <dir>]");
      process.exit(2);
    }
  } catch (e) {
    console.error(`✗ ${e.message}`);
    process.exit(1);
  }
}
