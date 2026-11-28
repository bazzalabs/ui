import { act, render, screen, waitFor } from '@testing-library/react'
import * as React from 'react'
import { describe, expect, it } from 'vitest'
import { Combobox } from '../../combobox/index.js'
import { CommandMenu } from '../../command-menu/index.js'
import { ContextMenu } from '../../context-menu/index.js'
import { DropdownMenu } from '../../dropdown-menu/index.js'
import { useSelectContext } from '../../select/contexts/select-context.js'
import { Select } from '../../select/index.js'
import { SuggestionMenu } from '../../suggestion-menu/index.js'
import type { ListboxStore } from '../listbox/index.js'
import { useMaybeMenuSurfaceTier } from './contexts/surface-tier-context.js'
import type { NodeDef } from './data-first/types.js'

/**
 * When a popup's close completes, every member (and every submenu) cleans
 * up in one order: the search (`clearSearchOnClose="after-exit"`), the
 * highlight, its Lists' row widths, its subpages, then the member's own
 * extra, then the consumer's `onOpenChangeComplete(false)`, once.
 */

let surfaceStore: ListboxStore | null = null
function StoreProbe() {
  surfaceStore = useMaybeMenuSurfaceTier()?.store ?? null
  return null
}

let setMenuOpen: (open: boolean) => void = () => {}

/** Records Select's own cleanup: it forgets its first item's text. */
let recordMember: ((log: string[]) => void) | null = null
function SelectProbe() {
  const { firstItemTextRef } = useSelectContext()
  recordMember = (log) => {
    let current = firstItemTextRef.current
    Object.defineProperty(firstItemTextRef, 'current', {
      configurable: true,
      get: () => current,
      set: (next) => {
        if (next === null) log.push('select')
        current = next
      },
    })
  }
  return null
}

/** Records each cleanup step the store takes, from now on. */
function record(store: ListboxStore, log: string[]) {
  const clearSearch = store.clearSearch.bind(store)
  store.clearSearch = () => {
    log.push('search')
    clearSearch()
  }
  const clearHighlight = store.clearHighlight.bind(store)
  store.clearHighlight = () => {
    log.push('highlight')
    clearHighlight()
  }
  const rows = store.context.onCloseComplete
  store.context.onCloseComplete = () => {
    log.push('rows')
    rows?.()
  }
  const subpages = store.context.onPopupCloseComplete
  store.context.onPopupCloseComplete = () => {
    log.push('subpages')
    subpages?.()
  }
}

function useControlled() {
  const [open, setOpen] = React.useState(true)
  setMenuOpen = setOpen
  return [open, setOpen] as const
}

const item = (value: string): NodeDef => ({
  kind: 'item',
  value,
  render: ({ props }) => (
    <SuggestionMenu.Item {...props}>{value}</SuggestionMenu.Item>
  ),
})

type Member = {
  name: string
  Menu: (props: { onComplete: (open: boolean) => void }) => React.ReactNode
  /** The steps it takes, in order, before the consumer's callback. */
  steps: string[]
}

