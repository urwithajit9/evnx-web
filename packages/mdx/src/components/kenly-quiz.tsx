'use client'

/**
 * KenlyQuiz — a Kenly quiz on an evnx page, with evnx as the host.
 *
 * Kenly (kenly.dev) runs the questions and scoring and issues the badge. evnx is
 * a *host*: after the result, Kenly shows evnx's own card ("Recommended by
 * evnx.dev") and the next badge, both set in the evnx workspace's Hosting page.
 * Badges earned here read "Kenly · taken on evnx.dev".
 *
 * ⚠️ Works only on evnx's allowed domains (evnx.dev, www.evnx.dev,
 * docs.evnx.dev, set on the Kenly product). Anywhere else — localhost, a
 * preview deploy — Kenly refuses the attempt and the widget shows a link to
 * the same quiz on kenly.dev instead.
 *
 * Usage in MDX:
 *   <KenlyQuiz quiz="kenly/env-and-secrets" />
 *   <KenlyQuiz quiz="kenly/evnx-cli" mode="modal" label="Take the evnx CLI quiz" />
 *
 * Usage on a page (corner card after `delay` seconds; closing it keeps it away
 * for 30 days, per visitor, in their browser):
 *   <KenlyQuiz quiz="kenly/env-and-secrets" mode="nudge" delay={5} teaser="How well do you know .env files?" />
 */
import Script from 'next/script'
import { useEffect, useState, createElement } from 'react'

const WIDGET_SRC = 'https://cdn.kenly.dev/widget.js'
const KENLY_WEB = 'https://kenly.dev'
/** The evnx workspace's address on Kenly. */
export const KENLY_HOST = 'evnx'
/**
 * evnx's rust orange (packages/tokens: --brand-500), so the quiz's buttons and
 * progress match evnx links instead of Kenly's purple. The widget takes one
 * 6-digit hex, so it follows the site theme here.
 */
const ACCENT = { light: '#B4461C', dark: '#E8652A' } as const
/** Space kept for an inline quiz until the widget draws it, so the page doesn't jump. */
const RESERVED_HEIGHT = 360

type Props = {
  /** `tenant/quiz`, e.g. `kenly/env-and-secrets`. */
  quiz: string
  /**
   * `inline` shows the quiz in the page; `modal` shows a button that opens it;
   * `nudge` shows a corner card after `delay` seconds that opens it.
   */
  mode?: string
  /** Button text for `mode="modal"`. */
  label?: string
  /** `mode="nudge"`: seconds before the card appears (default 5). */
  delay?: number
  /** `mode="nudge"`: the card's question. */
  teaser?: string
}

/** The site's theme class (next-themes sets `dark` or `light` on <html>). */
function useSiteTheme(): 'dark' | 'light' | 'auto' {
  const [theme, setTheme] = useState<'dark' | 'light' | 'auto'>('auto')
  useEffect(() => {
    const el = document.documentElement
    const read = () =>
      setTheme(el.classList.contains('dark') ? 'dark' : el.classList.contains('light') ? 'light' : 'auto')
    read()
    const mo = new MutationObserver(read)
    mo.observe(el, { attributes: true, attributeFilter: ['class'] })
    return () => mo.disconnect()
  }, [])
  return theme
}

export function KenlyQuiz({ quiz, mode, label, delay, teaser }: Props) {
  const theme = useSiteTheme()
  const resolvedMode = mode === 'modal' || mode === 'nudge' ? mode : 'inline'
  // Without JavaScript: the same quiz on kenly.dev, still hosted by evnx.
  const hosted = `${KENLY_WEB}/q/${quiz}?host=${KENLY_HOST}`

  const element = createElement('kenly-quiz', {
    quiz,
    host: KENLY_HOST,
    mode: resolvedMode,
    theme,
    accent: theme === 'dark' ? ACCENT.dark : ACCENT.light,
    ...(label ? { label } : {}),
    ...(delay !== undefined ? { delay: String(delay) } : {}),
    ...(teaser ? { teaser } : {}),
  })

  // The nudge is a fixed corner card: nothing in the page flow, no fallback link.
  if (resolvedMode === 'nudge')
    return (
      <>
        <Script src={WIDGET_SRC} strategy="lazyOnload" />
        {element}
      </>
    )

  return (
    <div className="not-prose my-8 kenly-quiz-slot">
      {/* Until the widget script defines <kenly-quiz>, keep its space so the page doesn't jump. */}
      <style>{`.kenly-quiz-slot kenly-quiz:not(:defined){display:block;min-height:${RESERVED_HEIGHT}px;border-radius:12px;background:rgb(127 127 127 / 0.06)}`}</style>
      <Script src={WIDGET_SRC} strategy="afterInteractive" />
      {/* createElement: a custom element needs no JSX type declarations this way. */}
      {element}
      <noscript>
        <a href={hosted} className="text-brand-300 underline">
          {label ?? 'Take the quiz on kenly.dev'}
        </a>
      </noscript>
    </div>
  )
}
