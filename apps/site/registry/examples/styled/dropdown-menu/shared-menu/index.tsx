'use client'

import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { DropdownMenu } from '@/registry/ui/dropdown-menu'
import { type Issue, issues } from './data'

const issueMenu = DropdownMenu.createHandle<Issue>()

export default function IssueList() {
  return (
    <div className="flex flex-col gap-2">
      {/* focus-start */}
      {issues.map((issue) => (
        <div key={issue.id} className="flex items-center justify-between gap-6">
          <span className="text-sm">{issue.title}</span>
          <DropdownMenu.Trigger
            handle={issueMenu}
            payload={issue}
            render={<Button variant="outline" size="sm" />}
          >
            Actions
          </DropdownMenu.Trigger>
        </div>
      ))}
      <DropdownMenu.Root handle={issueMenu} modal={false}>
        {({ payload: issue }) => issue && <IssueMenu issue={issue} />}
      </DropdownMenu.Root>
      {/* focus-end */}
    </div>
  )
}

function IssueMenu({ issue }: { issue: Issue }) {
  return (
    <DropdownMenu.Portal>
      <DropdownMenu.Positioner side="left">
        <DropdownMenu.Popup>
          <DropdownMenu.Surface>
            <DropdownMenu.List>
              <DropdownMenu.Item
                onSelect={() => toast(`Duplicated “${issue.title}”`)}
              >
                Duplicate
              </DropdownMenu.Item>
              <DropdownMenu.Item
                onSelect={() => toast(`Copied a link to “${issue.title}”`)}
              >
                Copy link
              </DropdownMenu.Item>
              <DropdownMenu.Item
                onSelect={() => toast(`Archived “${issue.title}”`)}
              >
                Archive
              </DropdownMenu.Item>
            </DropdownMenu.List>
          </DropdownMenu.Surface>
        </DropdownMenu.Popup>
      </DropdownMenu.Positioner>
    </DropdownMenu.Portal>
  )
}
