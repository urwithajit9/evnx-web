// ─── §2 · The road: every command, in four stages ────────────────────────────
//
// The overview scene of the graphics pack, set as HTML so every command name
// is real text that links to its guide. Captions were first written for evnx
// 0.12.0 (specs/evnx-web-visual-revamp/); the eight commands added since
// (set, get, remove, align, config, undo, history, platform) were placed on
// 2026-11-30, against evnx 0.16.0.
//
// ⚠️ "Every command" is checked, not promised: `scripts/check-road-commands.mjs`
// (CI, `pnpm check:road`) fails when a top-level command in
// `packages/docs-content/src/command-index.json` is not on the road. Only the
// utilities in that script's `LEFT_OUT` list (`commands`, `completions`,
// `update`) stay off on purpose. Every `guide` must be a top-level command
// with a guide page.
//
// ⓘ One pill per command. `cloud` was three pills (push, history, run) until
// 2026-11-30; they became one so the eight new stops cost no extra height.

import type { CommandPill, SectionHeading, SpotId } from "../types";

export interface RoadStage {
  n: number;
  name: string;
  subtitle: string;
  spot: SpotId;
  commands: (CommandPill & { line: string })[];
}

export const road: SectionHeading & { stages: RoadStage[]; banner: string } = {
  eyebrow: "Every command, in order",
  heading: "One road from laptop to live app",
  lede: "Four stages. Each command does one job, and each links to its guide.",

  stages: [
    {
      n: 1,
      name: "Set up",
      subtitle: "Start the project with the right settings",
      spot: "settings",
      commands: [
        { label: "evnx init", guide: "init", line: "Start a project safely" },
        { label: "evnx add", guide: "add", line: "Add settings for a service" },
        { label: "evnx set", guide: "set", line: "Change one setting in place" },
        { label: "evnx get", guide: "get", line: "Read one value, no sourcing" },
        { label: "evnx rename", guide: "rename", line: "Rename a setting, keep its value" },
        { label: "evnx remove", guide: "remove", line: "Drop a setting everywhere" },
        { label: "evnx spec", guide: "spec", line: "Write down the rules" },
        { label: "evnx template", guide: "template", line: "Fill config files" },
        { label: "evnx config", guide: "config", line: "See evnx's own settings" },
      ],
    },
    {
      n: 2,
      name: "Check",
      subtitle: "Catch mistakes and leaks before they ship",
      spot: "guard",
      commands: [
        { label: "evnx validate", guide: "validate", line: "Catch fake or weak passwords" },
        { label: "evnx scan", guide: "scan", line: "Stop a leak before it is saved" },
        { label: "evnx diff", guide: "diff", line: "Spot what is missing" },
        { label: "evnx sync", guide: "sync", line: "Keep the template in step" },
        { label: "evnx align", guide: "align", line: "Match the template's order" },
        { label: "evnx doctor", guide: "doctor", line: "Health check for the project" },
        { label: "evnx parse", guide: "parse", line: "See what evnx reads" },
      ],
    },
    {
      n: 3,
      name: "Share and run",
      subtitle: "Work as a team, run without secret files",
      spot: "safe",
      commands: [
        { label: "evnx auth", guide: "auth", line: "Your account and two-step login" },
        { label: "evnx org", guide: "org", line: "Team seats and billing" },
        { label: "evnx vault", guide: "vault", line: "Share with the team, not the chat" },
        { label: "evnx cloud", guide: "cloud", line: "Push, pull and run, encrypted" },
        { label: "evnx run", guide: "run", line: "Run an app with its settings" },
        { label: "evnx platform", guide: "platform", line: "Compare and sync with Vercel" },
      ],
    },
    {
      n: 4,
      name: "Protect and move",
      subtitle: "Keep a safe copy, hand off to the cloud",
      spot: "backup",
      commands: [
        { label: "evnx backup", guide: "backup", line: "Make an encrypted backup" },
        { label: "evnx restore", guide: "restore", line: "Bring a backup back" },
        { label: "evnx history", guide: "history", line: "See what evnx changed, and when" },
        { label: "evnx undo", guide: "undo", line: "Put the last change back" },
        { label: "evnx convert", guide: "convert", line: "Send settings anywhere" },
        { label: "evnx migrate", guide: "migrate", line: "Move into a secret manager" },
      ],
    },
  ],

  banner: "evnx guards the developer side, from the first .env to the live app.",
};
