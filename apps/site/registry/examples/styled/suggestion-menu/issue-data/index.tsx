'use client'

import type {
  GroupDef,
  ItemDef,
  SuggestionMenuTextTriggerMatch,
} from '@bazza-ui/react/suggestion-menu'

import { SuggestionMenu } from '@/registry/ui/suggestion-menu'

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
const person = (name: string): ItemDef => ({
  kind: 'item',
  value: name,
  onSelect: () => insert(`@${name} `),
  render: ({ props }) => (
    <SuggestionMenu.Item {...props}>{name}</SuggestionMenu.Item>
  ),
})

const group = (label: string, names: string[]): GroupDef => ({
  kind: 'group',
  id: label,
  label,
  nodes: names.map(person),
  renderLabel: ({ props }) => (
    <SuggestionMenu.GroupLabel {...props}>{label}</SuggestionMenu.GroupLabel>
  ),
})

const content = SuggestionMenu.defineNodes([
  group('You', ['Hana Suzuki']),
  group('Your team', ['Amara Okafor', 'Diego Santos', 'Lena Fischer']),
])

export default function CommentField() {
  const field = SuggestionMenu.useTextTrigger(menu, {
    triggers: [{ char: '@', allowSpaces: true }],
  })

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
              <SuggestionMenu.Surface content={content}>
                <SuggestionMenu.List>
                  <Items />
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

function Items() {
  const { nodes, renderNode } = SuggestionMenu.useDataList()
  return nodes.map(renderNode)
}
