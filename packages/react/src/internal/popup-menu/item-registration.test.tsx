import { act, fireEvent, render, screen } from '@testing-library/react'
import * as React from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Combobox } from '../../combobox/index.js'
import { DropdownMenu } from '../../dropdown-menu/index.js'
import { Select } from '../../select/index.js'
import { ListboxStore } from '../listbox/store/ListboxStore.js'

/**
 * A row registers with its surface's store from its effects, which run again
 * when what it registers changes. What it registers is the store's from then
 * on: its select action stays (`registerItemSelect` owns it). A value a row
 * infers from its text is the base code's, and `inference-differential.test.tsx`
 * holds it to the base code.
 */

const settle = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 30))
  })

afterEach(() => vi.restoreAllMocks())

/** The highlighted row's list, which hears the keys. */
const list = () =>
  document.querySelector<HTMLElement>('[role="listbox"], [role="menu"]') ??
  document.body

function Menu({ children }: { children: React.ReactNode }) {
  return (
    <DropdownMenu.Root defaultOpen>
      <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Positioner>
          <DropdownMenu.Popup>
            <DropdownMenu.Surface>
              <DropdownMenu.List data-testid="list">
                {children}
              </DropdownMenu.List>
            </DropdownMenu.Surface>
          </DropdownMenu.Popup>
        </DropdownMenu.Positioner>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}

interface Part {
  /** Renders the part's one row (`data-testid="row"`) with `keywords`. */
  render: (
    keywords: string[],
    selected: (value: unknown) => void,
  ) => React.ReactNode
  /** What selecting the row reports. */
  value: unknown
}

const PARTS: Record<string, Part> = {
  Item: {
    // The same `onSelect` in every render
    value: undefined,
    render: (keywords, selected) => (
      <Menu>
        <DropdownMenu.Item
          data-testid="row"
          value="row"
          keywords={keywords}
          closeOnClick={false}
          onSelect={selected as () => void}
        >
          Row
        </DropdownMenu.Item>
      </Menu>
    ),
  },
  CheckboxItem: {
    value: true,
    render: (keywords, selected) => (
      <Menu>
        <DropdownMenu.CheckboxItem
          data-testid="row"
          value="row"
          keywords={keywords}
          closeOnClick={false}
          onCheckedChange={selected}
        >
          Row
        </DropdownMenu.CheckboxItem>
      </Menu>
    ),
  },
  RadioItem: {
    value: 'y',
    render: (keywords, selected) => (
      <Menu>
        <DropdownMenu.RadioGroup defaultValue="x" onValueChange={selected}>
          <DropdownMenu.RadioItem
            data-testid="row"
            value="y"
            keywords={keywords}
            closeOnClick={false}
          >
            Row
          </DropdownMenu.RadioItem>
        </DropdownMenu.RadioGroup>
      </Menu>
    ),
  },
  LinkItem: {
    value: undefined,
    render: (keywords, selected) => (
      <Menu>
        <DropdownMenu.LinkItem
          data-testid="row"
          href="#row"
          value="row"
          keywords={keywords}
          closeOnClick={false}
          onSelect={selected as () => void}
        >
          Row
        </DropdownMenu.LinkItem>
      </Menu>
    ),
  },
  'Select.Item': {
    value: 'apple',
    render: (keywords, selected) => (
      <Select.Root defaultOpen onValueChange={selected}>
        <Select.Trigger>
          <Select.Value placeholder="Pick" />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup>
              <Select.Surface>
                <Select.List>
                  <Select.Item
                    data-testid="row"
                    value="apple"
                    keywords={keywords}
                  >
                    Apple
                  </Select.Item>
                </Select.List>
              </Select.Surface>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ),
  },
  'Combobox.Item': {
    value: 'apple',
    render: (keywords, selected) => (
      <Combobox.Root defaultOpen onValueChange={selected}>
        <Combobox.Input data-testid="input" />
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup>
              <Combobox.Surface>
                <Combobox.List>
                  <Combobox.Item
                    data-testid="row"
                    value="apple"
                    keywords={keywords}
                  >
                    Apple
                  </Combobox.Item>
                </Combobox.List>
              </Combobox.Surface>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
    ),
  },
}

describe('a row whose registration runs again keeps its select action', () => {
  for (const [name, part] of Object.entries(PARTS)) {
    for (const how of ['click', 'Enter'] as const) {
      it(`${name}: new keywords, then ${how === 'click' ? 'a click' : 'Enter'} selects it`, async () => {
        const selected = vi.fn()
        const { rerender } = render(part.render(['a'], selected))
        await settle()
        rerender(part.render(['b'], selected))
        await settle()
        const row = screen.getByTestId('row')
        if (how === 'click') {
          fireEvent.click(row)
        } else {
          act(() => fireEvent.pointerMove(row, { clientX: 5, clientY: 5 }))
          act(() => fireEvent.pointerMove(row, { clientX: 6, clientY: 6 }))
          await settle()
          expect(row).toHaveAttribute('data-highlighted')
          const target =
            name === 'Combobox.Item' ? screen.getByTestId('input') : list()
          fireEvent.keyDown(target, { key: 'Enter' })
        }
        await settle()
        expect(selected).toHaveBeenCalled()
        expect(selected.mock.calls[0]?.[0]).toBe(part.value)
      })
    }
  }
})

describe('an Item with the same `onSelect` keeps it through a registration that runs again', () => {
  const calls: string[] = []
  const save = () => calls.push('save')
  type Props = {
    disabled?: boolean
    shortcut?: string
    forceOrder?: number
  }
  function Rows(props: Props) {
    return (
      <Menu>
        <DropdownMenu.Item
          data-testid="save"
          closeOnClick={false}
          onSelect={save}
          {...props}
        >
          Save
        </DropdownMenu.Item>
        <DropdownMenu.Item closeOnClick={false}>Other</DropdownMenu.Item>
      </Menu>
    )
  }
  const CHANGES: Record<string, [Props, Props]> = {
    'disabled, then enabled': [{ disabled: true }, { disabled: false }],
    'a new shortcut': [{ shortcut: 'a' }, { shortcut: 'b' }],
    'a new forceOrder': [{ forceOrder: 1 }, { forceOrder: 2 }],
  }
  for (const [name, [before, after]] of Object.entries(CHANGES)) {
    it(`${name}: a click calls it`, async () => {
      calls.length = 0
      const { rerender } = render(<Rows {...before} />)
      await settle()
      rerender(<Rows {...after} />)
      await settle()
      fireEvent.click(screen.getByTestId('save'))
      await settle()
      expect(calls).toEqual(['save'])
    })
  }

  it('of two rows with one value, the one that registered its handler last keeps it as the other goes', async () => {
    calls.length = 0
    const later = () => calls.push('later')
    function Pair({ first }: { first: boolean }) {
      return (
        <Menu>
          {first && (
            <DropdownMenu.Item closeOnClick={false} onSelect={save}>
              Save
            </DropdownMenu.Item>
          )}
          <DropdownMenu.Item
            data-testid="later"
            closeOnClick={false}
            onSelect={later}
          >
            Save
          </DropdownMenu.Item>
        </Menu>
      )
    }
    const { rerender } = render(<Pair first />)
    await settle()
    rerender(<Pair first={false} />)
    await settle()
    fireEvent.click(screen.getByTestId('later'))
    await settle()
    expect(calls).toEqual(['later'])
  })
})

describe('rows with one value', () => {
  // Each row's ref, which orders the value's rows, stays its own through a
  // registration that runs again (its ref registers apart, keyed on its
  // value alone, as on the base code)
  let setKeyword: (keyword: string) => void = () => {}
  function FirstOfTwo({ value }: { value?: string }) {
    const [keyword, set] = React.useState('first')
    setKeyword = set
    return (
      <DropdownMenu.Item
        data-testid="first-of-two"
        value={value}
        keywords={[keyword]}
      >
        Open
      </DropdownMenu.Item>
    )
  }
  for (const value of [undefined, 'shared']) {
    it(`${value ? 'given as `value`' : 'inferred from their text'}: keep their keyboard order after the first one's keywords change`, async () => {
      render(
        <DropdownMenu.Root defaultOpen>
          <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Positioner>
              <DropdownMenu.Popup>
                <DropdownMenu.Surface>
                  <DropdownMenu.Input data-testid="input" />
                  <DropdownMenu.List>
                    <DropdownMenu.Item data-testid="head" value="head">
                      Head
                    </DropdownMenu.Item>
                    <FirstOfTwo value={value} />
                    <DropdownMenu.Item data-testid="middle" value="middle">
                      Middle
                    </DropdownMenu.Item>
                    <DropdownMenu.Item
                      data-testid="second-of-two"
                      value={value}
                    >
                      Open
                    </DropdownMenu.Item>
                  </DropdownMenu.List>
                </DropdownMenu.Surface>
              </DropdownMenu.Popup>
            </DropdownMenu.Positioner>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>,
      )
      await settle()
      expect(screen.getByTestId('head')).toHaveAttribute('data-highlighted')
      await act(async () => setKeyword('new-keyword'))
      await settle()
      fireEvent.keyDown(screen.getByTestId('input'), { key: 'ArrowDown' })
      await settle()
      const highlighted = [
        ...document.querySelectorAll('[data-highlighted]'),
      ].map((element) => element.getAttribute('data-testid'))
      expect(highlighted).toEqual(['middle'])
    })
  }
})

describe('a row leaving a closed list that stays mounted', () => {
  it('publishes the count and the edges at once', async () => {
    let setShown: (shown: boolean) => void = () => {}
    function Rows() {
      const [shown, set] = React.useState(true)
      setShown = set
      return (
        <>
          {shown && <DropdownMenu.Item value="one">One</DropdownMenu.Item>}
          <DropdownMenu.Item data-testid="two" value="two">
            Two
          </DropdownMenu.Item>
        </>
      )
    }
    render(
      <DropdownMenu.Root>
        <DropdownMenu.Trigger data-testid="trigger">Open</DropdownMenu.Trigger>
        <DropdownMenu.Portal keepMounted>
          <DropdownMenu.Positioner>
            <DropdownMenu.Popup>
              <DropdownMenu.Surface>
                <DropdownMenu.List>
                  {({ filteredCount }) => (
                    <>
                      <span data-testid="count">{filteredCount}</span>
                      <Rows />
                    </>
                  )}
                </DropdownMenu.List>
              </DropdownMenu.Surface>
            </DropdownMenu.Popup>
          </DropdownMenu.Positioner>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>,
    )
    await settle()
    expect(screen.getByTestId('trigger')).toHaveAttribute(
      'aria-expanded',
      'false',
    )
    expect(screen.getByTestId('count')).toHaveTextContent('2')
    await act(async () => setShown(false))
    await settle()
    expect(screen.getByTestId('count')).toHaveTextContent('1')
    expect(screen.getByTestId('two')).toHaveAttribute('data-first')
  })
})

describe('a row with a callback ref made in each render', () => {
  it('keeps its place: the commit that detaches and attaches it again registers nothing', async () => {
    function Rows({ n }: { n: number }) {
      return (
        <DropdownMenu.Root defaultOpen>
          <DropdownMenu.Trigger>Open {n}</DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Positioner>
              <DropdownMenu.Popup>
                <DropdownMenu.Surface>
                  <DropdownMenu.List>
                    {['One', 'Two', 'Three'].map((label) => (
                      <DropdownMenu.Item
                        key={label}
                        data-testid={label}
                        ref={(element) => {
                          void element
                        }}
                      >
                        {label}
                      </DropdownMenu.Item>
                    ))}
                  </DropdownMenu.List>
                </DropdownMenu.Surface>
              </DropdownMenu.Popup>
            </DropdownMenu.Positioner>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      )
    }
    const { rerender } = render(<Rows n={0} />)
    await settle()
    let rows = 0
    const registerRow = ListboxStore.prototype.registerRow
    vi.spyOn(ListboxStore.prototype, 'registerRow').mockImplementation(
      function (this: ListboxStore, ...args) {
        rows++
        return registerRow.apply(this, args)
      },
    )
    for (let n = 1; n <= 5; n++) {
      rerender(<Rows n={n} />)
      await settle()
    }
    expect(rows).toBe(0)
    expect(screen.getByTestId('One')).toHaveAttribute('data-first')
    expect(screen.getByTestId('Three')).toHaveAttribute('data-last')
  })
})

describe('a menu closing', () => {
  // Its rows render once more as it closes, and unmount: nothing registers
  // again on the way (`Combobox.Item` used to register its select action
  // again in every render)
  const ITEMS = Array.from({ length: 20 }, (_, i) => `item-${i}`)
  for (const name of ['Combobox', 'DropdownMenu'] as const) {
    it(`${name}: registers nothing as its rows go`, async () => {
      function Rows({ open }: { open: boolean }) {
        if (name === 'Combobox') {
          return (
            <Combobox.Root open={open} onOpenChange={() => {}}>
              <Combobox.Input />
              <Combobox.Portal>
                <Combobox.Positioner>
                  <Combobox.Popup>
                    <Combobox.Surface>
                      <Combobox.List>
                        {ITEMS.map((item) => (
                          <Combobox.Item key={item} value={item}>
                            {item}
                          </Combobox.Item>
                        ))}
                      </Combobox.List>
                    </Combobox.Surface>
                  </Combobox.Popup>
                </Combobox.Positioner>
              </Combobox.Portal>
            </Combobox.Root>
          )
        }
        return (
          <DropdownMenu.Root open={open} onOpenChange={() => {}}>
            <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Positioner>
                <DropdownMenu.Popup>
                  <DropdownMenu.Surface>
                    <DropdownMenu.List>
                      {ITEMS.map((item) => (
                        <DropdownMenu.Item key={item}>{item}</DropdownMenu.Item>
                      ))}
                    </DropdownMenu.List>
                  </DropdownMenu.Surface>
                </DropdownMenu.Popup>
              </DropdownMenu.Positioner>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
        )
      }
      const { rerender } = render(<Rows open />)
      await settle()
      const counts: Record<string, number> = {}
      for (const method of [
        'registerItem',
        'registerItemRef',
        'registerItemSelect',
        'registerRow',
      ] as const) {
        const original = ListboxStore.prototype[method] as (
          ...args: unknown[]
        ) => unknown
        vi.spyOn(ListboxStore.prototype, method).mockImplementation(function (
          this: ListboxStore,
          ...args: unknown[]
        ) {
          counts[method] = (counts[method] ?? 0) + 1
          return original.apply(this, args)
        } as never)
      }
      rerender(<Rows open={false} />)
      await settle()
      expect(document.querySelectorAll('[role="option"]')).toHaveLength(0)
      expect(counts).toEqual({})
    })
  }
})
