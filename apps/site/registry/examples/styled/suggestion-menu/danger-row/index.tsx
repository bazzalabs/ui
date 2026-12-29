'use client'

import type { SuggestionMenuTextTriggerMatch } from '@bazza-ui/react/suggestion-menu'
import { useState } from 'react'
import { toast } from 'sonner'
import { SuggestionMenu } from '@/registry/ui/suggestion-menu'

export default function CommentField() {
  const [menu] = useState(() =>
    SuggestionMenu.createHandle<SuggestionMenuTextTriggerMatch>(),
  )
  const field = SuggestionMenu.useTextTrigger(menu, {
    triggers: [{ char: '/', allowSpaces: true }],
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
        placeholder="Type / for a command..."
        rows={4}
        className="w-full max-w-md resize-none rounded-md border bg-transparent p-3 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
      />
      <SuggestionMenu.Root handle={menu}>
        <SuggestionMenu.Portal>
          <SuggestionMenu.Positioner>
            <SuggestionMenu.Popup>
              <SuggestionMenu.Surface>
                <SuggestionMenu.List>
                  <SuggestionMenu.Item
                    value="Archive"
                    onSelect={() => {
                      insert('')
                      toast('Archived')
                    }}
                  >
                    Archive
                  </SuggestionMenu.Item>
                  {/* focus-start */}

                  <SuggestionMenu.Item
                    value="Delete"
                    onSelect={() => {
                      insert('')
                      toast('Deleted')
                    }}
                    className="text-red-600 data-highlighted:text-white data-highlighted:before:bg-red-600"
                  >
                    Delete
                  </SuggestionMenu.Item>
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
