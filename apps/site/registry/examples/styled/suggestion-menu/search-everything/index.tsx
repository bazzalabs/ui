'use client'

import type {
  SuggestionMenuTextTriggerMatch,
  TreeItemDef,
} from '@bazza-ui/react/suggestion-menu'

import { LabelWithBreadcrumbs } from '@/registry/ui/menu-shared'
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
const team = (name: string, nodes: TreeItemDef[] = []): TreeItemDef => ({
  kind: 'tree-item',
  value: name,
  nodes,
  onSelect: () => insert(`@${name} `),
  render: ({ props, context: { tree, breadcrumbs, isDeepSearchResult } }) => (
    <SuggestionMenu.TreeItem {...props}>
      {tree && tree.depth > 0 && <SuggestionMenu.TreeConnector tree={tree} />}
      <LabelWithBreadcrumbs
        label={name}
        breadcrumbs={isDeepSearchResult ? breadcrumbs : []}
      />
    </SuggestionMenu.TreeItem>
  ),
})

const content = SuggestionMenu.defineNodes([
  team('Product', [team('Web', [team('Docs')]), team('Mobile')]),
  team('Support', [team('Help centre')]),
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
        placeholder="Type @do to find Docs..."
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
