'use client'

import { Dialog } from '@base-ui/react/dialog'
import { Input } from '@base-ui/react/input'
import { useEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Name } from './name'
import { Outline } from './outline'

/** A section of the page, and those of the parts that go inside it. */
export interface Place {
  readonly title: string
  readonly url: string
  readonly inside: readonly Place[]
}

const wordsIn = (query: string) =>
  query
    .toLowerCase()
    .split(/[\s.]+/)
    .filter(Boolean)

/** A selector for what has every word in its names. */
const matching = (words: readonly string[]) =>
  words.map((word) => `[data-find*=${JSON.stringify(word)}]`).join('')

/** Leaves the rows that match, under the name of their section and the line on what it does. */
const onlyMatching = (match: string) => `
  .rows > li:not(${match}),
  .reference-list:not(:has(> .rows > ${match})),
  .reference-section:not(${match}, :has(.rows > ${match})),
  .reference-section > :is(.reference-more, .see-also),
  .reference-intro { display: none }`

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || target.matches('input, textarea, select'))

/** Opens the row the address names, and shows it when the search has hidden it. */
function show(id: string, clear: () => void) {
  const place = document.getElementById(id)
  if (!place) return
  if (!place.checkVisibility()) {
    flushSync(clear)
    place.scrollIntoView()
  }
  place
    .querySelector<HTMLElement>(
      ':scope > * > .row-summary[aria-expanded="false"]',
    )
    ?.click()
}

const Tree = ({
  places,
  current,
  onClick,
}: {
  places: readonly Place[]
  current: string | undefined
  onClick: (url: string) => void
}) => (
  <ul className="tree">
    {places.map(({ title, url, inside }) => (
      <li key={url}>
        <a
          className="toc-link"
          href={url}
          aria-current={url === current ? 'location' : undefined}
          onClick={() => onClick(url)}
        >
          <Name>{title}</Name>
        </a>
        {inside.length > 0 && (
          <Tree places={inside} current={current} onClick={onClick} />
        )}
      </li>
    ))}
  </ul>
)

const urlsOf = (places: readonly Place[]): string[] =>
  places.flatMap(({ url, inside }) => [url, ...urlsOf(inside)])

/** The search over the names on the page, and on a phone its parts as they go inside each other. The sidebar lists them too. */
export function Finder({
  places,
  namespace,
}: {
  places: readonly Place[]
  /** What code writes before a part's name. Searching for `DropdownMenu.Item` works too. */
  namespace?: string
}) {
  const field = useRef<HTMLInputElement>(null)
  const chosen = useRef<string>(undefined)
  const [query, setQuery] = useState('')
  const [found, setFound] = useState(0)
  const [sheet, setSheet] = useState(false)
  const urls = useMemo(() => urlsOf(places), [places])
  const words = wordsIn(query).filter(
    (word) => word !== namespace?.toLowerCase(),
  )
  const match = matching(words)

  useEffect(() => {
    const onHash = () =>
      show(decodeURIComponent(location.hash.slice(1)), () => setQuery(''))
    // A link to where you are changes no address, and the search can have hidden it since.
    const onClick = ({ target }: MouseEvent) => {
      const link = target instanceof Element ? target.closest('a') : null
      if (link?.hash && link.href === location.href) onHash()
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey)
        return
      if (isTyping(event.target)) return
      event.preventDefault()
      field.current?.focus()
      field.current?.select()
    }
    onHash()
    addEventListener('hashchange', onHash)
    addEventListener('click', onClick)
    addEventListener('keydown', onKey)
    return () => {
      removeEventListener('hashchange', onHash)
      removeEventListener('click', onClick)
      removeEventListener('keydown', onKey)
    }
  }, [])

  useEffect(() => {
    if (match === '') return
    setFound(document.querySelectorAll(match).length)
    // The page just got shorter, so what's left is above where you were.
    document.querySelector('.reference-sections')?.scrollIntoView()
    // For the outline, also when that didn't move anything.
    dispatchEvent(new Event('scroll'))
  }, [match])

  /** Back to the whole page, at the row you opened. */
  const clear = () => {
    flushSync(() => setQuery(''))
    document
      .getElementById(decodeURIComponent(location.hash.slice(1)))
      ?.scrollIntoView()
  }

  const goToFirst = () => {
    const matches = [...document.querySelectorAll<HTMLElement>(match)]
    // Of `items` and `item`, the one you typed.
    const named = matches.find(({ dataset }) =>
      `${dataset.find} `.startsWith(`${words.join(' ')} `),
    )
    const first = named ?? matches[0]
    if (!first) return
    first.scrollIntoView({ block: 'nearest' })
    show(first.id, () => {})
    first.querySelector<HTMLElement>('button, a')?.focus()
  }

  const find = namespace ? 'Find a part or prop' : 'Find a function or type'
  const contents = namespace ? 'Parts' : 'Contents'
  return (
    <div className="finder">
      {match && <style>{onlyMatching(match)}</style>}
      <div className="finder-field">
        <Input
          ref={field}
          className="finder-input"
          type="search"
          aria-keyshortcuts="/"
          aria-label={find}
          placeholder={find}
          autoComplete="off"
          spellCheck={false}
          value={query}
          onValueChange={setQuery}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && match) {
              // Or the row, which has the focus by then, gets the key too and closes.
              event.preventDefault()
              goToFirst()
            }
            if (event.key === 'Escape') {
              event.preventDefault()
              if (query) clear()
              else field.current?.blur()
            }
          }}
        />
        <span className="finder-found" role="status">
          {match && (found === 0 ? 'Nothing' : `${found} found`)}
        </span>
        {!query && (
          <span className="finder-key" aria-hidden="true">
            /
          </span>
        )}
      </div>
      <Dialog.Root
        open={sheet}
        onOpenChange={(open) => {
          chosen.current = undefined
          setSheet(open)
        }}
      >
        <Dialog.Trigger className="bar-button finder-parts">
          {contents}
        </Dialog.Trigger>
        <Dialog.Portal className="site">
          <Dialog.Backdrop className="sheet-backdrop" />
          <Dialog.Popup
            className="sheet"
            // The keyboard goes on from the part you chose.
            finalFocus={() =>
              document.querySelector<HTMLElement>(`${chosen.current} a`) ?? true
            }
          >
            <div className="sheet-head">
              <Dialog.Title className="sheet-title">{contents}</Dialog.Title>
              <Dialog.Close className="bar-button sheet-close">
                Close
              </Dialog.Close>
            </div>
            <Outline label={contents} urls={urls}>
              {(current) => (
                <Tree
                  places={places}
                  current={current}
                  onClick={(url) => {
                    chosen.current = url
                    setQuery('')
                    setSheet(false)
                  }}
                />
              )}
            </Outline>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  )
}
