'use client'

import type { SuggestionMenuTextTriggerMatch } from '@bazza-ui/react/suggestion-menu'
import { useState } from 'react'

import { SuggestionMenu } from '@/registry/ui/suggestion-menu'

const people = [
  { name: 'Amara Okafor', role: 'Designs the app' },
  { name: 'Diego Santos', role: 'Builds the API' },
  { name: 'Hana Suzuki', role: 'Answers support' },
]

export default function CommentField() {
  const [menu] = useState(() =>
    SuggestionMenu.createHandle<SuggestionMenuTextTriggerMatch>(),
  )
  const field = SuggestionMenu.useTextTrigger(menu, {
    triggers: [{ char: '@', allowSpaces: true }],
  })

  /** Puts a text in the place of what people typed. */
  function insert(text: string) {
    const host = menu.host as HTMLTextAreaElement
    const match = menu.payload
    if (!match) return
    host.setSelectionRange(match.from, match.to)
    document.execCommand('insertText', false, text)
  }

  return (
    <>
      <textarea
        ref={field}
        aria-label="Comment"
        placeholder="Type @ to mention someone..."
        rows={4}
        className="w-full max-w-md resize-none rounded-md border bg-transparent p-3 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
      />
      <SuggestionMenu.Root handle={menu}>
        <SuggestionMenu.Portal>
          <SuggestionMenu.Positioner>
            <SuggestionMenu.Popup className="transition-[opacity,translate] data-starting-style:-translate-y-2 data-ending-style:-translate-y-2 motion-reduce:translate-none">
              <SuggestionMenu.Surface>
                <SuggestionMenu.List>
                  {/* focus-start */}

                  {people.map(({ name, role }) => (
                    <SuggestionMenu.Item
                      key={name}
                      value={name}
                      onSelect={() => insert(`@${name} `)}
                      className="h-auto py-2"
                    >
                      <span className="flex flex-col gap-0.5">
                        {name}
                        <small className="text-xs opacity-60">{role}</small>
                      </span>
                    </SuggestionMenu.Item>
                  ))}
                  {/* focus-end */}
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
