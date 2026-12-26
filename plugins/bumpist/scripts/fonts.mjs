// Open-licence fonts for the comps, so the person sees the reference's typeface and not whatever is
// installed on their computer. Only faces whose licence lets anyone redistribute them are listed; a
// brand face kept by its company is never fetched. Files are pinned to one package version and kept in
// .bumpist/.cache/fonts/ (outside the repository). The comps themselves never link a font: choose.mjs
// adds the @font-face rules when it shows them.
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join, parse, resolve } from "node:path";

const CDN = "https://cdn.jsdelivr.net/npm";

export const FONTS = {
  pretendard: {
    families: ["Pretendard Variable", "Pretendard"],
    file: "PretendardVariable.woff2",
    url: `${CDN}/pretendard@1.3.9/dist/web/variable/woff2/PretendardVariable.woff2`,
    weight: "45 920",
    license: "SIL Open Font License 1.1",
  },
  inter: {
    families: ["Inter Variable", "Inter"],
    file: "inter-latin-wght-normal.woff2",
    url: `${CDN}/@fontsource-variable/inter@5.3.2/files/inter-latin-wght-normal.woff2`,
    weight: "100 900",
    license: "SIL Open Font License 1.1",
    latin: true,
  },
  "ibm-plex-sans": {
    families: ["IBM Plex Sans Variable", "IBM Plex Sans"],
    file: "ibm-plex-sans-latin-wght-normal.woff2",
    url: `${CDN}/@fontsource-variable/ibm-plex-sans@5.3.1/files/ibm-plex-sans-latin-wght-normal.woff2`,
    weight: "100 700",
    license: "SIL Open Font License 1.1",
    latin: true,
  },
};

const LATIN = "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD";

const families = (stack) =>
  String(stack ?? "")
    .split(",")
    .map((s) => s.trim().replace(/^["']|["']$/g, "").toLowerCase())
    .filter(Boolean);

// The listed fonts a set of font stacks names, in order of first appearance.
export function fontsFor(stacks) {
  const named = stacks.flatMap(families);
  return Object.entries(FONTS)
    .filter(([, f]) => f.families.some((n) => named.includes(n.toLowerCase())))
    .map(([id]) => id);
}

// @font-face rules for the given font ids; urlFor(file) gives the address the page can load.
export function fontFaceCss(ids, urlFor) {
  return ids
    .filter((id) => FONTS[id])
    .flatMap((id) => {
      const f = FONTS[id];
      return f.families.map(
        (name) =>
          `@font-face{font-family:"${name}";src:url("${urlFor(f.file)}") format("woff2");font-weight:${f.weight};font-style:normal;font-display:swap;${f.latin ? `unicode-range:${LATIN};` : ""}}`,
      );
    })
    .join("\n");
}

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

export const fontDir = (ws) => join(ws, ".cache", "fonts");

// Downloads the files that aren't there yet. Returns the ids now available and the ones that failed.
export async function getFonts(ws, ids, fetchImpl = fetch) {
  const dir = fontDir(ws);
  mkdirs(dir);
  const ready = [];
  const failed = [];
  for (const id of ids) {
    const f = FONTS[id];
    if (!f) continue;
    const path = join(dir, f.file);
    if (existsSync(path)) {
      ready.push(id);
      continue;
    }
    try {
      const r = await fetchImpl(f.url, { headers: { "user-agent": "bumpist-agents" } });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      writeFileSync(path, Buffer.from(await r.arrayBuffer()));
      ready.push(id);
    } catch (e) {
      failed.push(`${id}: ${e.message}`);
    }
  }
  return { ready, failed };
}

// Which listed fonts are already downloaded.
export const availableFonts = (ws, ids) => ids.filter((id) => FONTS[id] && existsSync(join(fontDir(ws), FONTS[id].file)));
