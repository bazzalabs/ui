'use client'

import { Collapsible } from '@base-ui/react/collapsible'
import type { ReactNode } from 'react'
import { Icon } from './icons'

/**
 * A prop, function or type on one line, which opens to everything about it.
 * What's inside is always on the page, so the browser's own search finds it too.
 */
export const ReferenceRow = ({
  id,
  summary,
  children,
}: {
  id: string
  summary: ReactNode
  children: ReactNode
}) => (
  <Collapsible.Root
    onOpenChange={(open) => {
      // The address bar has the row you opened last, to send to someone.
      if (open) history.replaceState(null, '', `#${id}`)
    }}
  >
    <Collapsible.Trigger className="row-summary">
      <Icon name="chevron" />
      {summary}
    </Collapsible.Trigger>
    <Collapsible.Panel className="row-details" hiddenUntilFound>
      {children}
    </Collapsible.Panel>
  </Collapsible.Root>
)
