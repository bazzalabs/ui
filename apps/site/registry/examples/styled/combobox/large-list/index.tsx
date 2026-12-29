'use client'

import { useVirtualizer } from '@tanstack/react-virtual'
import { useState } from 'react'
import { Combobox } from '@/registry/ui/combobox'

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
export default function LinkIssueCombobox() {
  const [value, setValue] = useState<string | null>(null)
  const [text, setText] = useState('')

  // The field opens with the name of the value in it. That's not a search.
  const picked = issues.find((issue) => issue.value === value)
  const found = find(text === picked?.label ? '' : text)

  const [list, setList] = useState<HTMLElement | null>(null)
  const virtualizer = useVirtualizer({
    count: found.length,
    getScrollElement: () => list,
    estimateSize: () => 32,
    overscan: 5,
    useFlushSync: false,
  })

  return (
    <Combobox.Root
      items={issues}
      placeholder="Link an issue..."
      value={value}
      onValueChange={setValue}
      onInputValueChange={setText}
      virtualized
      virtualItems={found}
      onHighlightChange={(_value, index, { reason }) => {
        if (reason === 'keyboard') virtualizer.scrollToIndex(index)
      }}
    >
      <Combobox.InputWrapper className="max-w-64">
        <Combobox.Input aria-label="Issue" />
        <Combobox.Clear />
        <Combobox.Icon />
      </Combobox.InputWrapper>
      <Combobox.Portal>
        <Combobox.Positioner>
          <Combobox.Popup>
            <Combobox.Surface filter={false}>
              <Combobox.List viewportRef={setList}>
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
                      <Combobox.Item
                        key={issue.value}
                        value={issue.value}
                        style={{
                          position: 'absolute',
                          top: start,
                          width: '100%',
                          height: 32,
                        }}
                      >
                        <Combobox.ItemLabel />
                        <Combobox.ItemIndicator />
                      </Combobox.Item>
                    )
                  })}
                </div>
                <Combobox.Empty />
              </Combobox.List>
            </Combobox.Surface>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  )
}
// focus-end
