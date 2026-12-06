import { hasSearchIndex } from '@bazza-ui/menu-core'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { DropdownMenu } from '../../../../dropdown-menu/index.js'
import { useMenuTree } from '../../contexts/menu-tree-context.js'
import type { NodeDef } from '../types.js'

const content: NodeDef[] = ['Apple', 'Apricot', 'Banana'].map((value) => ({
  kind: 'item',
  value,
  render: ({ props }) => (
    <DropdownMenu.Item {...props}>{value}</DropdownMenu.Item>
  ),
}))

let rootNodes: readonly object[] = []

function Rows() {
  rootNodes = useMenuTree().resolver.rootNodes
  const { nodes, renderNode } = DropdownMenu.useDataList()
  return <>{nodes.map(renderNode)}</>
}

function Menu({ open }: { open: boolean }) {
  return (
    <DropdownMenu.Root open={open}>
      <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Positioner>
          <DropdownMenu.Popup>
            <DropdownMenu.Surface content={content}>
              <DropdownMenu.Input data-testid="input" />
              <DropdownMenu.List>
                <Rows />
              </DropdownMenu.List>
            </DropdownMenu.Surface>
          </DropdownMenu.Popup>
        </DropdownMenu.Positioner>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}

const type = (value: string) =>
  act(() => {
    fireEvent.change(screen.getByTestId('input'), { target: { value } })
  })

describe('the search index', () => {
  it('lives while the list searches, and goes with the search or the list', () => {
    const view = render(<Menu open />)
    expect(hasSearchIndex(rootNodes)).toBe(false)

    type('ap')
    expect(hasSearchIndex(rootNodes)).toBe(true)
    type('')
    expect(hasSearchIndex(rootNodes)).toBe(false)

    // Closed with its search still typed: the list unmounts with its popup.
    type('ap')
    expect(hasSearchIndex(rootNodes)).toBe(true)
    view.rerender(<Menu open={false} />)
    expect(screen.queryByTestId('input')).toBeNull()
    expect(hasSearchIndex(rootNodes)).toBe(false)
    view.unmount()
  })
})
