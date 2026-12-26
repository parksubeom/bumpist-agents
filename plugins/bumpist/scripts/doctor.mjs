#!/usr/bin/env node
// Checks the tools a stage needs and says, in plain words, how to fix what is missing.
//   node doctor.mjs [--for <stage>] [--json]
// Without --for it checks everything. Exit 1 when something a requested stage needs is missing;
// optional skills (oh-my-design) are listed with their fix but never fail the check.
// It only reads: versions, login status and Claude Code's plugin list. It never installs anything.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

// On Windows, pnpm and gh are .cmd shims that need a shell. One quoted command line, not an args array:
// an args array with shell:true is joined unquoted (DEP0190), which breaks paths with spaces.
const quote = (a) => (/[\s"&|<>^()]/.test(a) ? `"${a.replace(/"/g, '""')}"` : a);
const spawnCmd = (cmd, cmdArgs, opts) =>
  process.platform === "win32"
    ? spawnSync([cmd, ...cmdArgs].map(quote).join(" "), { ...opts, shell: true })
    : spawnSync(cmd, cmdArgs, opts);

const run = (cmd, args) => {
  const r = spawnCmd(cmd, args, { encoding: "utf8", timeout: 15000 });
  return { ok: r.status === 0, out: `${r.stdout ?? ""}${r.stderr ?? ""}`.trim() };
};
const version = (text) => text.match(/(\d+)\.(\d+)\.(\d+)/)?.slice(1).map(Number) ?? null;

// Where Claude Code keeps its plugin list.
function installedPlugins() {
  const base = process.env.CLAUDE_CONFIG_DIR ?? join(homedir(), ".claude");
  const p = join(base, "plugins", "installed_plugins.json");
  if (!existsSync(p)) return {};
  try {
    return JSON.parse(readFileSync(p, "utf8")).plugins ?? {};
  } catch {
    return {};
  }
}

// impeccable must be usable in this folder: installed for the user, or locally for this project.
export function impeccableFor(cwd, plugins = installedPlugins()) {
  const entries = Object.entries(plugins)
    .filter(([key]) => key.startsWith("impeccable@"))
    .flatMap(([, list]) => list);
  if (!entries.length) return { ok: false, why: "missing" };
  const here = resolve(cwd).toLowerCase();
  const usable = entries.find((e) => e.scope === "user" || (e.projectPath && here.startsWith(resolve(e.projectPath).toLowerCase())));
  if (usable) return { ok: true, version: usable.version };
  return { ok: false, why: "elsewhere", where: entries.map((e) => e.projectPath).filter(Boolean) };
}

// oh-my-design skills (github.com/kwakseongjae/oh-my-design, MIT), installed one by one with the skills CLI.
// Not the whole bundle: its omd-init and omd-autopilot write DESIGN.md and build screens themselves,
// which is the design and build stages' job here.
export const OMD_SKILLS = {
  hangul: "한국어 줄바꿈, 글자 간격, 문구 규칙",
  "omd-slop-audit": "생성한 티가 나는 화면",
  "omd-restraint": "첫 화면의 요소 수와 강조색 수",
};

// A Claude Code skill is usable when its SKILL.md is in the user's or this project's .claude/skills
// (where `npx skills add ... -a claude-code` puts it, with or without -g).
export function skillFor(name, cwd, base = process.env.CLAUDE_CONFIG_DIR ?? join(homedir(), ".claude")) {
  const places = [join(base, "skills", name), join(resolve(cwd), ".claude", "skills", name)];
  const where = places.find((p) => existsSync(join(p, "SKILL.md")));
  return where ? { ok: true, where } : { ok: false };
}

export const STAGE_NEEDS = {
  brief: [],
  spec: [],
  design: ["node", "impeccable"],
  scaffold: ["node", "git", "pnpm"],
  plan: [],
  build: ["node", "git", "pnpm", "impeccable"],
  verify: ["node", "git", "pnpm", "impeccable"],
  ship: ["node", "git", "pnpm", "gh"],
  retro: ["git"],
};

// Used when installed, reported when not, never blocking: the stage runs without them.
export const STAGE_OPTIONAL = {
  design: ["hangul"],
  build: ["hangul"],
  verify: ["omd-slop-audit", "omd-restraint"],
};

export function doctor(cwd = process.cwd()) {
  const checks = [];
  const add = (id, ok, detail, fix) => checks.push({ id, ok, detail, fix: ok ? undefined : fix });

  const [maj, min] = version(process.version) ?? [0, 0];
  add(
    "node",
    (maj === 20 && min >= 19) || (maj === 22 && min >= 12) || maj > 22,
    `Node ${process.version}`,
    "Node.js 22 이상이 필요해요. nodejs.org 에서 LTS 버전을 설치한 뒤 Claude Code 를 다시 열어 주세요.",
  );

  const git = run("git", ["--version"]);
  add("git", git.ok, git.ok ? git.out : "git 없음", "git 이 필요해요. git-scm.com 에서 설치한 뒤 Claude Code 를 다시 열어 주세요.");

  const pnpm = run("pnpm", ["--version"]);
  add(
    "pnpm",
    pnpm.ok,
    pnpm.ok ? `pnpm ${pnpm.out}` : "pnpm 없음",
    "pnpm 이 필요해요. 이 대화창에 `! corepack enable pnpm` 을 입력해 주세요. 안 되면 `! npm install -g pnpm` 을 입력해 주세요.",
  );

  const gh = run("gh", ["--version"]);
  const ghAuth = gh.ok ? run("gh", ["auth", "status"]) : { ok: false };
  add(
    "gh",
    gh.ok && ghAuth.ok,
    !gh.ok ? "GitHub CLI 없음" : ghAuth.ok ? "GitHub 로그인됨" : "GitHub 에 로그인하지 않음",
    !gh.ok
      ? "GitHub CLI(gh)가 필요해요. cli.github.com 에서 설치한 뒤 Claude Code 를 다시 열어 주세요."
      : "GitHub 에 로그인해야 해요. 이 대화창에 `! gh auth login` 을 입력하고 안내대로 브라우저에서 로그인해 주세요.",
  );

  const imp = impeccableFor(cwd);
  add(
    "impeccable",
    imp.ok,
    imp.ok ? `impeccable ${imp.version}` : imp.why === "elsewhere" ? `다른 폴더에만 설치됨: ${imp.where.join(", ")}` : "impeccable 없음",
    "화면 품질 도구 impeccable 이 필요해요. 이 대화창에 `/plugin marketplace add pbakaus/impeccable` 를 입력하고, 이어서 `/plugin install impeccable@impeccable` 을 입력해 설치 범위를 user 로 골라 주세요. 그다음 Claude Code 를 다시 열어 주세요.",
  );

  for (const [name, what] of Object.entries(OMD_SKILLS)) {
    const skill = skillFor(name, cwd);
    add(
      name,
      skill.ok,
      skill.ok ? `oh-my-design ${name}` : `oh-my-design ${name} 없음 (${what})`,
      `없어도 진행돼요. 이 스킬이 있으면 ${what}까지 확인해요. 쓰려면 이 대화창에 \`! npx skills add kwakseongjae/oh-my-design --skill ${name} -a claude-code -g\` 를 입력한 뒤 Claude Code 를 다시 열어 주세요.`,
    );
  }
  return checks;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const args = process.argv.slice(2);
  const json = args.includes("--json");
  const forAt = args.indexOf("--for");
  const stage = forAt >= 0 ? args[forAt + 1] : null;
  if (stage && !(stage in STAGE_NEEDS)) {
    console.error(`unknown stage "${stage}". Stages: ${Object.keys(STAGE_NEEDS).join(", ")}`);
    process.exit(2);
  }
  const checks = doctor();
  const optional = stage ? (STAGE_OPTIONAL[stage] ?? []) : Object.keys(OMD_SKILLS);
  const needed = stage ? STAGE_NEEDS[stage] : checks.map((c) => c.id).filter((id) => !optional.includes(id));
  const missing = checks.filter((c) => needed.includes(c.id) && !c.ok);
  const missingOptional = checks.filter((c) => optional.includes(c.id) && !c.ok);
  if (json) console.log(JSON.stringify({ stage, checks, missing: missing.map((c) => c.id), missingOptional: missingOptional.map((c) => c.id) }, null, 2));
  else {
    console.log(stage ? `${stage} 단계 준비 확인` : "준비 확인");
    for (const c of checks) if (needed.includes(c.id)) console.log(` ${c.ok ? "✓" : "✗"} ${c.detail}${c.ok ? "" : `\n   → ${c.fix}`}`);
    for (const c of checks) if (optional.includes(c.id)) console.log(` ${c.ok ? "✓" : "·"} (선택) ${c.detail}${c.ok ? "" : `\n   → ${c.fix}`}`);
    if (!missing.length) console.log("준비가 다 됐어요.");
  }
  process.exit(missing.length ? 1 : 0);
}
