'use client'

import type { TOCItemType } from 'fumadocs-core/toc'
import { useMemo } from 'react'
import { Outline } from './outline'

/** The page's sections, by their headings. */
export function Toc({ items }: { items: readonly TOCItemType[] }) {
  const urls = useMemo(() => items.map(({ url }) => url), [items])
  return (
    <Outline label="On this page" urls={urls}>
      {(current) => (
        <ul>
          {items.map(({ title, url, depth }) => (
            <li key={url} className="toc-item" data-depth={depth}>
              <a
                className="toc-link"
                href={url}
                aria-current={url === current ? 'location' : undefined}
              >
                {title}
              </a>
            </li>
          ))}
        </ul>
      )}
    </Outline>
  )
}
