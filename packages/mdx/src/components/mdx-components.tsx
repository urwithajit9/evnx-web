/**
 * MDX Component Registry — SERVER COMPONENT
 * NO 'use client' — MDXRemote (next-mdx-remote/rsc) runs on the server.
 *
 * pre  → FencedCodeBlock (async, calls Shiki via lib/shiki.ts)
 * code → InlineCode      (simple span, only for `backtick` prose)
 */
import React from "react";
import type { MDXComponents } from "mdx/types";
import { FencedCodeBlock } from "./fenced-code-block";
import { Callout } from "./callout";
import { CodeTabs, Tab } from "./code-tabs";
import { TerminalOutput } from "./terminal-output";
import { DiffBlock } from "./diff-block";
import { Step } from "./step";
import { Prerequisites, Prerequisite } from "./prerequisites";
import { VersionBadge } from "./version-badge";
import { Difficulty } from "./difficulty";
import { CommandSignature } from "./command-signature";
import { OptionTable, Option } from "./option-table";
import { FileTree } from "./file-tree";
import { CommandRef } from "./command-ref";
import { ExternalBadge } from './external-badge'
import { KenlyQuiz } from './kenly-quiz'
// ── Inline code ───────────────────────────────────────────────────────────────
function InlineCode({ children }: { children?: React.ReactNode }) {
  return (
    <code className="font-mono text-sm px-1.5 py-0.5 bg-bg-surface border border-border-subtle rounded text-brand-300 break-words">
      {children}
    </code>
  );
}

// ── Prose ─────────────────────────────────────────────────────────────────────
// ⚠️ Headings MUST pass their props on. rehype-slug sets `id`, and a component
// that takes only `children` drops it: the docs' "On this page" then finds no
// heading, and every #anchor link stops scrolling (found 2026-11-20, every guide).
//
// rehype-autolink-headings wraps the text in an <a>. `[&>a]:` beats the shared
// link style (0,1,1 over 0,1,0), so a heading reads as a heading, not a link.
type HeadingProps = React.ComponentPropsWithoutRef<"h2">;
const HEADING_LINK = "[&>a]:text-inherit [&>a]:no-underline";

function H2({ children, ...props }: HeadingProps) {
  return (
    <h2
      {...props}
      className={`font-serif text-2xl font-bold mt-12 mb-4 text-text-primary scroll-mt-20 leading-snug ${HEADING_LINK}`}
    >
      {children}
    </h2>
  );
}
function H3({ children, ...props }: HeadingProps) {
  return (
    <h3
      {...props}
      className={`font-serif text-xl font-bold mt-8 mb-3 text-text-primary scroll-mt-20 ${HEADING_LINK}`}
    >
      {children}
    </h3>
  );
}
function H4({ children, ...props }: HeadingProps) {
  return (
    <h4
      {...props}
      className={`font-mono text-base font-semibold mt-6 mb-2 text-text-primary scroll-mt-20 ${HEADING_LINK}`}
    >
      {children}
    </h4>
  );
}
function P({ children }: { children?: React.ReactNode }) {
  return (
    <p className="text-text-secondary leading-relaxed mb-4">
      {children}
    </p>
  );
}
function UL({ children }: { children?: React.ReactNode }) {
  return <ul className="mb-4 ml-1 space-y-2">{children}</ul>;
}
function OL({ children }: { children?: React.ReactNode }) {
  return <ol className="mb-4 ml-4 list-decimal space-y-2 marker:text-brand-500">{children}</ol>;
}
// Single LI used for both UL and OL.
// UL gets the › bullet via the span; OL gets its number from list-decimal on OL.
// ⚠️ A number renders only on a `display: list-item` box, and this LI is flex —
// so an OL's own items switch back to list-item and hide the span. Both
// selectors are direct-child (`>`), not descendant (`_`): a UL nested inside an
// OL item must keep its › bullets.
function LI({ children }: { children?: React.ReactNode }) {
  return (
    <li className="text-text-secondary leading-relaxed flex gap-2 items-start [ol>&]:list-item">
      <span className="text-brand-500 flex-shrink-0 mt-[3px] select-none [ol>li>&]:hidden">
        ›
      </span>
      <span className="min-w-0">{children}</span>
    </li>
  );
}
function Blockquote({ children }: { children?: React.ReactNode }) {
  return (
    <blockquote className="border-l-2 border-brand-500 pl-5 my-6 text-text-secondary italic">
      {children}
    </blockquote>
  );
}
function HR() {
  return <hr className="border-border-subtle my-10" />;
}
// break-words: a bare URL as link text is one unbreakable word, and at 375 px
// it pushed the page sideways (use-cases-platform-secrets).
function A({ href, children }: { href?: string; children?: React.ReactNode }) {
  return (
    <a
      href={href}
      target={href?.startsWith("http") ? "_blank" : undefined}
      rel={href?.startsWith("http") ? "noopener noreferrer" : undefined}
      className="text-brand-400 hover:text-brand-300 underline underline-offset-2 transition-colors break-words"
    >
      {children}
    </a>
  );
}
function Strong({ children }: { children?: React.ReactNode }) {
  return (
    <strong className="font-semibold text-text-primary">{children}</strong>
  );
}
function Em({ children }: { children?: React.ReactNode }) {
  return <em className="italic text-text-muted">{children}</em>;
}

