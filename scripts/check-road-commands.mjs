#!/usr/bin/env node
// Fails when the landing road ("Every command, in order") misses a command.
//
// The road said "every command" while listing 19 of 27: it was written for
// evnx 0.12.0, and set, get, remove, align, config, undo, history and platform
// arrived after it (found 2026-11-30). Nothing compared it with the CLI.
//
// The source of truth is `packages/docs-content/src/command-index.json`, which
// `sync-command-index.mjs` generates from the binary and CI already checks
// with `--check`. This script needs no binary of its own.
//
// Three rules:
//   1. every top-level command in the index is on the road, unless LEFT_OUT
//      names it;
//   2. every pill names a real command (`evnx <command> [subcommand]`), and its
//      `guide` is that top-level command;
//   3. no command is on the road twice.
//
//   node scripts/check-road-commands.mjs

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const INDEX = join(ROOT, "packages", "docs-content", "src", "command-index.json");
const ROAD = join(ROOT, "packages", "content", "src", "en", "road.ts");

// Utilities about evnx itself, not steps on the road. Adding a name here is a
// decision: say why in the commit.
const LEFT_OUT = new Map([
  ["commands", "lists evnx's own commands"],
  ["completions", "shell set-up, not a step"],
  ["update", "updates evnx itself"],
]);

const index = JSON.parse(readFileSync(INDEX, "utf8"));
const known = new Map(index.commands.map((c) => [c.name, c]));

// road.ts is TypeScript; the pills are plain object literals, so read them
// with a pattern rather than adding a TS loader to CI. A pill written another
// way is caught by rule 1 (its command looks missing), not skipped silently.
const src = readFileSync(ROAD, "utf8");
const pills = [...src.matchAll(/label:\s*"([^"]+)",\s*guide:\s*"([^"]+)"/g)].map((m) => ({
  label: m[1],
  guide: m[2],
}));

const problems = [];
const onRoad = new Map();

for (const { label, guide } of pills) {
  const words = label.split(/\s+/);
  if (words[0] !== "evnx" || words.length < 2) {
    problems.push(`"${label}": a pill must read "evnx <command> [subcommand]"`);
    continue;
  }
  const [, top, sub] = words;
  const cmd = known.get(top);
  if (!cmd) {
    problems.push(`"${label}": evnx ${index.evnx_version} has no command "${top}"`);
    continue;
  }
  if (sub && !cmd.subcommands.some((s) => s.path === `${top} ${sub}`)) {
    problems.push(`"${label}": "${top}" has no subcommand "${sub}"`);
  }
  if (guide !== top) {
    problems.push(`"${label}": guide is "${guide}", expected "${top}"`);
  }
  if (!cmd.guide || cmd.guide_draft) {
    problems.push(`"${label}": "${top}" has no published guide to link to`);
  }
  if (LEFT_OUT.has(top)) {
    problems.push(`"${label}": "${top}" is in LEFT_OUT; remove it from one of the two`);
  }
  onRoad.set(top, (onRoad.get(top) ?? 0) + 1);
}

for (const [name, n] of onRoad) {
  if (n > 1) problems.push(`"${name}" is on the road ${n} times; one pill per command`);
}

const missing = [...known.keys()].filter((n) => !onRoad.has(n) && !LEFT_OUT.has(n));
for (const name of missing) {
  problems.push(
    `"${name}" (${known.get(name).about}) is not on the road. ` +
      `Add a pill to a stage in road.ts, or add it to LEFT_OUT here with a reason.`,
  );
}

for (const name of LEFT_OUT.keys()) {
  if (!known.has(name)) {
    problems.push(`LEFT_OUT names "${name}", which evnx ${index.evnx_version} does not have`);
  }
}

if (problems.length) {
  console.error(`✗ the landing road does not match evnx ${index.evnx_version}:`);
  for (const p of problems) console.error(`    ${p}`);
  process.exit(1);
}
console.log(
  `✓ the landing road lists all ${onRoad.size} commands of evnx ${index.evnx_version} ` +
    `(${LEFT_OUT.size} utilities left out on purpose)`,
);
