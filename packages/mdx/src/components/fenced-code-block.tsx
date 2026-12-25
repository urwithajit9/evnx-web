/**
 * FencedCodeBlock — async Server Component
 * No 'use client'
 *
 * Instead of rendering Shiki's full <pre><code>…</code></pre> output and
 * fighting its styles, we:
 *   1. Call Shiki to get the full HTML
 *   2. Extract ONLY the inner content of <code> (the token <span>s)
 *   3. Render our own <pre><code> with full style control
 *
 * This means there is exactly one box — ours. No double border possible.
 *
 * ```mermaid is the one exception: the same highlighted block is rendered,
 * then handed to <Mermaid>, which replaces it with the diagram in the browser.
 * The block stays what a reader without JavaScript — or with a diagram that
 * does not parse — sees.
 */
import React from 'react'
import { codeToHtml } from 'shiki'
import { LANG_LABELS, resolveGrammar } from '../lib/shiki'
import { CodeFrame } from './code-frame'
import { Mermaid } from './mermaid'

type Props = { children?: React.ReactNode }

export async function FencedCodeBlock({ children }: Props) {
  const codeEl = React.Children.only(children) as React.ReactElement<{
    className?: string
    children?: React.ReactNode
  }>

  const cls  = codeEl?.props?.className ?? ''
  const lang = cls.startsWith('language-') ? cls.slice('language-'.length) : ''

  if (!lang) {
    return (
      <pre tabIndex={0} className="my-6 rounded-xl bg-terminal-bg border border-border-muted p-5 overflow-x-auto font-mono text-sm text-terminal-text leading-relaxed">
        {children}
      </pre>
    )
  }

  const label   = LANG_LABELS[lang] ?? lang
  const rawCode = extractText(codeEl.props.children).replace(/\n$/, '')

  // ── Get token HTML from Shiki ─────────────────────────────────────────────
  let innerHtml: string

  try {
    const fullHtml = await codeToHtml(rawCode, {
      lang:  resolveGrammar(lang),
      // ⚠️ `github-dark-default`, not `github-dark`. The legacy theme's
      // comment colour #6A737D sits at 3.93:1 on our terminal background
      // where 4.5:1 is required — 18 failures on a single guide page, and
      // comments are the part of a code sample a reader most needs to read.
      // This is GitHub's current dark theme; worst token contrast 6.15:1.
      theme: 'github-dark-default',
    })

    // Shiki outputs:
    //   <pre class="shiki …" style="…" tabindex="0">
    //     <code><span class="line"><span style="color:#…">token</span>…</span></code>
    //   </pre>
    //
    // We extract ONLY what's between <code> and </code>.
    // The token spans carry all colour info as inline style="color:#…".
    const match = fullHtml.match(/<code[^>]*>([\s\S]*?)<\/code>/)
    innerHtml   = match?.[1] ?? escapeHtml(rawCode)
  } catch (err) {
    // ⚠️ This component had its OWN hardcoded SUPPORTED_LANGS — a third copy
    // of the same list, carrying the same ```env bug, and the only one that
    // actually rendered MDX. Fixing `lib/shiki.ts` alone changed nothing.
    // Grammar resolution is now `resolveGrammar`, in one place.
    console.error(`[FencedCodeBlock] shiki failed lang="${lang}":`, err)
    innerHtml = escapeHtml(rawCode)
  }

  const block = (
    <CodeFrame label={label} copyText={rawCode} ariaLabel={`${label} code`} className="my-6">
      {/* Our <pre> — single box, full control, Shiki token spans inside */}
      <pre
        style={{
          margin:     0,
          padding:    '1.25rem',       // p-5
          background: 'transparent',
          // ⚠️ Shiki colours tokens only, and a ```text block has none: it
          // inherited the page's text colour, which in the light theme is
          // near-black on this near-black frame. Unreadable, on ~100 pages.
          color:      'var(--terminal-text)',
          border:     'none',
          borderRadius: 0,
          fontSize:   '0.875rem',      // text-sm
          lineHeight: '1.75',
          // The loaded font (next/font's --font-mono), not the family name:
          // naming it only works where the reader happens to have it installed.
          fontFamily: "var(--font-mono), 'IBM Plex Mono', Menlo, Consolas, monospace",
          tabSize:    2,
          overflowX:  'visible',       // parent div handles scroll
        }}
      >
        <code
          style={{ background: 'transparent', color: 'inherit', padding: 0 }}
          dangerouslySetInnerHTML={{ __html: innerHtml }}
        />
      </pre>
    </CodeFrame>
  )

  return lang === 'mermaid' ? <Mermaid code={rawCode}>{block}</Mermaid> : block
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function extractText(node: React.ReactNode): string {
  if (typeof node === 'string') return node
  if (typeof node === 'number') return String(node)
  if (Array.isArray(node))     return node.map(extractText).join('')
  if (React.isValidElement(node)) {
    const el = node as React.ReactElement<{ children?: React.ReactNode }>
    return extractText(el.props.children)
  }
  return ''
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}