#!/usr/bin/env node
// Checks the LLM-ready output of a build (spec: "LLM-ready docs", section 4).
// Run after `next build` of both apps:
//
//   pnpm --filter docs build && pnpm --filter web build
//   EVNX_BIN=$(command -v evnx) node scripts/check-llms.mjs
//
// 1. Every link in both llms.txt files reaches a file in the built output.
// 2. Every published guide is in docs llms.txt exactly once; every command with
//    a published guide is under "## Commands"; every published post is in
//    www llms.txt exactly once.
// 3. Every .md twin is valid UTF-8, has a heading, and has no JSX left over
//    outside code; every guide and post in the sitemaps has a twin.
// 4. The per-section llms-full files stay under the hard ceiling (warns over
//    the spec's ~400k budget). llms-full.txt itself is reported, not limited.
// 5. commands.json `evnx_version` equals `$EVNX_BIN --version`.
// 6. The export adds no secret its sources do not already contain: every
//    `evnx scan` finding in a twin has the same rule and masked value in the
//    page's own MDX. (The docs are full of deliberate example keys, so "scan
//    finds nothing" is not the rule; "nothing new" is.)
// 7. Every heading anchor in a docs twin (GitHub's slug rules) exists as an id
//    on the HTML page, so a deep link built from the Markdown works.
//
// 5 and 6 need EVNX_BIN, like check-cli-invocations.mjs. Without it they are
// skipped with a warning; CI sets it.

import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const arg = (name, dflt) => {
  const i = process.argv.indexOf(name);
  return i > -1 ? process.argv[i + 1] : dflt;
};
const OUT = {
  "docs.evnx.dev": join(ROOT, arg("--docs", "apps/docs/out")),
  "www.evnx.dev": join(ROOT, arg("--web", "apps/web/out")),
};
const DOCS = OUT["docs.evnx.dev"];
const WEB = OUT["www.evnx.dev"];
const BUDGET = 400_000;
const CEILING = 1_000_000;
const EVNX = process.env.EVNX_BIN;

const errors = [];
const warnings = [];
const fail = (m) => errors.push(m);
const warn = (m) => warnings.push(m);

for (const [host, dir] of Object.entries(OUT)) {
  if (!existsSync(join(dir, "llms.txt"))) {
    console.error(`check-llms: ${relative(ROOT, dir)}/llms.txt is missing. Build ${host} first.`);
    process.exit(2);
  }
}

