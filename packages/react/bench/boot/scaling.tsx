/**
 * `deep-search-scaling`: one of `scaling-data.ts`'s trees as a data-first
 * menu, its branches nested submenus (DropdownMenu) or nested subpages
 * (CommandMenu), deep search on from the first letter at its root. No Ship
 * app logic: its node definitions are made once, before anything is timed.
 * Its lists are Ship's virtualized list, as the fixtures' are (`VirtualRows`,
 * `ship-menu.tsx`), whose own work on every search is timed apart as the
 * wrapper's (`app-time.ts`).
 */
import { CommandMenu } from '../../src/command-menu/index.js'
import {
  DropdownMenu,
  type NodeDef,
  type RowRenderContext,
} from '../../src/dropdown-menu/index.js'
import { VirtualRows } from '../fixtures/ship-menu.js'
import { type ScaleNode, type Shape, scalingTree } from './scaling-data.js'
import { defineTarget } from './target.js'

export type Nesting = 'submenus' | 'subpages'

const DEEP_SEARCH = { enabled: true, minLength: 1 } as const

/** A row's label, after the branches it's under when a deep search found it. */
function Label({
  context,
  children,
}: {
  readonly context: RowRenderContext
  readonly children: string
}) {
  return (
    <span className="label">
      {context.isDeepSearchResult
        ? context.breadcrumbs.map((crumb) => (
            <span key={crumb.id} className="crumb">
              {crumb.value}
            </span>
          ))
        : null}
      {children}
    </span>
  )
}

function toDefs(nodes: readonly ScaleNode[], nesting: Nesting): NodeDef[] {
  const row = nesting === 'subpages' ? 'row row-command' : 'row'
  return nodes.map((node): NodeDef => {
    if (node.nodes === undefined) {
      return {
        kind: 'item',
        id: node.id,
        value: node.label,
        render: ({ props, context }) => (
          <DropdownMenu.Item {...props} className={row}>
            <Label context={context}>{node.label}</Label>
          </DropdownMenu.Item>
        ),
      }
    }
    const nodes = toDefs(node.nodes, nesting)
    if (nesting === 'submenus') {
      return {
        kind: 'submenu',
        id: node.id,
        value: node.label,
        deepSearch: true,
        nodes,
        render: ({ props, context }) => (
          <DropdownMenu.Submenu>
            <DropdownMenu.SubmenuTrigger {...props} className={row}>
              <Label context={context}>{node.label}</Label>
            </DropdownMenu.SubmenuTrigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Positioner side="right" align="list-start">
                <DropdownMenu.Popup className="popup">
                  <DropdownMenu.Surface content={nodes}>
                    <DropdownMenu.Input
                      className="input"
                      placeholder="Search…"
                    />
                    <DropdownMenu.List className="list">
                      <VirtualRows />
                    </DropdownMenu.List>
                  </DropdownMenu.Surface>
                </DropdownMenu.Popup>
              </DropdownMenu.Positioner>
            </DropdownMenu.Portal>
          </DropdownMenu.Submenu>
        ),
      }
    }
    return {
      kind: 'subpage',
      id: node.id,
      value: node.label,
      deepSearch: true,
      includeInDeepSearch: true,
      nodes,
      renderTrigger: ({ props, context }) => (
        <CommandMenu.SubpageTrigger {...props} className={row}>
          <Label context={context}>{node.label}</Label>
        </CommandMenu.SubpageTrigger>
      ),
      renderContent: ({ pageId }) => (
        <CommandMenu.Subpage pageId={pageId}>
          <CommandMenu.Surface content={nodes}>
            <CommandMenu.Input className="input" placeholder="Search…" />
            <CommandMenu.List className="list">
              <VirtualRows density="command" />
            </CommandMenu.List>
          </CommandMenu.Surface>
        </CommandMenu.Subpage>
      ),
    }
  })
}

function Menu({
  content,
  nesting,
}: {
  readonly content: NodeDef[]
  readonly nesting: Nesting
}) {
  if (nesting === 'subpages') {
    return (
      <CommandMenu.Root>
        <CommandMenu.Trigger>Open</CommandMenu.Trigger>
        <CommandMenu.Portal>
          <CommandMenu.Popup aria-label="Scaling" className="command-popup">
            <CommandMenu.Surface content={content} deepSearch={DEEP_SEARCH}>
              <CommandMenu.Input className="input" placeholder="Search…" />
              <CommandMenu.List className="list">
                <VirtualRows density="command" />
              </CommandMenu.List>
            </CommandMenu.Surface>
          </CommandMenu.Popup>
        </CommandMenu.Portal>
      </CommandMenu.Root>
    )
  }
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Positioner>
          <DropdownMenu.Popup className="popup">
            <DropdownMenu.Surface content={content} deepSearch={DEEP_SEARCH}>
              <DropdownMenu.Input className="input" placeholder="Search…" />
              <DropdownMenu.List className="list">
                <VirtualRows />
              </DropdownMenu.List>
            </DropdownMenu.Surface>
          </DropdownMenu.Popup>
        </DropdownMenu.Positioner>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}

export function defineScaling(shape: Shape, nesting: Nesting) {
  defineTarget({
    prepare: () => toDefs(scalingTree(shape), nesting),
    Closed: ({ data }) => <Menu content={data} nesting={nesting} />,
    Interactive: ({ data }) => <Menu content={data} nesting={nesting} />,
  })
}
