import { asMarkdown } from 'fumadocs-core/server'
import { Children, isValidElement, type ReactNode } from 'react'
import { PanelTabs } from './tabs'

interface TabProps {
  /** Its label, which the page's markdown has above its text. */
  readonly name: string
  readonly children: ReactNode
}

/** One version of what `<Tabs>` shows. On the page `Tabs` lays it out; this is its markdown. */
export function Tab({ name, children }: TabProps) {
  asMarkdown()
  return (
    <>
      <p>
        <strong>{name}</strong>
      </p>
      {children}
    </>
  )
}

/** Text and code that differ between two versions of a thing, one at a time. Markdown has them one after the other. */
export function Tabs({ children }: { children: ReactNode }) {
  if (asMarkdown()) return children
  return (
    <PanelTabs
      panels={Children.toArray(children)
        .filter((child) => isValidElement<TabProps>(child))
        .map(({ props: { name, children } }) => ({ name, content: children }))}
    />
  )
}
