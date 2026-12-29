'use client'

import { Dialog } from '@base-ui/react/dialog'
import type { TOCItemType } from 'fumadocs-core/toc'
import { useMemo, useRef, useState } from 'react'
import { Icon } from './icons'
import { Outline, useReading } from './outline'

/** Below this many headings, you see the whole page without a list of them. */
const FEWEST = 3

interface TocProps {
  readonly items: readonly TOCItemType[]
}

const Links = ({
  items,
  current,
  onClick,
}: TocProps & {
  current: string | undefined
  onClick?: (url: string) => void
}) => {
  return (
    <ul>
      {items.map(({ title, url, depth }) => (
        <li key={url} className="toc-item" data-depth={depth}>
          <a
            className="toc-link"
            href={url}
            aria-current={url === current ? 'location' : undefined}
            onClick={() => onClick?.(url)}
          >
            {title}
          </a>
        </li>
      ))}
    </ul>
  )
}

/** The page's sections, by their headings, beside a page that has the room. */
export function Toc({ items }: TocProps) {
  const urls = useMemo(() => items.map(({ url }) => url), [items])
  if (items.length < FEWEST) return null
  return (
    <Outline label="On this page" urls={urls}>
      {(current) => <Links items={items} current={current} />}
    </Outline>
  )
}

/**
 * The same in a bar above the page where there's no room beside it: the section
 * you're in, and all of them once you press it. Only a phone gets the bar, as
 * the sidebar has them too.
 */
export function OnThisPage({ items }: TocProps) {
  const urls = useMemo(() => items.map(({ url }) => url), [items])
  const current = items[useReading(urls)]
  const chosen = useRef<string>(undefined)
  const [isOpen, setOpen] = useState(false)
  if (items.length < FEWEST) return null
  return (
    <Dialog.Root
      open={isOpen}
      onOpenChange={(open) => {
        chosen.current = undefined
        setOpen(open)
      }}
    >
      <div className="here">
        <Dialog.Trigger className="here-button">
          <span className="here-label">On this page</span>
          <span className="here-now">{current?.title}</span>
          <Icon name="chevron" />
        </Dialog.Trigger>
      </div>
      <Dialog.Portal className="site">
        <Dialog.Backdrop className="sheet-backdrop" />
        <Dialog.Popup
          className="sheet here-sheet"
          // The keyboard goes on from the section you chose.
          finalFocus={() =>
            document.querySelector<HTMLElement>(`${chosen.current} a`) ?? true
          }
        >
          <div className="sheet-head">
            <Dialog.Title className="sheet-title">On this page</Dialog.Title>
            <Dialog.Close className="bar-button sheet-close">
              Close
            </Dialog.Close>
          </div>
          <Outline label="On this page" urls={urls}>
            {(current) => (
              <Links
                items={items}
                current={current}
                onClick={(url) => {
                  chosen.current = url
                  setOpen(false)
                }}
              />
            )}
          </Outline>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
