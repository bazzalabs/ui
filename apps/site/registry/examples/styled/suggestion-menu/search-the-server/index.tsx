'use client'

import { createVanillaQueryLoader } from '@bazza-ui/react/loaders'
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
const issueLoader = createVanillaQueryLoader({
  fetcher: async (query, options) => {
    const titles = await searchIssues(query, options?.signal)
    return titles.map(
      (title): ItemDef => ({
        kind: 'item',
        value: title,
        onSelect: () => insert(`#${title} `),
        render: ({ props }) => (
          <SuggestionMenu.Item {...props}>{title}</SuggestionMenu.Item>
        ),
      }),
    )
  },
  debounce: 200,
})

export default function CommentField() {
  const field = SuggestionMenu.useTextTrigger(menu, {
    triggers: [{ char: '#', allowSpaces: true }],
  })

  return (
    <>
      <textarea
        ref={field}
        aria-label="Comment"
        placeholder="Type #login to link an issue..."
        rows={4}
        className="w-full max-w-md resize-none rounded-md border bg-transparent p-3 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
      />
      <SuggestionMenu.Root handle={menu}>
        <SuggestionMenu.Portal>
          <SuggestionMenu.Positioner>
            <SuggestionMenu.Popup>
              <SuggestionMenu.Surface asyncContent={issueLoader}>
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

const issues = [
  'Fix the login page',
  'Login fails with a passkey',
  'Search skips archived issues',
  'Speed up search',
  'Rewrite the intro',
]

/** Stands in for a search on your server. */
async function searchIssues(query: string, _signal?: AbortSignal) {
  await new Promise((resolve) => setTimeout(resolve, 800))
  return issues.filter((title) =>
    title.toLowerCase().includes(query.toLowerCase()),
  )
}
