import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { Combobox } from '../combobox/index.js'
import { Select, useSelectItemContext } from '../select/index.js'

// Picking the value that's already selected (single selection) reports
// nothing, for Select and Combobox alike (`useFieldSelection`, audit bug 5).

// The `{ value, label }` shape, which the rows serialize by its `value`
interface Fruit {
  value: string
  label: string
}

const byValue = (item: Fruit, value: Fruit) => item.value === value.value

interface FixtureProps<Value> {
  controlled: boolean
  initial: Value | null
  options: (Value | null)[]
  onValueChange: (value: Value) => void
  isItemEqualToValue?: (item: Value, value: Value) => boolean
}

const keyOf = (option: unknown) =>
  option === null
    ? 'none'
    : typeof option === 'object'
      ? ((option as Partial<Fruit>).value ?? 'unassigned')
      : String(option)
const labelOf = (option: unknown) =>
  option === null
    ? 'None'
    : typeof option === 'object'
      ? (option as Fruit).label
      : String(option)

function SelectFixture<Value>(props: FixtureProps<Value>) {
  const { controlled, initial, options, onValueChange, isItemEqualToValue } =
    props
  const [value, setValue] = React.useState(initial)
  return (
    <Select.Root<Value>
      {...(controlled
        ? { value: value as Value, defaultValue: undefined }
        : { defaultValue: initial as Value })}
      onValueChange={(next) => {
        onValueChange(next)
        setValue(next)
      }}
      isItemEqualToValue={isItemEqualToValue}
    >
      <Select.Trigger data-testid="trigger">
        <Select.Value />
      </Select.Trigger>
      <Select.Portal>
        <Select.Positioner>
          <Select.Popup data-testid="popup">
            <Select.Surface>
              <Select.List>
                {options.map((option) => (
                  <Select.Item
                    key={keyOf(option)}
                    value={option}
                    data-testid={`row-${keyOf(option)}`}
                  >
                    {labelOf(option)}
                  </Select.Item>
                ))}
              </Select.List>
            </Select.Surface>
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  )
}