const MEMBERS: Member[] = [
  {
    name: 'DropdownMenu',
    steps: ['search', 'highlight', 'rows', 'subpages'],
    Menu: ({ onComplete }) => {
      const [open, setOpen] = useControlled()
      return (
        <DropdownMenu.Root
          open={open}
          onOpenChange={setOpen}
          onOpenChangeComplete={onComplete}
        >
          <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Positioner>
              <DropdownMenu.Popup>
                <DropdownMenu.Surface>
                  <StoreProbe />
                  <DropdownMenu.List measureRowWidth>
                    <DropdownMenu.Item>Row</DropdownMenu.Item>
                  </DropdownMenu.List>
                </DropdownMenu.Surface>
              </DropdownMenu.Popup>
            </DropdownMenu.Positioner>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      )
    },
  },
  {
    name: 'ContextMenu',
    steps: ['search', 'highlight', 'rows', 'subpages'],
    Menu: ({ onComplete }) => {
      const [open, setOpen] = useControlled()
      return (
        <ContextMenu.Root
          open={open}
          onOpenChange={setOpen}
          onOpenChangeComplete={onComplete}
        >
          <ContextMenu.Trigger>Area</ContextMenu.Trigger>
          <ContextMenu.Portal>
            <ContextMenu.Positioner>
              <ContextMenu.Popup>
                <ContextMenu.Surface>
                  <StoreProbe />
                  <ContextMenu.List measureRowWidth>
                    <ContextMenu.Item>Row</ContextMenu.Item>
                  </ContextMenu.List>
                </ContextMenu.Surface>
              </ContextMenu.Popup>
            </ContextMenu.Positioner>
          </ContextMenu.Portal>
        </ContextMenu.Root>
      )
    },
  },
  {
    name: 'CommandMenu',
    steps: ['search', 'highlight', 'rows', 'subpages'],
    Menu: ({ onComplete }) => {
      const [open, setOpen] = useControlled()
      return (
        <CommandMenu.Root
          open={open}
          onOpenChange={setOpen}
          onOpenChangeComplete={onComplete}
        >
          <CommandMenu.Portal>
            <CommandMenu.Popup>
              <CommandMenu.Surface>
                <StoreProbe />
                <CommandMenu.List measureRowWidth>
                  <CommandMenu.Item>Row</CommandMenu.Item>
                </CommandMenu.List>
              </CommandMenu.Surface>
            </CommandMenu.Popup>
          </CommandMenu.Portal>
        </CommandMenu.Root>
      )
    },
  },
  {
    name: 'SuggestionMenu',
    steps: ['search', 'highlight', 'rows', 'subpages'],
    Menu: ({ onComplete }) => {
      const [open, setOpen] = useControlled()
      const [handle] = React.useState(() => SuggestionMenu.createHandle())
      return (
        <SuggestionMenu.Root
          handle={handle}
          open={open}
          query=""
          onOpenChange={setOpen}
          onOpenChangeComplete={onComplete}
        >
          <SuggestionMenu.Portal>
            <SuggestionMenu.Positioner>
              <SuggestionMenu.Popup>
                <SuggestionMenu.Surface content={[item('Row')]}>
                  <StoreProbe />
                  <SuggestionMenu.List measureRowWidth>
                    <SuggestionRows />
                  </SuggestionMenu.List>
                </SuggestionMenu.Surface>
              </SuggestionMenu.Popup>
            </SuggestionMenu.Positioner>
          </SuggestionMenu.Portal>
        </SuggestionMenu.Root>
      )
    },
  },
  {
    name: 'Select',
    // Then its own: the first item's text, set afresh on the next open.
    steps: ['search', 'highlight', 'rows', 'subpages', 'select'],
    Menu: ({ onComplete }) => {
      const [open, setOpen] = useControlled()
      return (
        <Select.Root
          open={open}
          onOpenChange={setOpen}
          onOpenChangeComplete={onComplete}
        >
          <SelectProbe />
          <Select.Trigger>Pick</Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Surface>
                  <StoreProbe />
                  <Select.List measureRowWidth>
                    <Select.Item value="row">Row</Select.Item>
                  </Select.List>
                </Select.Surface>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      )
    },
  },
  {
    name: 'Combobox',
    // Its Surface clears the search as it closes (`clearSearchOnClose`).
    steps: ['highlight', 'rows', 'subpages'],
    Menu: ({ onComplete }) => {
      const [open, setOpen] = useControlled()
      return (
        <Combobox.Root
          open={open}
          onOpenChange={setOpen}
          onOpenChangeComplete={onComplete}
        >
          <Combobox.Input />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.Surface>
                  <StoreProbe />
                  <Combobox.List measureRowWidth>
                    <Combobox.Item value="row">Row</Combobox.Item>
                  </Combobox.List>
                </Combobox.Surface>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      )
    },
  },
  {
    name: 'a submenu',
    steps: ['search', 'highlight', 'rows', 'subpages'],
    Menu: ({ onComplete }) => {
      const [open, setOpen] = useControlled()
      return (
        <DropdownMenu.Root defaultOpen>
          <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Positioner>
              <DropdownMenu.Popup>
                <DropdownMenu.Surface>
                  <DropdownMenu.List>
                    <DropdownMenu.Submenu
                      open={open}
                      onOpenChange={setOpen}
                      onOpenChangeComplete={onComplete}
                    >
                      <DropdownMenu.SubmenuTrigger>
                        More
                      </DropdownMenu.SubmenuTrigger>
                      <DropdownMenu.Portal>
                        <DropdownMenu.Positioner>
                          <DropdownMenu.Popup>
                            <DropdownMenu.Surface>
                              <StoreProbe />
                              <DropdownMenu.List measureRowWidth>
                                <DropdownMenu.Item>Row</DropdownMenu.Item>
                              </DropdownMenu.List>
                            </DropdownMenu.Surface>
                          </DropdownMenu.Popup>
                        </DropdownMenu.Positioner>
                      </DropdownMenu.Portal>
                    </DropdownMenu.Submenu>
                  </DropdownMenu.List>
                </DropdownMenu.Surface>
              </DropdownMenu.Popup>
            </DropdownMenu.Positioner>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      )
    },
  },
]

