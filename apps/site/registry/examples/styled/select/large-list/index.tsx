'use client'

import { useVirtualizer } from '@tanstack/react-virtual'
import { ChevronDownIcon } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Select } from '@/registry/ui/select'

const titles = ['Fix the login page', 'Speed up search', 'Rewrite the intro']
const issues = Array.from({ length: 5000 }, (_, index) => ({
  value: `UI-${index + 1}`,
  label: `#${index + 1} ${titles[index % titles.length]}`,
}))

/** The issues that have a text in them. */
const find = (search: string) =>
  issues.filter(({ label }) =>
    label.toLowerCase().includes(search.toLowerCase()),
  )

// focus-start
export default function LinkIssueSelect() {
  const [search, setSearch] = useState('')
  const found = find(search)

  const [list, setList] = useState<HTMLElement | null>(null)
  const virtualizer = useVirtualizer({
    count: found.length,
    getScrollElement: () => list,
    estimateSize: () => 32,
    overscan: 5,
    useFlushSync: false,
  })

  return (
    <Select.Root
      items={issues}
      defaultValue="UI-1"
      virtualized
      virtualItems={found}
      onHighlightChange={(_value, index, { reason }) => {
        if (reason === 'keyboard') virtualizer.scrollToIndex(index)
      }}
    >
      <Select.Trigger aria-label="Issue" render={<Button variant="outline" />}>
        <Select.Value />
        <Select.Icon>
          <ChevronDownIcon />
        </Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Positioner alignItemWithTrigger={false}>
          <Select.Popup>
            <Select.Surface
              filter={false}
              search={search}
              onSearchChange={setSearch}
            >
              <Select.Input placeholder="Find an issue..." />
              <Select.List viewportRef={setList}>
                <div
                  style={{
                    position: 'relative',
                    height: virtualizer.getTotalSize(),
                  }}
                >
                  {virtualizer.getVirtualItems().map(({ index, start }) => {
                    const issue = found[index]
                    if (!issue) return null
                    return (
                      <Select.Item
                        key={issue.value}
                        value={issue.value}
                        style={{
                          position: 'absolute',
                          top: start,
                          width: '100%',
                          height: 32,
                        }}
                      >
                        <Select.ItemLabel />
                        <Select.ItemIndicator />
                      </Select.Item>
                    )
                  })}
                </div>
              </Select.List>
            </Select.Surface>
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  )
}
// focus-end
