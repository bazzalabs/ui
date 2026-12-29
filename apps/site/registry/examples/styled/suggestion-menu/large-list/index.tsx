'use client'

import type { SuggestionMenuTextTriggerMatch } from '@bazza-ui/react/suggestion-menu'
import { useVirtualizer } from '@tanstack/react-virtual'
import { useState } from 'react'
import { SuggestionMenu } from '@/registry/ui/suggestion-menu'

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

const menu = SuggestionMenu.createHandle<SuggestionMenuTextTriggerMatch>()

/** Puts a text in the place of what people typed. */
function insert(text: string) {
  const host = menu.host as HTMLTextAreaElement
  const match = menu.payload
  if (!match) return
  host.setSelectionRange(match.from, match.to)
  document.execCommand('insertText', false, text)
}

// focus-start
export default function CommentField() {
  const field = SuggestionMenu.useTextTrigger(menu, {
    triggers: [{ char: '#', allowSpaces: true }],
  })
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
    <>
      <textarea
        ref={field}
        onInput={() => setSearch(menu.query)}
        aria-label="Comment"
        placeholder="Type # to link an issue..."
        rows={4}
        className="w-full max-w-md resize-none rounded-md border bg-transparent p-3 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
      />
      <SuggestionMenu.Root
        handle={menu}
        onOpenChange={() => setSearch(menu.query)}
        virtualized
        items={found}
        onHighlightChange={(_id, _node, index, { reason }) => {
          if (reason === 'keyboard') virtualizer.scrollToIndex(index)
        }}
      >
        <SuggestionMenu.Portal>
          <SuggestionMenu.Positioner>
            <SuggestionMenu.Popup>
              <SuggestionMenu.Surface filter={false}>
                <SuggestionMenu.List viewportRef={setList}>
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
                        <SuggestionMenu.Item
                          key={issue.value}
                          value={issue.value}
                          onSelect={() => insert(`#${issue.label} `)}
                          style={{
                            position: 'absolute',
                            top: start,
                            width: '100%',
                            height: 32,
                          }}
                        >
                          {issue.label}
                        </SuggestionMenu.Item>
                      )
                    })}
                  </div>
                  <SuggestionMenu.Empty />
                </SuggestionMenu.List>
              </SuggestionMenu.Surface>
            </SuggestionMenu.Popup>
          </SuggestionMenu.Positioner>
        </SuggestionMenu.Portal>
      </SuggestionMenu.Root>
    </>
  )
}
// focus-end
