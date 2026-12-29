'use client'

import { useEffect, useRef, useState } from 'react'
import { SuggestionMenu } from '@/registry/ui/suggestion-menu'

const people = ['Amara Okafor', 'Diego Santos', 'Hana Suzuki', 'Omar Haddad']

/** The “@” before the cursor and what follows it, if there is one. */
function findMention(editor: HTMLElement) {
  const selection = document.getSelection()
  const node = selection?.focusNode
  if (!selection?.isCollapsed || !(node instanceof Text)) return
  if (!editor.contains(node)) return
  const before = node.data.slice(0, selection.focusOffset)
  const [, mention] = /(?:^|\s)(@[^@]*)$/.exec(before) ?? []
  if (!mention) return
  const range = document.createRange()
  range.setStart(node, before.length - mention.length)
  range.setEnd(node, before.length)
  return range
}

/** Puts a name in the place of the “@”, as one piece. */
function insertMention(range: Range, name: string) {
  const mention = document.createElement('span')
  mention.dataset.mention = ''
  mention.contentEditable = 'false'
  mention.textContent = name
  const space = document.createTextNode(' ')
  range.deleteContents()
  range.insertNode(space)
  range.insertNode(mention)
  document.getSelection()?.collapse(space, 1)
}

export default function CommentEditor() {
  const editorRef = useRef<HTMLDivElement>(null)
  const dismissed = useRef(false)
  const [menu] = useState(() => SuggestionMenu.createHandle<Range>())

  useEffect(() => {
    const editor = editorRef.current
    if (!editor) return
    // focus-start
    const detach = menu.attach(editor)
    const update = () => {
      const range = findMention(editor)
      if (!range) dismissed.current = false
      if (!range || dismissed.current) return menu.close()
      menu.update({
        query: range.toString().slice(1),
        anchor: () => range.getBoundingClientRect(),
        payload: range,
      })
    }
    // focus-end
    document.addEventListener('selectionchange', update)
    return () => {
      document.removeEventListener('selectionchange', update)
      detach()
    }
  }, [menu])

  return (
    <>
      {/* biome-ignore lint/a11y/useSemanticElements: a textarea can't hold a mention */}
      <div
        ref={editorRef}
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        tabIndex={0}
        aria-label="Comment"
        aria-multiline
        className="min-h-24 w-full max-w-md whitespace-pre-wrap rounded-md border p-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50 **:data-mention:rounded-sm **:data-mention:bg-accent **:data-mention:px-1 **:data-mention:font-medium"
        onKeyDown={(event) => {
          const used = menu.handleKeyDown(event)
          if (used && event.key === 'Escape') dismissed.current = true
        }}
      >
        This is ready for a review.{' '}
      </div>
      <SuggestionMenu.Root handle={menu} noResults="close">
        <SuggestionMenu.Portal>
          <SuggestionMenu.Positioner>
            <SuggestionMenu.Popup>
              <SuggestionMenu.Surface>
                <SuggestionMenu.List>
                  {people.map((name) => (
                    <SuggestionMenu.Item
                      key={name}
                      value={name}
                      onSelect={() => {
                        if (menu.payload) insertMention(menu.payload, name)
                      }}
                    >
                      {name}
                    </SuggestionMenu.Item>
                  ))}
                </SuggestionMenu.List>
              </SuggestionMenu.Surface>
            </SuggestionMenu.Popup>
          </SuggestionMenu.Positioner>
        </SuggestionMenu.Portal>
      </SuggestionMenu.Root>
    </>
  )
}
