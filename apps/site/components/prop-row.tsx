'use client'

import { Collapsible } from '@base-ui/react/collapsible'
import type { ReactNode } from 'react'
import { Icon } from './icons'

/** One prop's line in a reference table, which opens to everything about the prop. */
export const PropRow = ({
  summary,
  children,
}: {
  summary: ReactNode
  children: ReactNode
}) => (
  <Collapsible.Root className="prop">
    <Collapsible.Trigger className="prop-summary">
      <Icon name="chevron" />
      {summary}
    </Collapsible.Trigger>
    <Collapsible.Panel className="prop-details">{children}</Collapsible.Panel>
  </Collapsible.Root>
)