function ComboboxFixture<Value>(props: FixtureProps<Value>) {
  const { controlled, initial, options, onValueChange, isItemEqualToValue } =
    props
  const [value, setValue] = React.useState(initial)
  return (
    <Combobox.Root<Value>
      {...(controlled
        ? { value: value as Value, defaultValue: undefined }
        : { defaultValue: initial as Value })}
      onValueChange={(next) => {
        onValueChange(next)
        setValue(next)
      }}
      isItemEqualToValue={isItemEqualToValue}
    >
      <Combobox.Input data-testid="trigger" />
      <Combobox.Portal>
        <Combobox.Positioner>
          <Combobox.Popup data-testid="popup">
            <Combobox.Surface>
              <Combobox.List>
                {options.map((option) => (
                  <Combobox.Item
                    key={keyOf(option)}
                    value={option}
                    data-testid={`row-${keyOf(option)}`}
                  >
                    {labelOf(option)}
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

async function open() {
  act(() => {
    fireEvent.click(screen.getByTestId('trigger'))
  })
  await screen.findByTestId('popup')
}

async function pick(key: string) {
  await open()
  act(() => {
    fireEvent.click(screen.getByTestId(`row-${key}`))
  })
  // The popup closes, as for any pick
  await waitFor(() => expect(screen.queryByTestId('popup')).toBeNull())
}

const families = [
  ['Select', SelectFixture],
  ['Combobox', ComboboxFixture],
] as const
const modes = [
  ['controlled', true],
  ['uncontrolled', false],
] as const

describe.each(families)('%s: picking the selected row', (_, Fixture) => {
  describe.each(modes)('%s', (__, controlled) => {
    it('closes the popup and reports nothing; another row reports once', async () => {
      const onValueChange = vi.fn()
      render(
        <Fixture
          controlled={controlled}
          initial="apple"
          options={['apple', 'banana']}
          onValueChange={onValueChange}
        />,
      )
      await pick('apple')
      expect(onValueChange).not.toHaveBeenCalled()
      await pick('banana')
      expect(onValueChange.mock.calls).toEqual([['banana']])
      await pick('banana')
      expect(onValueChange).toHaveBeenCalledOnce()
    })

    it('respects a custom isItemEqualToValue with object values', async () => {
      const onValueChange = vi.fn()
      const apple = { value: 'apple', label: 'Apple' }
      const banana = { value: 'banana', label: 'Banana' }
      render(
        <Fixture<Fruit>
          controlled={controlled}
          // An equal value, not the row's own object
          initial={{ value: 'apple', label: 'Apple' }}
          options={[apple, banana]}
          onValueChange={onValueChange}
          isItemEqualToValue={byValue}
        />,
      )
      await pick('apple')
      expect(onValueChange).not.toHaveBeenCalled()
      await pick('banana')
      expect(onValueChange.mock.calls).toEqual([[banana]])
    })

    it('treats a clearable null row as selected while nothing is', async () => {
      const onValueChange = vi.fn()
      render(
        <Fixture
          controlled={controlled}
          initial={null}
          options={[null, 'apple']}
          onValueChange={onValueChange}
        />,
      )
      await pick('none')
      expect(onValueChange).not.toHaveBeenCalled()
      await pick('apple')
      await pick('none')
      expect(onValueChange.mock.calls).toEqual([['apple'], [null]])
    })
  })
})

describe('an item’s side of the selection', () => {
  function Fruits({
    defaultValue,
    onValueChange,
    items,
    children,
  }: {
    defaultValue?: string
    onValueChange?: (value: string) => void
    items?: React.ComponentProps<typeof Select.Root>['items']
    children: React.ReactNode
  }) {
    return (
      <Select.Root
        defaultValue={defaultValue}
        onValueChange={onValueChange}
        items={items}
      >
        <Select.Trigger data-testid="trigger">
          <Select.Value data-testid="value" />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup data-testid="popup">
              <Select.Surface>
                <Select.List>{children}</Select.List>
              </Select.Surface>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    )
  }

  it('records its text, which the value shows after the popup closes', async () => {
    render(
      <Fruits>
        <Select.Item value="b" data-testid="row-b">
          Banana
        </Select.Item>
      </Fruits>,
    )
    await pick('b')
    expect(screen.getByTestId('value')).toHaveTextContent('Banana')
  })

  it('takes its text from the items prop', async () => {
    function Text() {
      return <span data-testid="text">{useSelectItemContext().textValue}</span>
    }
    render(
      <Fruits items={[{ value: 'us', label: 'United States' }]}>
        <Select.Item value="us" data-testid="row-us">
          <Text />
        </Select.Item>
      </Fruits>,
    )
    await open()
    expect(screen.getByTestId('text')).toHaveTextContent('United States')
  })

  it('never shows a row as selected for an empty-string value', async () => {
    render(
      <Fruits defaultValue="">
        <Select.Item value="" data-testid="row-empty">
          Empty
        </Select.Item>
      </Fruits>,
    )
    await open()
    expect(screen.getByTestId('row-empty')).not.toHaveAttribute('data-selected')
  })
})

describe('an empty side never reaches the consumer’s comparer', () => {
  interface Person {
    value?: string
    label: string
    profile?: { name: string }
  }
  const alice: Person = {
    value: 'alice',
    label: 'Alice',
    profile: { name: 'Alice' },
  }
  const bob: Person = { value: 'bob', label: 'Bob', profile: { name: 'Bob' } }
  // Reads a field only an item has: `''` would throw
  const byProfile = (item: Person, value: Person) =>
    item.profile!.name === value.profile!.name

  it('Combobox.Clear clears an object value, and a pick then reports', async () => {
    const onValueChange = vi.fn()
    render(
      <Combobox.Root<Person>
        defaultValue={alice}
        onValueChange={onValueChange}
        isItemEqualToValue={byProfile}
      >
        <Combobox.Input data-testid="trigger" />
        <Combobox.Clear data-testid="clear" />
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup data-testid="popup">
              <Combobox.Surface>
                <Combobox.List>
                  {[alice, bob].map((person) => (
                    <Combobox.Item
                      key={person.value}
                      value={person}
                      data-testid={`row-${person.value}`}
                    >
                      {person.label}
                    </Combobox.Item>
                  ))}
                </Combobox.List>
              </Combobox.Surface>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>,
    )
    expect(screen.getByTestId('trigger')).toHaveValue('Alice')
    act(() => {
      fireEvent.click(screen.getByTestId('clear'))
    })
    expect(onValueChange.mock.calls).toEqual([['']])
    expect(screen.getByTestId('trigger')).toHaveValue('')
    await pick('bob')
    expect(onValueChange.mock.calls).toEqual([[''], [bob]])
  })

  describe.each(families)('%s from defaultValue=""', (_, Fixture) => {
    it('reports picking an object row', async () => {
      const onValueChange = vi.fn()
      render(
        <Fixture<Person>
          controlled={false}
          initial={'' as unknown as Person}
          options={[alice, bob]}
          onValueChange={onValueChange}
          isItemEqualToValue={byProfile}
        />,
      )
      await pick('alice')
      expect(onValueChange.mock.calls).toEqual([[alice]])
    })

    it('reports picking a row whose compared key is missing', async () => {
      const onValueChange = vi.fn()
      const unassigned: Person = { label: 'Unassigned' }
      render(
        <Fixture<Person>
          controlled={false}
          initial={'' as unknown as Person}
          options={[unassigned, bob]}
          onValueChange={onValueChange}
          // `''.value` and `unassigned.value` are both undefined
          isItemEqualToValue={(item, value) => item.value === value.value}
        />,
      )
      await pick('unassigned')
      expect(onValueChange.mock.calls).toEqual([[unassigned]])
    })
  })
})

describe('one argument order for the comparer: (item value, selected value)', () => {
  interface Fruit2 {
    id: string
    label: string
  }
  const apple2: Fruit2 = { id: 'apple', label: 'Apple' }
  const banana2: Fruit2 = { id: 'banana', label: 'Banana' }
  // Asymmetric: the selected value is a string id, the rows are objects
  const byId = (item: Fruit2, value: Fruit2 | string) =>
    item.id === (typeof value === 'string' ? value : value.id)

  function Fixture({
    multiple,
    onChange,
  }: {
    multiple: boolean
    onChange: (value: unknown) => void
  }) {
    const shared = {
      isItemEqualToValue: byId as (item: Fruit2, value: Fruit2) => boolean,
      itemToStringValue: (item: Fruit2) =>
        typeof item === 'string' ? item : item.id,
    }
    const rows = [apple2, banana2].map((fruit) => (
      <Select.Item key={fruit.id} value={fruit} data-testid={`row-${fruit.id}`}>
        {fruit.label}
      </Select.Item>
    ))
    const parts = (
      <>
        <Select.Trigger data-testid="trigger">
          <Select.Value />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup data-testid="popup">
              <Select.Surface>
                <Select.List>{rows}</Select.List>
              </Select.Surface>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </>
    )
    return multiple ? (
      <Select.Root<Fruit2, true>
        multiple
        defaultValues={['apple' as unknown as Fruit2]}
        onValuesChange={onChange}
        {...shared}
      >
        {parts}
      </Select.Root>
    ) : (
      <Select.Root<Fruit2>
        defaultValue={'apple' as unknown as Fruit2}
        onValueChange={onChange}
        {...shared}
      >
        {parts}
      </Select.Root>
    )
  }

  it('single: the row it shows as selected is the one whose pick reports nothing', async () => {
    const onChange = vi.fn()
    render(<Fixture multiple={false} onChange={onChange} />)
    await open()
    expect(screen.getByTestId('row-apple')).toHaveAttribute('data-selected')
    expect(screen.getByTestId('row-banana')).not.toHaveAttribute(
      'data-selected',
    )
    act(() => {
      fireEvent.click(screen.getByTestId('row-apple'))
    })
    expect(onChange).not.toHaveBeenCalled()
  })

  it('multiple: the row it shows as selected is the one a pick removes', async () => {
    const onChange = vi.fn()
    render(<Fixture multiple onChange={onChange} />)
    await open()
    expect(screen.getByTestId('row-apple')).toHaveAttribute('data-selected')
    act(() => {
      fireEvent.click(screen.getByTestId('row-apple'))
    })
    expect(onChange.mock.calls).toEqual([[[]]])
  })
})

describe('an item’s text', () => {
  it('is the textValue it has when its value is picked, not its first one', async () => {
    let setText: (text: string) => void = () => {}
    function Fixture() {
      const [text, set] = React.useState('Old')
      setText = set
      return (
        <Select.Root defaultOpen={false}>
          <Select.Trigger data-testid="trigger">
            <Select.Value data-testid="value" />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup data-testid="popup">
                <Select.Surface>
                  <Select.List>
                    <Select.Item value="a" textValue={text} data-testid="row-a">
                      <span>A</span>
                    </Select.Item>
                  </Select.List>
                </Select.Surface>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      )
    }
    render(<Fixture />)
    await open()
    act(() => setText('New'))
    act(() => {
      fireEvent.click(screen.getByTestId('row-a'))
    })
    await waitFor(() => expect(screen.queryByTestId('popup')).toBeNull())
    expect(screen.getByTestId('value')).toHaveTextContent('New')
  })
})