function walk(dir) {
  return readdirSync(dir).flatMap((n) => {
    if (n === "_next" || n === "pagefind") return [];
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

/** A URL on one of our hosts → the file the static export serves for it. */
function fileFor(url) {
  const u = new URL(url);
  const out = OUT[u.host];
  if (!out) return undefined; // not ours: not checked
  const p = decodeURIComponent(u.pathname).replace(/\/$/, "") || "/";
  const candidates = /\.[a-z]+$/.test(p) ? [p] : p === "/" ? ["/index.html"] : [`${p}.html`, `${p}/index.html`];
  return candidates.map((c) => join(out, c)).find(existsSync) ?? null;
}

const read = (f) => readFileSync(f, "utf8");
const links = (md) => [...md.matchAll(/\]\((https?:\/\/[^)\s]+)\)/g)].map((m) => m[1]);
const sitemapUrls = (dir) => [...read(join(dir, "sitemap.xml")).matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);

// ── 1. links ────────────────────────────────────────────────────────────────
for (const [host, dir] of Object.entries(OUT)) {
  let checked = 0;
  for (const url of links(read(join(dir, "llms.txt")))) {
    const f = fileFor(url);
    if (f === undefined) continue;
    checked++;
    if (!f) fail(`1. ${host}/llms.txt links ${url}, which the build does not serve`);
  }
  console.log(`1. ${host}/llms.txt: ${checked} links to our hosts checked`);
}

// ── 2. coverage ─────────────────────────────────────────────────────────────
const docsLlms = read(join(DOCS, "llms.txt"));
const guideUrls = sitemapUrls(DOCS).filter((u) => /\/cli\/[^/]+\/.+/.test(u));
for (const u of guideUrls) {
  const n = docsLlms.split(`(${u}.md)`).length - 1;
  if (n !== 1) fail(`2. ${u}.md appears ${n} times in docs llms.txt (want 1)`);
}
const index = JSON.parse(read(join(ROOT, "packages/docs-content/src/command-index.json")));
const commandsBlock = docsLlms.split("## Commands")[1]?.split("\n## ")[0] ?? "";
for (const c of index.commands) {
  if (!c.guide || c.guide_draft) continue;
  const twin = `https://docs.evnx.dev${c.guide.replace(/^\/guides/, "/cli")}.md`;
  if (!guideUrls.includes(twin.slice(0, -3))) continue; // guide is a draft in frontmatter
  if (!commandsBlock.includes(`[evnx ${c.name}](${twin})`)) fail(`2. evnx ${c.name} is missing under "## Commands" in docs llms.txt`);
}
const webLlms = read(join(WEB, "llms.txt"));
const postUrls = sitemapUrls(WEB).filter((u) => /\/blog\/[^/]+$/.test(u));
for (const u of postUrls) {
  const n = webLlms.split(`(${u}.md)`).length - 1;
  if (n !== 1) fail(`2. ${u}.md appears ${n} times in www llms.txt (want 1)`);
}
console.log(`2. ${guideUrls.length} guides and ${postUrls.length} posts checked for llms.txt coverage`);

// ── 3. twins ────────────────────────────────────────────────────────────────
const twins = [...walk(DOCS), ...walk(WEB)].filter((f) => f.endsWith(".md"));
const decoder = new TextDecoder("utf-8", { fatal: true });
/** Lines outside fenced code; inline code spans removed unless `keepCode`. */
function prose(md, keepCode = false) {
  const out = [];
  let fence = null; // { char, len } of the open fence
  for (const line of md.split("\n")) {
    // A fence may sit inside a blockquote (`> ````). CommonMark: a closing
    // fence is the same character, at least as long, and nothing after it.
    const m = line.match(/^ {0,3}(?:> ?)*(`{3,}|~{3,})(.*)$/);
    if (m && !fence && !(m[1][0] === "`" && m[2].includes("`"))) {
      fence = { char: m[1][0], len: m[1].length };
      continue;
    }
    if (m && fence && m[1][0] === fence.char && m[1].length >= fence.len && !m[2].trim()) {
      fence = null;
      continue;
    }
    if (!fence) out.push(keepCode ? line : line.replace(/(`+)[\s\S]*?\1/g, ""));
  }
  return out;
}
for (const f of twins) {
  const rel = relative(ROOT, f);
  let md;
  try {
    md = decoder.decode(readFileSync(f));
  } catch {
    fail(`3. ${rel} is not valid UTF-8`);
    continue;
  }
  const lines = prose(md);
  if (!lines.some((l) => /^#{1,6} \S/.test(l))) fail(`3. ${rel} has no heading`);
  const jsx = lines.find((l) => /(^|[^\\])<[A-Z][A-Za-z0-9]*(\s|\/?>|$)/.test(l));
  if (jsx) fail(`3. ${rel} has JSX left over: ${jsx.trim().slice(0, 80)}`);
}
for (const u of [...guideUrls, ...postUrls]) if (!fileFor(`${u}.md`)) fail(`3. ${u} has no Markdown twin`);
console.log(`3. ${twins.length} Markdown twins checked`);

// ── 4. size ─────────────────────────────────────────────────────────────────
const full = join(DOCS, "llms-full.txt");
console.log(`4. llms-full.txt is ${statSync(full).size.toLocaleString("en")} bytes (complete; not limited)`);
const sectionDir = join(DOCS, "llms-full");
for (const n of existsSync(sectionDir) ? readdirSync(sectionDir) : []) {
  const size = statSync(join(sectionDir, n)).size;
  if (size > CEILING) fail(`4. llms-full/${n} is ${size} bytes, over the ${CEILING} ceiling: split the section`);
  else if (size > BUDGET * 0.8) warn(`4. llms-full/${n} is ${size} bytes (${Math.round((size / BUDGET) * 100)}% of the ~${BUDGET} budget)`);
}

// ── 5. version ──────────────────────────────────────────────────────────────
const commandsJson = JSON.parse(read(join(DOCS, "cli/commands.json")));
if (EVNX) {
  const bin = execFileSync(EVNX, ["--version"], { encoding: "utf8" }).trim().split(/\s+/).pop();
  if (bin !== commandsJson.evnx_version) fail(`5. commands.json says evnx ${commandsJson.evnx_version}, $EVNX_BIN is ${bin}`);
  else console.log(`5. commands.json matches evnx ${bin}`);
} else warn("5. skipped: EVNX_BIN is not set");

// ── 6. no new secrets ───────────────────────────────────────────────────────
function scan(cwd, paths) {
  try {
    return JSON.parse(execFileSync(EVNX, ["scan", "--no-config", "--json", ...paths], { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 64 << 20 })).findings;
  } catch (e) {
    if (e.stdout) return JSON.parse(e.stdout).findings; // exit 1 = findings
    throw e;
  }
}
if (EVNX) {
  const tmp = mkdtempSync(join(tmpdir(), "check-llms-"));
  try {
    // Copy the export outside the repo, so .gitignore and config do not apply.
    for (const f of twins) cpSync(f, join(tmp, f.startsWith(DOCS) ? "docs" : "web", relative(f.startsWith(DOCS) ? DOCS : WEB, f)));
    for (const n of ["llms.txt", "llms-full.txt"]) cpSync(join(DOCS, n), join(tmp, "docs", n));
    if (existsSync(sectionDir)) cpSync(sectionDir, join(tmp, "docs", "llms-full"), { recursive: true });
    cpSync(join(WEB, "llms.txt"), join(tmp, "web", "llms.txt"));
    const srcTmp = join(tmp, "src");
    cpSync(join(ROOT, "packages/docs-content/guides"), join(srcTmp, "guides"), { recursive: true });
    cpSync(join(ROOT, "apps/web/content/blog"), join(srcTmp, "blog"), { recursive: true });

    const key = (f) => `${f.rule_id}\t${f.value_preview}`;
    const bySource = new Map();
    for (const f of scan(srcTmp, ["."])) {
      const page = f.file.replace(/^\.\//, "").replace(/\.mdx?$/, "");
      if (!bySource.has(page)) bySource.set(page, new Set());
      bySource.get(page).add(key(f));
    }
    const anywhere = new Set([...bySource.values()].flatMap((s) => [...s]));
    const found = scan(join(tmp), ["docs", "web"]);
    let fresh = 0;
    for (const f of found) {
      const p = f.file.replace(/^\.\//, "");
      const page = p.startsWith("docs/cli/") ? `guides/${p.slice(9, -3)}` : p.startsWith("web/blog/") ? `blog/${p.slice(9, -3)}` : null;
      const known = page ? bySource.get(page) : anywhere;
      if (!known?.has(key(f))) {
        fresh++;
        fail(`6. ${f.location}: ${f.rule_id} (${f.value_preview}) is not in the page's source`);
      }
    }
    console.log(`6. ${found.length} scan findings in the export, ${fresh} not in their sources`);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
} else warn("6. skipped: EVNX_BIN is not set");

// ── 7. anchors ──────────────────────────────────────────────────────────────
// github-slugger, as rehype-slug uses it. Resolved through rehype-slug, since
// it is rehype-slug's dependency, not ours.
const rehypeSlug = realpathSync(join(ROOT, "apps/docs/node_modules/rehype-slug"));
const { default: GithubSlugger } = await import(pathToFileURL(join(rehypeSlug, "..", "github-slugger", "index.js")).href);
/** A Markdown heading's text as it renders: no code ticks, link targets, emphasis or escapes. */
const headingText = (h) =>
  h
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/`([^`]*)`/g, "$1")
    .replace(/(\*\*|__)(.+?)\1/g, "$2")
    .replace(/(^|\W)[*_](.+?)[*_](?=\W|$)/g, "$1$2")
    .replace(/\\(.)/g, "$1")
    .trim();
let anchors = 0;
for (const f of twins.filter((t) => t.startsWith(join(DOCS, "cli")))) {
  const html = fileFor(`https://docs.evnx.dev/${relative(DOCS, f).slice(0, -3)}`);
  if (!html) continue;
  const ids = new Set([...read(html).matchAll(/<h[2-6][^>]*\sid="([^"]+)"/g)].map((m) => m[1]));
  if (!ids.size) continue; // a section index: its headings are not rehype-slugged
  const slugger = new GithubSlugger();
  for (const line of prose(read(f), true)) {
    const m = line.match(/^(#{2,6}) (.+)$/);
    if (!m) continue;
    const id = slugger.slug(headingText(m[2]));
    anchors++;
    if (!ids.has(id)) fail(`7. ${relative(ROOT, f)}: "## ${m[2].slice(0, 60)}" → #${id}, which the HTML page does not have`);
  }
}
console.log(`7. ${anchors} heading anchors checked against the HTML`);

// ── result ──────────────────────────────────────────────────────────────────
for (const w of warnings) console.log(`  warning: ${w}`);
if (errors.length) {
  console.error(`\n✗ check-llms: ${errors.length} problem(s)`);
  for (const e of errors.slice(0, 50)) console.error(`  ${e}`);
  if (errors.length > 50) console.error(`  … and ${errors.length - 50} more`);
  process.exit(1);
}
console.log("\n✓ check-llms: llms.txt, llms-full, Markdown twins and commands.json are consistent");
