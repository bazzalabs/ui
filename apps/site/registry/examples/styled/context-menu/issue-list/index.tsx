'use client'

import * as React from 'react'
import { toast } from 'sonner'
import { ContextMenu } from '@/registry/ui/context-menu'
import { type Issue, issues } from './data'

export default function IssueList() {
  const [issue, setIssue] = React.useState<Issue>()

  return (
    <ContextMenu.Root>
      {/* focus-start */}
      <ContextMenu.Trigger className="w-full max-w-md divide-y rounded-md border">
        {issues.map((each) => (
          <button
            key={each.id}
            type="button"
            className="block w-full px-3 py-2.5 text-left text-sm"
            onClick={() => toast(`Opened “${each.title}”`)}
            onContextMenu={() => setIssue(each)}
            onTouchStart={() => setIssue(each)}
          >
            {each.title}
          </button>
        ))}
      </ContextMenu.Trigger>
      {/* focus-end */}
      <ContextMenu.Portal>
        <ContextMenu.Positioner>
          <ContextMenu.Popup>
            <ContextMenu.Surface>
              <ContextMenu.List>
                <ContextMenu.Item
                  onSelect={() => toast(`Duplicated “${issue?.title}”`)}
                >
                  Duplicate
                </ContextMenu.Item>
                <ContextMenu.Item
                  onSelect={() => toast(`Copied a link to “${issue?.title}”`)}
                >
                  Copy link
                </ContextMenu.Item>
                <ContextMenu.Item
                  onSelect={() => toast(`Archived “${issue?.title}”`)}
                >
                  Archive
                </ContextMenu.Item>
              </ContextMenu.List>
            </ContextMenu.Surface>
          </ContextMenu.Popup>
        </ContextMenu.Positioner>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  )
}
