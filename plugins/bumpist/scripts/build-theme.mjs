#!/usr/bin/env node
// Builds the service's colors with bumpist-design's token build, so its contrast and principle gate
// (WCAG pairs, UI-003, UI-005, UI-010) decides whether a theme is allowed. Nothing is copied by hand.
//
//   node build-theme.mjs [.bumpist folder]                 → uses .bumpist/theme.tokens.json (C1)
//   node build-theme.mjs [.bumpist folder] --theme paper   → a theme bumpist-design already has
//   node build-theme.mjs [.bumpist folder] --input <C1 file> --out <dir>
//        → one comp's theme (.bumpist/comps/<screen>/<option>/theme.tokens.json) into its own folder
//
// Steps: get bumpist-design (BUMPIST_DESIGN_DIR, or a shallow clone in .bumpist/.cache), add the theme,
// pnpm install + build @bumpist/tokens, then copy dist/{tokens.css,tailwind.css,tokens.json} to
// .bumpist/tokens/ (or --out). On a gate failure it prints the reasons, takes the theme back out of
// bumpist-design so the next build isn't blocked by it, and exits 1, so the colors can be adjusted.
// bumpist-design isn't on npm yet (its README: npm from v1.0), which is why it is built from source.
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { join, parse, resolve } from "node:path";

// On Windows, pnpm and gh are .cmd shims that need a shell. One quoted command line, not an args array:
// an args array with shell:true is joined unquoted (DEP0190), which breaks paths with spaces.
const quote = (a) => (/[\s"&|<>^()]/.test(a) ? `"${a.replace(/"/g, '""')}"` : a);
const spawnCmd = (cmd, cmdArgs, opts) =>
  process.platform === "win32"
    ? spawnSync([cmd, ...cmdArgs].map(quote).join(" "), { ...opts, shell: true })
    : spawnSync(cmd, cmdArgs, opts);

const REPO = "https://github.com/parksubeom/bumpist-design.git";
const args = process.argv.slice(2);
const themeAt = args.indexOf("--theme");
const builtIn = themeAt >= 0 ? args.splice(themeAt, 2)[1] : null;
const inputAt = args.indexOf("--input");
const inputArg = inputAt >= 0 ? args.splice(inputAt, 2)[1] : null;
const outAt = args.indexOf("--out");
const outArg = outAt >= 0 ? args.splice(outAt, 2)[1] : null;
const ws = resolve(args[0] ?? ".bumpist");

const sh = (cmd, cmdArgs, cwd) => {
  const r = spawnCmd(cmd, cmdArgs, { cwd, encoding: "utf8" });
  return { ok: r.status === 0, out: `${r.stdout ?? ""}${r.stderr ?? ""}`.trim() };
};
const fail = (msg) => {
  console.error(`✗ ${msg}`);
  process.exit(1);
};
// Non-recursive on purpose: recursive fs calls crash Node 24 on Windows paths with non-ASCII characters.
const ensureDir = (p) => existsSync(p) || mkdirSync(p);
const ensureDirs = (p) => {
  const target = resolve(p);
  const { root } = parse(target);
  let cur = root;
  for (const part of target.slice(root.length).split(/[\\/]/).filter(Boolean)) ensureDir((cur = join(cur, part)));
};

if (!existsSync(ws)) fail(`${ws} not found`);
if (builtIn && inputArg) fail("use --theme or --input, not both");
const ownTheme = inputArg ? resolve(inputArg) : join(ws, "theme.tokens.json");
let themeId = builtIn;
if (!builtIn) {
  if (!existsSync(ownTheme)) fail(`${ownTheme} not found. Write a C1 theme there, or pass --theme paper.`);
  themeId = JSON.parse(readFileSync(ownTheme, "utf8")).id;
  if (!/^[a-z][a-z0-9-]*$/.test(themeId ?? "")) fail(`theme id "${themeId}" must be lowercase letters, digits and dashes`);
}

// 1. bumpist-design source
let design = process.env.BUMPIST_DESIGN_DIR ? resolve(process.env.BUMPIST_DESIGN_DIR) : null;
if (!design) {
  ensureDir(join(ws, ".cache"));
  design = join(ws, ".cache", "bumpist-design");
  if (!existsSync(design)) {
    const c = sh("git", ["clone", "--depth", "1", REPO, design], ws);
    if (!c.ok) fail(`could not download bumpist-design:\n${c.out}`);
  }
}
const tokensPkg = join(design, "packages", "tokens");
const themesDir = join(tokensPkg, "src", "themes");
if (!existsSync(themesDir)) fail(`${themesDir} not found; is ${design} a bumpist-design checkout?`);

// 2. the theme
if (!builtIn) copyFileSync(ownTheme, join(themesDir, `${themeId}.tokens.json`));
else if (!existsSync(join(themesDir, `${builtIn}.tokens.json`))) fail(`bumpist-design has no theme "${builtIn}"`);

// 3. install and build (the build runs the gate first and writes nothing when it fails)
if (!existsSync(join(design, "node_modules"))) {
  const i = sh("pnpm", ["install", "--frozen-lockfile"], design);
  if (!i.ok) fail(`pnpm install failed in ${design}:\n${i.out}`);
}
const b = sh("pnpm", ["--filter", "@bumpist/tokens", "build"], design);
if (!b.ok) {
  console.error(b.out);
  // A refused theme left in bumpist-design would make every later build (paper included) fail too.
  // unlinkSync, not rmSync: rmSync exits Node 24 on Windows paths with non-ASCII characters, uncatchable.
  const refused = join(themesDir, `${themeId}.tokens.json`);
  if (!builtIn && existsSync(refused)) unlinkSync(refused);
  fail("the theme did not pass bumpist-design's gate. Adjust the colors named above and run again.");
}

// 4. copy the results into the service
const out = outArg ? resolve(outArg) : join(ws, "tokens");
ensureDirs(out);
for (const f of ["tokens.css", "tailwind.css", "tokens.json"]) copyFileSync(join(tokensPkg, "dist", f), join(out, f));
if (!builtIn) copyFileSync(join(themesDir, `${themeId}.tokens.json`), ownTheme); // now carries the contrast results
const commit = sh("git", ["rev-parse", "--short", "HEAD"], design).out;
writeFileSync(join(out, "SOURCE"), `bumpist-design ${commit}\ntheme ${themeId}\n`);
console.log(b.out.split("\n").filter((l) => l.startsWith("✓")).join("\n"));
console.log(`✓ ${out} (theme ${themeId}, bumpist-design ${commit})`);
