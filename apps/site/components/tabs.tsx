'use client'

import { Tabs } from '@base-ui/react/tabs'
import type { ReactNode } from 'react'
import { remember, useRemembered } from './remembered'

interface CodeTabsProps {
  readonly defaultValue: string
  /** Every set of tabs with this id shows the same choice, and remembers it. */
  readonly groupId: string
  readonly children: ReactNode
}

/** One code block in several versions, as `remarkNpm` writes them: a command for each package manager. */
export function CodeTabs({ defaultValue, groupId, children }: CodeTabsProps) {
  const choice = useRemembered(groupId)
  return (
    <Tabs.Root
      className="code-tabs"
      value={choice ?? defaultValue}
      onValueChange={(tab: string) => remember(groupId, tab)}
    >
      {children}
    </Tabs.Root>
  )
}

export const CodeTabsList = ({ children }: { children: ReactNode }) => (
  <Tabs.List className="tabs">{children}</Tabs.List>
)

interface TabProps {
  readonly value: string
  readonly children: ReactNode
}

export const CodeTab = ({ value, children }: TabProps) => (
  <Tabs.Tab className="tab" value={value}>
    {children}
  </Tabs.Tab>
)

export const CodeTabPanel = ({ value, children }: TabProps) => (
  <Tabs.Panel value={value} tabIndex={-1}>
    {children}
  </Tabs.Panel>
)

interface File {
  readonly name: string
  readonly code: ReactNode
}

/** The files of a preview, one at a time. */
export const FileTabs = ({ files }: { files: readonly File[] }) => (
  <PanelTabs
    className="code-tabs"
    panels={files.map(({ name, code }) => ({ name, content: code }))}
  />
)

interface PanelTabsProps {
  readonly className?: string
  readonly panels: readonly {
    readonly name: string
    readonly content: ReactNode
  }[]
}

/** A row of names, and what belongs to the one that's picked. */
export const PanelTabs = ({
  className = 'page-tabs',
  panels,
}: PanelTabsProps) => (
  <Tabs.Root className={className} defaultValue={panels[0]?.name}>
    <CodeTabsList>
      {panels.map(({ name }) => (
        <CodeTab key={name} value={name}>
          {name}
        </CodeTab>
      ))}
    </CodeTabsList>
    {panels.map(({ name, content }) => (
      <CodeTabPanel key={name} value={name}>
        {content}
      </CodeTabPanel>
    ))}
  </Tabs.Root>
)
