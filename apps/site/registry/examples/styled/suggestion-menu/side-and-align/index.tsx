'use client'

import type { SuggestionMenuTextTriggerMatch } from '@bazza-ui/react/suggestion-menu'
import { useState } from 'react'

import { SuggestionMenu } from '@/registry/ui/suggestion-menu'

const sides = ['top', 'bottom'] as const
const alignments = ['start', 'center', 'end'] as const

export default function CommentField() {
  const [menu] = useState(() =>
    SuggestionMenu.createHandle<SuggestionMenuTextTriggerMatch>(),
  )
  const field = SuggestionMenu.useTextTrigger(menu, {
    triggers: [{ char: '/' }],
  })
  const [side, setSide] = useState<(typeof sides)[number]>('bottom')
  const [align, setAlign] = useState<(typeof alignments)[number]>('start')

  /** Takes the “/” out, so people can type it again. */
  function clear() {
    const host = menu.host as HTMLTextAreaElement
    const match = menu.payload
    if (!match) return
    host.setSelectionRange(match.from, match.to)
    document.execCommand('delete')
  }

  return (
    <>
      <textarea
        ref={field}
        aria-label="Comment"
        placeholder="Type / to place the menu..."
        rows={4}
        className="w-full max-w-md resize-none rounded-md border bg-transparent p-3 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
      />
      <SuggestionMenu.Root handle={menu}>
        <SuggestionMenu.Portal>
          {/* focus-start */}
          <SuggestionMenu.Positioner side={side} align={align}>
            {/* focus-end */}
            <SuggestionMenu.Popup>
              <SuggestionMenu.Surface>
                <SuggestionMenu.List>
                  {sides.map((name) => (
                    <SuggestionMenu.Item
                      key={name}
                      value={`side ${name}`}
                      onSelect={() => {
                        setSide(name)
                        clear()
                      }}
                    >
                      side: {name}
                    </SuggestionMenu.Item>
                  ))}
                  <SuggestionMenu.Separator />
                  {alignments.map((name) => (
                    <SuggestionMenu.Item
                      key={name}
                      value={`align ${name}`}
                      closeOnClick={false}
                      onSelect={() => setAlign(name)}
                    >
                      align: {name}
                    </SuggestionMenu.Item>
                  ))}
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
