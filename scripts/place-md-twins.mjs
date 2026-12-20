#!/usr/bin/env node
// Moves the Markdown twins next to the HTML pages they mirror (spec D3).
//
//   out/md/cli/getting-started/quick-start.md → out/cli/getting-started/quick-start.md
//   out/md/blog/some-post.md                  → out/blog/some-post.md
//
// Why a move: under `output: "export"` the twins are built by a route handler
// at `app/md/[...]/route.ts`, because a route cannot share a segment with the
// page it mirrors (`cli/[...slug]`, `blog/[slug]`) and `rewrites()` is ignored.
// The move is the static-export equivalent of that rewrite.
//
//   node scripts/place-md-twins.mjs <out-dir>
//
// Fails if a twin would overwrite a file, or if there is nothing to move: a
// build that produced no twins is a broken build, not an empty one.

import { existsSync, mkdirSync, readdirSync, renameSync, rmSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";

const out = process.argv[2];
if (!out || !existsSync(out)) {
  console.error(`place-md-twins: usage: node scripts/place-md-twins.mjs <out-dir> (got ${out ?? "nothing"})`);
  process.exit(2);
}
const src = join(out, "md");
if (!existsSync(src)) {
  console.error(`place-md-twins: ${src} does not exist. Did app/md/ build?`);
  process.exit(1);
}

function walk(dir) {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

const files = walk(src).filter((f) => f.endsWith(".md"));
if (!files.length) {
  console.error(`place-md-twins: no .md files under ${src}`);
  process.exit(1);
}

for (const file of files) {
  const dest = join(out, relative(src, file));
  if (existsSync(dest)) {
    console.error(`place-md-twins: refusing to overwrite ${dest}`);
    process.exit(1);
  }
  mkdirSync(dirname(dest), { recursive: true });
  renameSync(file, dest);
}
rmSync(src, { recursive: true, force: true });
console.log(`place-md-twins: ${files.length} Markdown twins placed in ${out}`);
