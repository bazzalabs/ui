import { asMarkdown } from 'fumadocs-core/server'
import type { ReactNode } from 'react'
import type { Look } from '@/lib/menus'

const labels = { styled: 'Styled', unstyled: 'Unstyled' } satisfies Record<
  Look,
  string
>

interface OnlyProps {
  /** Set by `remarkLooks` when it's part of a sentence or a paragraph. */
  readonly inline?: boolean
  readonly children: ReactNode
}

/** Text for readers of one look. The page has both, and `site.css` hides one. */
const only = (look: Look) =>
  function Only({ inline, children }: OnlyProps) {
    if (asMarkdown())
      return inline ? (
        <>
          ({labels[look]}: {children})
        </>
      ) : (
        <>
          <p>
            <strong>{labels[look]}</strong>
          </p>
          {children}
        </>
      )
    const Tag = inline ? 'span' : 'div'
    return <Tag data-only={look}>{children}</Tag>
  }

export const Styled = only('styled')
export const Unstyled = only('unstyled')
