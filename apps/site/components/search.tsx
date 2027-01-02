'use client'

import { CommandMenu } from '@bazza-ui/react/command-menu'
import { Kbd } from '@bazza-ui/react/kbd'
import Link from 'next/link'
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  type Entry,
  excerpt,
  type Index,
  marked,
  prepare,
  search,
  wordsIn,
} from '@/lib/search'
import { Icon } from './icons'

/** Two names can be in one place, so an address isn't enough. */
const itemValue = ({ url, title }: Entry) => `${url} ${title}`

let loaded: Promise<Index> | undefined

/** Everything there is to find. The browser gets it once, and again after it couldn't. */
function load() {
  loaded ??= fetch('/search.json')
    .then((response) => {
      if (!response.ok) throw new Error(`The search has a ${response.status}`)
      return response.json() as Promise<Entry[]>
    })
    .then(prepare)
  loaded.catch(() => {
    loaded = undefined
  })
  return loaded
}

const Marked = ({ text, words }: { text: string; words: readonly string[] }) =>
  marked(text, words).map(({ text, isMatch }, at) =>
    isMatch ? (
      // biome-ignore lint/suspicious/noArrayIndexKey: the pieces of one text never move.
      <mark key={at} className="search-mark">
        {text}
      </mark>
    ) : (
      text
    ),
  )

function Found({
  entry,
  words = [],
  onPick,
}: {
  entry: Entry
  words?: readonly string[]
  onPick: (url: string) => void
}) {
  const { kind, title, url, in: above } = entry
  const text = excerpt(entry, words)
  return (
    <CommandMenu.LinkItem
      className="search-item"
      value={itemValue(entry)}
      closeOnClick
      onSelect={() => onPick(url)}
      render={<Link href={url} />}
    >
      <span className="search-title" data-kind={kind}>
        <Marked text={title} words={words} />
      </span>
      {words.length > 0 && above.length > 0 && (
        <span className="search-in">{above.join(' / ')}</span>
      )}
      {text && (
        <span className="search-text">
          <Marked text={text} words={words} />
        </span>
      )}
    </CommandMenu.LinkItem>
  )
}

/** The pages by what they're in, for who hasn't typed yet. */
function pagesIn(index: Index) {
  const groups = new Map<string, Entry[]>()
  for (const { entry } of index) {
    const [group = 'All docs'] = entry.in
    if (entry.kind !== 'page' || group === 'API reference') continue
    groups.set(group, [...(groups.get(group) ?? []), entry])
  }
  return [...groups]
}

/** The router stays where it is for the address you're at, so go there again. */
function goAgain(url: string) {
  if (location.pathname + location.hash !== url) return
  const heading = document.getElementById(location.hash.slice(1))
  if (heading) heading.scrollIntoView()
  else scrollTo({ top: 0 })
}

/** The search over all the docs: a button, and ⌘K on every page. */
export function Search({ onPick }: { onPick?: () => void }) {
  const [isOpen, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [index, setIndex] = useState<Index>()
  const [hasFailed, setFailed] = useState(false)
  const hasPicked = useRef(false)
  const words = useMemo(() => wordsIn(query), [query])
  const found = useMemo(
    () => (index ? search(index, query) : []),
    [index, query],
  )
  const groups = useMemo(() => (index ? pagesIn(index) : []), [index])
  const order = useMemo(
    () =>
      (words.length > 0 ? found : groups.flatMap(([, pages]) => pages)).map(
        itemValue,
      ),
    [words, found, groups],
  )
  const get = () => {
    if (index) return
    setFailed(false)
    load().then(setIndex, () => setFailed(true))
  }
  const list = useRef<HTMLDivElement>(null)
  // biome-ignore lint/correctness/useExhaustiveDependencies: each search starts at the top.
  useLayoutEffect(() => {
    if (list.current) list.current.scrollTop = 0
  }, [query])
  const pick = (url: string) => {
    hasPicked.current = true
    goAgain(url)
    onPick?.()
  }
  return (
    <CommandMenu.Root
      hotkey="mod+k"
      open={isOpen}
      onOpenChange={(open) => {
        setOpen(open)
        if (!open) return
        hasPicked.current = false
        setQuery('')
        get()
      }}
    >
      <CommandMenu.Trigger
        className="search-button"
        aria-label="Search the docs"
        onPointerEnter={get}
        onFocus={get}
      >
        <Icon name="search" />
        <span className="search-label">Search</span>
        <Kbd.Root keys="mod+k" className="search-keys" aria-hidden="true" />
      </CommandMenu.Trigger>
      <CommandMenu.Portal className="site">
        <CommandMenu.Backdrop className="search-backdrop" />
        <CommandMenu.Popup
          className="search"
          aria-label="Search the docs"
          finalFocus={() => {
            if (!hasPicked.current) return true
            // The keyboard goes on from the page you picked. Given `main`, the
            // menu would focus the first link in it, which goes with the old page.
            document.querySelector('main')?.focus({ preventScroll: true })
            return false
          }}
        >
          <CommandMenu.Surface
            filter={false}
            // Without this, it doesn't highlight the best one as you type.
            orderedItems={order}
            // It would scroll the page when the list is too short to scroll.
            resetScrollOnSearch={false}
            search={query}
            onSearchChange={setQuery}
          >
            <div className="search-field">
              <Icon name="search" />
              <CommandMenu.Input
                className="search-input"
                placeholder="Search the docs"
                aria-label="Search the docs"
                autoComplete="off"
                spellCheck={false}
              />
              {/* A phone has no Esc. */}
              <button
                type="button"
                className="bar-button search-close"
                onClick={() => setOpen(false)}
              >
                Close
              </button>
            </div>
            <CommandMenu.List ref={list} className="search-list" label="Pages">
              {words.length === 0 &&
                groups.map(([group, pages]) => (
                  <CommandMenu.Group key={group}>
                    <CommandMenu.GroupLabel className="search-group">
                      {group}
                    </CommandMenu.GroupLabel>
                    {pages.map((entry) => (
                      <Found
                        key={itemValue(entry)}
                        entry={entry}
                        onPick={pick}
                      />
                    ))}
                  </CommandMenu.Group>
                ))}
              {found.map((entry) => (
                <Found
                  key={itemValue(entry)}
                  entry={entry}
                  words={words}
                  onPick={pick}
                />
              ))}
            </CommandMenu.List>
            {(!index || (words.length > 0 && found.length === 0)) && (
              <p className="search-note" role="status">
                {index
                  ? `Nothing about “${query.trim()}”. Try another word for it.`
                  : hasFailed
                    ? 'The search didn’t load. Check your connection, then open it again.'
                    : 'Loading…'}
              </p>
            )}
          </CommandMenu.Surface>
        </CommandMenu.Popup>
      </CommandMenu.Portal>
    </CommandMenu.Root>
  )
}
