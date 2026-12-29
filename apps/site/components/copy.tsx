'use client'

import { useEffect, useRef, useState } from 'react'
import { Icon } from './icons'

const said = { copied: 'Copied', failed: "Can't copy" }
type Outcome = keyof typeof said

/** Copies text, and says how it went for two seconds. */
function useCopy() {
  const [outcome, setOutcome] = useState<Outcome>()
  useEffect(() => {
    if (!outcome) return
    const timer = setTimeout(() => setOutcome(undefined), 2000)
    return () => clearTimeout(timer)
  }, [outcome])
  /** Safari allows a copy only if it starts in the click, so the text may still be on its way. */
  const copy = (text: Promise<string>) => {
    const blob = text.then((body) => new Blob([body], { type: 'text/plain' }))
    navigator.clipboard.write([new ClipboardItem({ 'text/plain': blob })]).then(
      () => setOutcome('copied'),
      () => setOutcome('failed'),
    )
  }
  return { outcome, copy }
}

/** Copies the page's markdown. */
export function CopyPage({ url }: { url: string }) {
  const { outcome, copy } = useCopy()
  const fetchPage = async () => {
    const response = await fetch(url)
    if (!response.ok) throw new Error(`${url} answered ${response.status}`)
    return response.text()
  }
  return (
    <button
      type="button"
      className="bar-button copy-page"
      onClick={() => copy(fetchPage())}
    >
      <Icon name={outcome === 'copied' ? 'check' : 'copy'} />
      <span className="copy-page-label" aria-live="polite">
        {(outcome && said[outcome]) ?? 'Copy page'}
      </span>
    </button>
  )
}

/** Copies the code block it's in. */
export function CopyCode() {
  const button = useRef<HTMLButtonElement>(null)
  const { outcome, copy } = useCopy()
  const code = () =>
    button.current?.closest('figure')?.querySelector('pre')?.textContent ?? ''
  return (
    <button
      type="button"
      className="copy-code"
      ref={button}
      onClick={() => copy(Promise.resolve(code()))}
    >
      <Icon name={outcome === 'copied' ? 'check' : 'copy'} />
      <span className="sr-only" aria-live="polite">
        {(outcome && said[outcome]) ?? 'Copy code'}
      </span>
    </button>
  )
}

/** A short piece of code that copies itself. */
export function CopySnippet({ code }: { code: string }) {
  const { outcome, copy } = useCopy()
  return (
    <button
      type="button"
      className="snippet"
      onClick={() => copy(Promise.resolve(code))}
    >
      <code className="md-code">{code}</code>
      <Icon name={outcome === 'copied' ? 'check' : 'copy'} />
      <span className="sr-only" aria-live="polite">
        {(outcome && said[outcome]) ?? 'Copy'}
      </span>
    </button>
  )
}
