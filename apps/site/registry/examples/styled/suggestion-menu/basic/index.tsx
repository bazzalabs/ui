'use client'

import type { SuggestionMenuTextTriggerMatch } from '@bazza-ui/react/suggestion-menu'
import { useState } from 'react'
import { toast } from 'sonner'
import { SuggestionMenu } from '@/registry/ui/suggestion-menu'

const people = ['Amara Okafor', 'Diego Santos', 'Hana Suzuki', 'Omar Haddad']

const commands = [
  { name: 'Assign to me', done: 'Assigned to you' },
  { name: 'Mark as done', done: 'Marked as done' },
  { name: 'Copy link', done: 'Link copied' },
]

export default function CommentField() {
  const [menu] = useState(() =>
    SuggestionMenu.createHandle<SuggestionMenuTextTriggerMatch>(),
  )
  // focus-start
  const field = SuggestionMenu.useTextTrigger(menu, {
    triggers: [{ char: '@', allowSpaces: true }, { char: '/' }],
  })
  // focus-end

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
        placeholder="Write a comment..."
        rows={4}
        className="w-full max-w-md resize-none rounded-md border bg-transparent p-3 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
      />
      <SuggestionMenu.Root handle={menu}>
        {({ payload }) => (
          <SuggestionMenu.Portal>
            <SuggestionMenu.Positioner>
              <SuggestionMenu.Popup>
                <SuggestionMenu.Surface>
                  <SuggestionMenu.List>
                    {payload?.trigger.char === '/'
                      ? commands.map(({ name, done }) => (
                          <SuggestionMenu.Item
                            key={name}
                            value={name}
                            onSelect={() => {
                              insert('')
                              toast(done)
                            }}
                          >
                            {name}
                          </SuggestionMenu.Item>
                        ))
                      : people.map((name) => (
                          <SuggestionMenu.Item
                            key={name}
                            value={name}
                            onSelect={() => insert(`@${name} `)}
                          >
                            {name}
                          </SuggestionMenu.Item>
                        ))}
                    <SuggestionMenu.Empty />
                  </SuggestionMenu.List>
                </SuggestionMenu.Surface>
              </SuggestionMenu.Popup>
            </SuggestionMenu.Positioner>
          </SuggestionMenu.Portal>
        )}
      </SuggestionMenu.Root>
    </>
  )
}
