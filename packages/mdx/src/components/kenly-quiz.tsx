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
 */
import Script from 'next/script'
import { useEffect, useState, createElement } from 'react'

const WIDGET_SRC = 'https://cdn.kenly.dev/widget.js'
const KENLY_WEB = 'https://kenly.dev'
/** The evnx workspace's address on Kenly. */
export const KENLY_HOST = 'evnx'

type Props = {
  /** `tenant/quiz`, e.g. `kenly/env-and-secrets`. */
  quiz: string
  /** `inline` shows the quiz in the page; `modal` shows a button that opens it. */
  mode?: string
  /** Button text for `mode="modal"`. */
  label?: string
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

export function KenlyQuiz({ quiz, mode, label }: Props) {
  const theme = useSiteTheme()
  const resolvedMode = mode === 'modal' ? 'modal' : 'inline'
  // Without JavaScript: the same quiz on kenly.dev, still hosted by evnx.
  const hosted = `${KENLY_WEB}/q/${quiz}?host=${KENLY_HOST}`

  return (
    <div className="not-prose my-8">
      <Script src={WIDGET_SRC} strategy="afterInteractive" />
      {/* createElement: a custom element needs no JSX type declarations this way. */}
      {createElement('kenly-quiz', {
        quiz,
        host: KENLY_HOST,
        mode: resolvedMode,
        theme,
        ...(label ? { label } : {}),
      })}
      <noscript>
        <a href={hosted} className="text-brand-300 underline">
          {label ?? 'Take the quiz on kenly.dev'}
        </a>
      </noscript>
    </div>
  )
}
