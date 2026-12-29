'use client'

import { createVanillaStaticLoader } from '@bazza-ui/react/loaders'
import type {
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
const peopleLoader = createVanillaStaticLoader({
  fetcher: async () => {
    const people = await fetchPeople()
    return people.map(
      (name): ItemDef => ({
        kind: 'item',
        value: name,
        onSelect: () => insert(`@${name} `),
        render: ({ props }) => (
          <SuggestionMenu.Item {...props}>{name}</SuggestionMenu.Item>
        ),
      }),
    )
  },
})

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
              <SuggestionMenu.Surface asyncContent={peopleLoader}>
                <SuggestionMenu.List>
                  <Items />
                  <SuggestionMenu.Empty />
                  <SuggestionMenu.Loading />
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

/** Stands in for a request to your server. */
async function fetchPeople() {
  await new Promise((resolve) => setTimeout(resolve, 1500))
  return ['Amara Okafor', 'Diego Santos', 'Hana Suzuki', 'Lena Fischer']
}
