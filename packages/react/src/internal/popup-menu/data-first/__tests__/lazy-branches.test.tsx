import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { DropdownMenu } from '../../../../dropdown-menu/index.js'
import type { ItemDef, NodeDef, SubmenuRenderParams } from '../types.js'

/** An item def that counts reads of its `value` (resolution reads it). */
function countedItem(value: string) {
  const counter = { reads: 0 }
  const def = {
    kind: 'item',
    render: ({ props }) => (
      <DropdownMenu.Item {...props}>{value}</DropdownMenu.Item>
    ),
    get value() {
      counter.reads += 1
      return value
    },
  } as ItemDef
  return { def, counter }
}

function ListItems() {
  const { nodes, renderNode } = DropdownMenu.useDataList()
  return <>{nodes.map(renderNode)}</>
}

function Menu({ content }: { content: NodeDef[] }) {
  return (
    <DropdownMenu.Root defaultOpen>
      <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Positioner>
          <DropdownMenu.Popup>
            <DropdownMenu.Surface content={content}>
              <DropdownMenu.List>
                <ListItems />
              </DropdownMenu.List>
            </DropdownMenu.Surface>
          </DropdownMenu.Popup>
        </DropdownMenu.Positioner>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}

describe('lazy branches', () => {
  it("resolves a closed submenu's children only when its render reads `nodes`", () => {
    const { def: child, counter } = countedItem('Backlog')
    let params: SubmenuRenderParams | null = null
    const content: NodeDef[] = [
      {
        kind: 'submenu',
        id: 'status',
        value: 'Status',
        nodes: [child],
        render: (renderParams) => {
          params = renderParams
          return (
            <DropdownMenu.Submenu>
              <DropdownMenu.SubmenuTrigger {...renderParams.props}>
                Status
              </DropdownMenu.SubmenuTrigger>
            </DropdownMenu.Submenu>
          )
        },
      },
    ]

    render(<Menu content={content} />)
    expect(screen.getByText('Status')).toBeTruthy()
    const before = counter.reads
    const captured = params as unknown as SubmenuRenderParams

    const nodes = captured.nodes

    expect(counter.reads).toBeGreaterThan(before)
    expect(nodes.map((node) => node.def)).toEqual([child])
    expect(nodes[0]!.id).toBe('status/backlog')
    // Read once, `nodes` is a plain own property, and a spread keeps it.
    expect(Object.getOwnPropertyDescriptor(captured, 'nodes')).toMatchObject({
      value: nodes,
      enumerable: true,
    })
    expect({ ...captured }.nodes).toBe(nodes)
  })

  it('gives a spread of the render params their `nodes`', () => {
    let spreadNodes: unknown
    const child: ItemDef = {
      kind: 'item',
      value: 'Backlog',
      render: ({ props }) => (
        <DropdownMenu.Item {...props}>Backlog</DropdownMenu.Item>
      ),
    }
    const content: NodeDef[] = [
      {
        kind: 'submenu',
        id: 'status',
        value: 'Status',
        nodes: [child],
        render: (renderParams) => {
          spreadNodes = { ...renderParams }.nodes
          return (
            <DropdownMenu.Submenu>
              <DropdownMenu.SubmenuTrigger {...renderParams.props}>
                Status
              </DropdownMenu.SubmenuTrigger>
            </DropdownMenu.Submenu>
          )
        },
      },
    ]

    render(<Menu content={content} />)

    expect(Array.isArray(spreadNodes)).toBe(true)
    expect((spreadNodes as { def: NodeDef }[]).map((node) => node.def)).toEqual(
      [child],
    )
  })
})
