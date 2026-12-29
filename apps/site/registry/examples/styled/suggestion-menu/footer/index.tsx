'use client'

import type { SuggestionMenuTextTriggerMatch } from '@bazza-ui/react/suggestion-menu'
import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { SuggestionMenu } from '@/registry/ui/suggestion-menu'

const people = ['Amara Okafor', 'Diego Santos', 'Hana Suzuki', 'Lena Fischer']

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
            <SuggestionMenu.Popup>
              {/* focus-start */}
              <SuggestionMenu.Surface>
                <SuggestionMenu.List>
                  {people.map((name) => (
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
                <SuggestionMenu.Footer>
                  <Button size="sm" onClick={() => toast('Invite sent')}>
                    Invite someone
                  </Button>
                </SuggestionMenu.Footer>
              </SuggestionMenu.Surface>
              {/* focus-end */}
            </SuggestionMenu.Popup>
          </SuggestionMenu.Positioner>
        </SuggestionMenu.Portal>
      </SuggestionMenu.Root>
    </>
  )
}