// ── Images ────────────────────────────────────────────────────────────────────
// IMPORTANT: Do NOT wrap in <figure> or any block element.
//
// MDX compiles  ![alt](src)  as  <p><img/></p>.
// A block wrapper (figure, div) inside <p> is invalid HTML → hydration error.
// Styling the <img> directly is safe — <p><img> is valid HTML.
//
// For a captioned figure, use the explicit <Figure> component in MDX:
//   <Figure src="/images/flow.png" alt="Flow diagram">
//     Figure 1: caption text here
//   </Figure>
// Bare markdown image: ![alt](src)
// MDX passes width/height attributes if specified in the alt text workaround,
// but the cleanest way to control size is to use <Figure size="sm"> instead.
// The default max-w-2xl keeps images readable without spanning the full column.
function Img({ src, alt }: { src?: string; alt?: string }) {
  return (
    <img
      src={src}
      alt={alt ?? ""}
      className="block w-full max-w-2xl mx-auto my-8 rounded-xl border border-border-muted shadow-sm"
      loading="lazy"
    />
  );
}

// ── Figure (explicit captioned image component) ───────────────────────────────
// Use this in MDX when you need an image + caption together.
//
//   <Figure src="/images/pydantic-flow.png" alt="Pydantic Validation Flow">
//     Figure 2: Pydantic intercepts loading to validate types and requirements.
//   </Figure>
//
// This is a named component (capital F), so MDX does NOT auto-wrap it in <p>.
// size controls max-width:
//   "sm"   → max-w-sm   (~384px)  — small diagrams, icons
//   "md"   → max-w-md   (~448px)  — medium screenshots
//   "lg"   → max-w-2xl  (~672px)  — default, most content images
//   "full" → max-w-full           — full prose column width
//
// Usage:
//   <Figure src="/images/flow.png" alt="Flow" size="sm">Caption</Figure>
//   <Figure src="/images/wide.png" alt="Wide" size="full" />
const FIGURE_SIZES: Record<string, string> = {
  sm:   "max-w-sm",
  md:   "max-w-md",
  lg:   "max-w-2xl",
  full: "max-w-full",
};

function Figure({
  src,
  alt,
  size = "lg",
  children,
}: {
  src: string;
  alt?: string;
  size?: "sm" | "md" | "lg" | "full";
  children?: React.ReactNode;
}) {
  const maxW = FIGURE_SIZES[size] ?? FIGURE_SIZES.lg;
  return (
    <figure className="my-8">
      <img
        src={src}
        alt={alt ?? ""}
        className={`block w-full ${maxW} mx-auto rounded-xl border border-border-muted shadow-sm`}
        loading="lazy"
      />
      {children && (
        <figcaption className={`text-center text-sm text-text-muted italic mt-3 ${maxW} mx-auto`}>
          {children}
        </figcaption>
      )}
    </figure>
  );
}

// ── Tables ────────────────────────────────────────────────────────────────────
function Table({ children }: { children?: React.ReactNode }) {
  return (
    <div tabIndex={0} role="group" aria-label="Table" className="my-6 overflow-x-auto rounded-xl border border-border-muted">
      <table className="w-full text-sm border-collapse">{children}</table>
    </div>
  );
}
function THead({ children }: { children?: React.ReactNode }) {
  return (
    <thead className="bg-bg-overlay border-b border-border-muted">
      {children}
    </thead>
  );
}
function TBody({ children }: { children?: React.ReactNode }) {
  return <tbody>{children}</tbody>;
}
function TR({ children }: { children?: React.ReactNode }) {
  return (
    <tr className="border-b border-border-subtle last:border-0 hover:bg-bg-surface transition-colors">
      {children}
    </tr>
  );
}
function TH({ children }: { children?: React.ReactNode }) {
  return (
    <th className="text-left py-2.5 px-4 font-mono text-xs uppercase tracking-wider text-text-muted whitespace-nowrap">
      {children}
    </th>
  );
}
function TD({ children }: { children?: React.ReactNode }) {
  return (
    // Sans, not mono: cells hold sentences ("What it does"). Code inside a
    // cell is still mono through the inline `code` component. text-sm, because
    // Plex Sans at xs reads smaller than the Plex Mono xs it replaces.
    <td className="py-2.5 px-4 text-text-secondary text-sm align-top">
      {children}
    </td>
  );
}

// ── Export ────────────────────────────────────────────────────────────────────
export const mdxComponents: MDXComponents = {
  pre: FencedCodeBlock, // ← fenced ```blocks``` — async Shiki
  code: InlineCode,     // ← `inline` only

  h2: H2,
  h3: H3,
  h4: H4,
  p: P,
  ul: UL,
  ol: OL,
  li: LI,
  blockquote: Blockquote,
  hr: HR,
  a: A,
  strong: Strong,
  em: Em,
  img: Img,

  table: Table,
  thead: THead,
  tbody: TBody,
  tr: TR,
  th: TH,
  td: TD,

  // ── Custom MDX components (capital letter = not auto-wrapped in <p>) ───────
  Figure,
  Callout,
  CodeTabs,
  Tab,
  TerminalOutput,
  DiffBlock,
  Step,
  Prerequisites,
  Prerequisite,
  VersionBadge,
  Difficulty,
  CommandSignature,
  OptionTable,
  Option,
  FileTree,
  KenlyQuiz,
  CommandRef,
  ExternalBadge
};