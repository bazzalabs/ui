import { act, fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { DropdownMenu } from '../../../../dropdown-menu/index.js'
import type { ItemRenderParams, NodeDef } from '../types.js'

// What a row's render function and `useDataList()` hand consumer code is
// plain data: every field an own enumerable property, so a spread keeps it.

const seen: ItemRenderParams[] = []
const listed: unknown[] = []

const content: NodeDef[] = [
  {
    kind: 'submenu',
    value: 'Fruit',
    nodes: ['Apple', 'Apricot'].map((value) => ({
      kind: 'item',
      value,
      render: (params) => {
        seen.push(params)
        return <DropdownMenu.Item {...params.props}>{value}</DropdownMenu.Item>
      },
    })),
    render: ({ props }) => (
      <DropdownMenu.Submenu>
        <DropdownMenu.SubmenuTrigger {...props}>
          Fruit
        </DropdownMenu.SubmenuTrigger>
      </DropdownMenu.Submenu>
    ),
  },
]

function Rows() {
  const { nodes, renderNode } = DropdownMenu.useDataList()
  listed.push(...nodes)
  return <>{nodes.map(renderNode)}</>
}

/** Every own enumerable field of `value`, read through a spread. */
const spreadsWhole = (value: object) => {
  const copy = { ...value } as Record<string, unknown>
  for (const key of Reflect.ownKeys(value)) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key)!
    expect(descriptor.enumerable, String(key)).toBe(true)
    expect(copy[key as string], String(key)).toBe(
      (value as Record<string | symbol, unknown>)[key],
    )
  }
  expect(Object.getPrototypeOf(value)).toBe(Object.prototype)
}

describe('render params', () => {
  it('are own enumerable data a spread keeps, deep search results included', () => {
    render(
      <DropdownMenu.Root open>
        <DropdownMenu.Portal>
          <DropdownMenu.Positioner>
            <DropdownMenu.Popup>
              <DropdownMenu.Surface
                content={content}
                deepSearch={{ enabled: true, minLength: 1 }}
              >
                <DropdownMenu.Input data-testid="input" />
                <DropdownMenu.List>
                  <Rows />
                </DropdownMenu.List>
              </DropdownMenu.Surface>
            </DropdownMenu.Popup>
          </DropdownMenu.Positioner>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>,
    )
    seen.length = 0
    listed.length = 0
    act(() => {
      fireEvent.change(screen.getByTestId('input'), { target: { value: 'ap' } })
    })

    expect(seen.length).toBeGreaterThan(0)
    for (const params of seen) {
      spreadsWhole(params)
      spreadsWhole(params.context)
      expect(params.context.isDeepSearchResult).toBe(true)
      expect({ ...params.context }).toMatchObject({
        search: { query: 'ap', score: expect.any(Number) },
        breadcrumbs: [expect.objectContaining({ value: 'Fruit' })],
        disabled: false,
      })
    }
    expect(listed.length).toBeGreaterThan(0)
    for (const row of listed as Array<{ context: object }>) {
      spreadsWhole(row)
      spreadsWhole(row.context)
    }
  })
})
