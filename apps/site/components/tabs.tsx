'use client'

import { Tabs } from '@base-ui/react/tabs'
import { type ReactNode, useSyncExternalStore } from 'react'

const changed = 'remembered-tab'

function subscribe(onChange: () => void) {
  addEventListener(changed, onChange)
  addEventListener('storage', onChange)
  return () => {
    removeEventListener(changed, onChange)
    removeEventListener('storage', onChange)
  }
}

/** Choices the browser wouldn't store, kept until the page is left. */
const unstored = new Map<string, string>()

/** The tab a reader last chose in this group. */
function readChoice(group: string) {
  const choice = unstored.get(group)
  if (choice) return choice
  try {
    return localStorage.getItem(group)
  } catch {
    return null
  }
}

function writeChoice(group: string, tab: string) {
  try {
    localStorage.setItem(group, tab)
    unstored.delete(group)
  } catch {
    unstored.set(group, tab)
  }
  dispatchEvent(new Event(changed))
}

interface CodeTabsProps {
  readonly defaultValue: string
  /** Every set of tabs with this id shows the same choice, and remembers it. */
  readonly groupId: string
  readonly children: ReactNode
}

/** One code block in several versions, as `remarkNpm` writes them: a command for each package manager. */
export function CodeTabs({ defaultValue, groupId, children }: CodeTabsProps) {
  const choice = useSyncExternalStore(
    subscribe,
    () => readChoice(groupId),
    () => null,
  )
  return (
    <Tabs.Root
      className="code-tabs"
      value={choice ?? defaultValue}
      onValueChange={(tab: string) => writeChoice(groupId, tab)}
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
  <Tabs.Root className="code-tabs" defaultValue={files[0]?.name}>
    <CodeTabsList>
      {files.map(({ name }) => (
        <CodeTab key={name} value={name}>
          {name}
        </CodeTab>
      ))}
    </CodeTabsList>
    {files.map(({ name, code }) => (
      <CodeTabPanel key={name} value={name}>
        {code}
      </CodeTabPanel>
    ))}
  </Tabs.Root>
)
