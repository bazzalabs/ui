'use client'

import type { SuggestionMenuTextTriggerMatch } from '@bazza-ui/react/suggestion-menu'
import { useState } from 'react'
import { toast } from 'sonner'
import { SuggestionMenu } from '@/registry/ui/suggestion-menu'

const emoji = [
  { name: 'bug', character: '🐛', keywords: ['issue'] },
  { name: 'eyes', character: '👀', keywords: ['looking'] },
  { name: 'party', character: '🎉', keywords: ['done', 'tada'] },
  { name: 'rocket', character: '🚀', keywords: ['ship', 'launch'] },
  { name: 'thumbs up', character: '👍', keywords: ['yes', '+1'] },
]

export default function ReplyField() {
  const [text, setText] = useState('')
  const [menu] = useState(() =>
    SuggestionMenu.createHandle<SuggestionMenuTextTriggerMatch>(),
  )
  // focus-start
  const field = SuggestionMenu.useTextTrigger(menu, {
    triggers: [{ char: ':', minLength: 1 }],
  })
  // focus-end

  function insert(character: string) {
    const host = menu.host as HTMLInputElement
    const match = menu.payload
    if (!match) return
    host.setSelectionRange(match.from, match.to)
    document.execCommand('insertText', false, character)
  }

  return (
    <form
      className="w-full max-w-md"
      onSubmit={(event) => {
        event.preventDefault()
        if (text) toast(`Sent “${text}”`)
        setText('')
      }}
    >
      <input
        ref={field}
        aria-label="Reply"
        placeholder="Reply..."
        autoComplete="off"
        value={text}
        onChange={(event) => setText(event.target.value)}
        className="h-9 w-full rounded-md border bg-transparent px-3 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
      />
      <SuggestionMenu.Root handle={menu} noResults="close">
        <SuggestionMenu.Portal>
          <SuggestionMenu.Positioner>
            <SuggestionMenu.Popup>
              <SuggestionMenu.Surface>
                <SuggestionMenu.List>
                  {emoji.map(({ name, character, keywords }) => (
                    <SuggestionMenu.Item
                      key={name}
                      value={name}
                      keywords={keywords}
                      onSelect={() => insert(character)}
                    >
                      <span aria-hidden>{character}</span>
                      {name}
                    </SuggestionMenu.Item>
                  ))}
                </SuggestionMenu.List>
              </SuggestionMenu.Surface>
            </SuggestionMenu.Popup>
          </SuggestionMenu.Positioner>
        </SuggestionMenu.Portal>
      </SuggestionMenu.Root>
    </form>
  )
}