function SuggestionRows() {
  const { nodes, renderNode } = SuggestionMenu.useDataList()
  return <>{nodes.map(renderNode)}</>
}

describe('a popup’s close completing', () => {
  for (const { name, Menu, steps } of MEMBERS) {
    it(`${name}: cleans up in order, then tells the consumer once; tells it once it opens`, async () => {
      const log: string[] = []
      const onComplete = (open: boolean) => log.push(`consumer:${open}`)
      recordMember = null
      render(<Menu onComplete={onComplete} />)
      await screen.findByText('Row')
      await act(async () => {})
      const store = surfaceStore as ListboxStore | null
      if (!store) throw new Error('no store')
      log.length = 0
      record(store, log)
      recordMember?.(log)
      act(() => setMenuOpen(false))
      await waitFor(() => expect(log).toContain('consumer:false'))
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 50))
      })
      const completion = log.slice(log.lastIndexOf(steps[0] as string))
      expect(completion).toEqual([...steps, 'consumer:false'])
      // Its last step runs only as the close completes, and only once.
      expect(log.filter((entry) => entry === steps.at(-1))).toHaveLength(1)
      expect(log.filter((entry) => entry === 'consumer:false')).toHaveLength(1)

      log.length = 0
      act(() => setMenuOpen(true))
      await waitFor(() => expect(log).toContain('consumer:true'))
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 50))
      })
      expect(log.filter((entry) => entry.startsWith('consumer:'))).toEqual([
        'consumer:true',
      ])
    })
  }
})

const settle = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 50))
  })

describe('a kept-mounted popup’s close completing', () => {
  it('Select: goes back to its root surface', async () => {
    function Menu() {
      const [open, setOpen] = useControlled()
      return (
        <Select.Root open={open} onOpenChange={setOpen}>
          <Select.Trigger>Pick</Select.Trigger>
          <Select.Portal keepMounted>
            <Select.Positioner>
              <Select.Popup data-testid="popup">
                <Select.Surface>
                  <Select.List>
                    <DropdownMenu.SubpageTrigger targetPageId="more">
                      More
                    </DropdownMenu.SubpageTrigger>
                  </Select.List>
                </Select.Surface>
                <DropdownMenu.Subpage pageId="more">
                  <Select.Surface>
                    <Select.List>
                      <Select.Item value="deep">Deep</Select.Item>
                    </Select.List>
                  </Select.Surface>
                </DropdownMenu.Subpage>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      )
    }
    render(<Menu />)
    act(() => screen.getByText('More').click())
    await screen.findByText('Deep')
    act(() => setMenuOpen(false))
    await waitFor(() =>
      expect(screen.getByTestId('popup')).toHaveAttribute('data-closed'),
    )
    await settle()
    act(() => setMenuOpen(true))
    await screen.findByText('More')
    expect(screen.queryByText('Deep')).toBeNull()
  })
})
