import { act, render, screen } from '@testing-library/react'
import * as React from 'react'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import { resetBrowserPointer } from '../../../test/browser.js'
import { Combobox } from '../../combobox/index.js'
import { Select } from '../../select/index.js'
import { SuggestionMenu } from '../../suggestion-menu/index.js'
import type { ItemDef } from './data-first/types.js'

// `getDismissExemptElements` on Select.Root, Combobox.Root and
// SuggestionMenu.Root, as DropdownMenu.Root and ContextMenu.Root have it
// (`dismiss-exempt-elements.browser.test.tsx`): a press on, or focus moving
// to, an element it returns doesn't close the menu. Combobox and
// SuggestionMenu keep the elements they exempt themselves.

interface MenuProps {
  onOpenChange: (open: boolean, details: { reason: string }) => void
  getDismissExemptElements: () => ReadonlyArray<Element | null>
}

const place = (top: number) => ({ position: 'fixed', top, left: 20 }) as const

function SelectMenu(props: MenuProps) {
  return (
    <Select.Root defaultOpen modal={false} {...props}>
      <Select.Trigger style={place(20)}>Fruit</Select.Trigger>
      <Select.Portal>
        <Select.Positioner>
          <Select.Popup data-testid="popup">
            <Select.Surface>
              <Select.List>
                <Select.Item value="apple">Apple</Select.Item>
                <Select.Item value="banana">Banana</Select.Item>
              </Select.List>
            </Select.Surface>
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  )
}

function ComboboxMenu(props: MenuProps) {
  return (
    <Combobox.Root defaultValue="apple" {...props}>
      <Combobox.InputWrapper
        data-testid="wrapper"
        // Room past the Clear, for a press on the wrapper itself
        style={{
          ...place(20),
          display: 'flex',
          width: 240,
          height: 30,
          paddingRight: 20,
          boxSizing: 'border-box',
        }}
      >
        <Combobox.Input
          data-testid="start"
          style={{ flex: 1, minWidth: 0, height: 30 }}
        />
        <Combobox.Icon data-testid="icon" style={{ width: 30 }}>
          ▾
        </Combobox.Icon>
        <Combobox.Clear data-testid="clear" style={{ width: 30 }}>
          ×
        </Combobox.Clear>
      </Combobox.InputWrapper>
      <Combobox.Portal>
        <Combobox.Positioner>
          <Combobox.Popup data-testid="popup">
            <Combobox.Surface>
              <Combobox.List>
                <Combobox.Item value="apple">Apple</Combobox.Item>
                <Combobox.Item value="banana">Banana</Combobox.Item>
              </Combobox.List>
            </Combobox.Surface>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  )
}

const suggestionMenu = SuggestionMenu.createHandle()

const item = (value: string): ItemDef => ({
  kind: 'item',
  value,
  render: ({ props }) => (
    <SuggestionMenu.Item {...props}>{value}</SuggestionMenu.Item>
  ),
})

function Rows() {
  const { nodes, renderNode } = SuggestionMenu.useDataList()
  return <>{nodes.map(renderNode)}</>
}

function SuggestionMenuMenu(props: MenuProps) {
  const ref = React.useRef<HTMLInputElement | null>(null)
  React.useLayoutEffect(
    () => (ref.current ? suggestionMenu.attach(ref.current) : undefined),
    [],
  )
  return (
    <>
      <input
        data-testid="start"
        aria-label="Message"
        ref={ref}
        style={place(20)}
      />
      <SuggestionMenu.Root handle={suggestionMenu} {...props}>
        <SuggestionMenu.Portal>
          <SuggestionMenu.Positioner>
            <SuggestionMenu.Popup data-testid="popup">
              <SuggestionMenu.Surface content={[item('Alice'), item('Bob')]}>
                <SuggestionMenu.List>
                  <Rows />
                </SuggestionMenu.List>
              </SuggestionMenu.Surface>
            </SuggestionMenu.Popup>
          </SuggestionMenu.Positioner>
        </SuggestionMenu.Portal>
      </SuggestionMenu.Root>
    </>
  )
}

const MEMBERS = [
  {
    name: 'Select',
    root: 'Select.Root',
    Menu: SelectMenu,
    focusStart: 'popup',
  },
  {
    name: 'Combobox',
    root: 'Combobox.Root',
    Menu: ComboboxMenu,
    focusStart: 'start',
  },
  {
    name: 'SuggestionMenu',
    root: 'SuggestionMenu.Root',
    Menu: SuggestionMenuMenu,
    focusStart: 'start',
  },
] as const
type Member = (typeof MEMBERS)[number]

let changes: string[] = []

/**
 * Outside the menu: a button it exempts, a toolbar it exempts whose press
 * moves focus to an input (as a format toolbar does), one input it exempts
 * and one it doesn't, and a button it doesn't exempt.
 */
function Page(props: {
  member: Member
  focusOnPress: 'exempt-input' | 'outside-input'
}) {
  const { Menu } = props.member
  return (
    <>
      <button type="button" data-testid="exempt" style={place(400)}>
        exempt
      </button>
      <div
        role="toolbar"
        data-testid="toolbar"
        style={{ ...place(440), width: 80, height: 24 }}
        onMouseDown={(event) => {
          event.preventDefault()
          screen.getByTestId(props.focusOnPress).focus()
        }}
      />
      <input data-testid="exempt-input" style={place(480)} />
      <input data-testid="outside-input" style={place(520)} />
      <button type="button" data-testid="outside" style={place(560)}>
        outside
      </button>
      <Menu
        onOpenChange={(open, details) =>
          changes.push(`menu: ${open} ${details.reason}`)
        }
        getDismissExemptElements={() => [
          screen.queryByTestId('exempt'),
          screen.queryByTestId('toolbar'),
          screen.queryByTestId('exempt-input'),
        ]}
      />
    </>
  )
}

const settle = () =>
  act(async () => {
    for (let index = 0; index < 3; index++) {
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => resolve()),
      )
      await new Promise<void>((resolve) => setTimeout(resolve, 0))
    }
  })

const isOpen = () =>
  screen.queryByTestId('popup')?.hasAttribute('data-open') ?? false

/**
 * Opens the menu, focus where it keeps it (Select's popup, Combobox's
 * input, SuggestionMenu's host), then presses on `id`, at `position` in it
 * when given: where focus is after, whether the menu is still open, and the
 * changes it reported.
 */
async function pressOn(
  member: Member,
  id: string,
  options: {
    focusOnPress?: 'exempt-input' | 'outside-input'
    position?: { x: number; y: number }
  } = {},
) {
  changes = []
  await resetBrowserPointer()
  const view = render(
    <Page
      member={member}
      focusOnPress={options.focusOnPress ?? 'exempt-input'}
    />,
  )
  await settle()
  const start = screen.getByTestId(member.focusStart)
  act(() => start.focus())
  if (member.name === 'SuggestionMenu') {
    act(() => suggestionMenu.update({ query: '' }))
  }
  await settle()
  expect(start).toContainElement(document.activeElement as HTMLElement)
  expect(isOpen()).toBe(true)
  changes = []

  await userEvent.click(
    screen.getByTestId(id),
    options.position ? { position: options.position } : {},
  )
  await settle()
  const result = {
    focused: document.activeElement?.getAttribute('data-testid'),
    open: isOpen(),
    changes: [...changes],
  }
  view.unmount()
  await settle()
  return result
}

describe.each(MEMBERS)('$root getDismissExemptElements', (member) => {
  it('keeps the menu open on a press on an exempt element', async () => {
    expect(await pressOn(member, 'exempt')).toEqual({
      focused: 'exempt',
      open: true,
      changes: [],
    })
  })

  // The toolbar's press, exempt itself, moves focus to the exempt input.
  // Combobox stays open on that press alone: its input's blur takes the
  // close as the press, not as focus moving
  it('keeps the menu open as focus moves to an exempt element', async () => {
    expect(
      await pressOn(member, 'toolbar', { focusOnPress: 'exempt-input' }),
    ).toEqual({
      focused: 'exempt-input',
      open: true,
      changes: [],
    })
  })

  it('closes the menu on a press on any other element', async () => {
    expect(await pressOn(member, 'outside')).toEqual({
      focused: 'outside',
      open: false,
      changes: ['menu: false outside-press'],
    })
  })
})

// Not Combobox: its input's blur takes the close as the exempt toolbar's
// press, so it stays open
describe.each(
  MEMBERS.filter((member) => member.name !== 'Combobox'),
)('$root getDismissExemptElements', (member) => {
  it('closes the menu as focus moves to any other element', async () => {
    expect(
      await pressOn(member, 'toolbar', { focusOnPress: 'outside-input' }),
    ).toEqual({
      focused: 'outside-input',
      open: false,
      changes: ['menu: false focus-out'],
    })
  })
})

describe('Combobox.Root getDismissExemptElements, with its own exempt elements', () => {
  const combobox = MEMBERS[1]

  it('keeps the menu open on a press on its InputWrapper', async () => {
    expect(
      await pressOn(combobox, 'wrapper', { position: { x: 230, y: 15 } }),
    ).toMatchObject({ focused: 'start', open: true, changes: [] })
  })

  // Its Icon toggles it, as a trigger does: its press is no outside press
  it('takes no press on its Icon as an outside press', async () => {
    expect(
      (await pressOn(combobox, 'icon')).changes.filter((change) =>
        change.includes('outside-press'),
      ),
    ).toEqual([])
  })

  it('keeps the menu open on a press on its Clear', async () => {
    expect(await pressOn(combobox, 'clear')).toMatchObject({
      focused: 'start',
      open: true,
      changes: [],
    })
  })
})

describe('SuggestionMenu.Root getDismissExemptElements, with its host', () => {
  it('keeps the menu open on a press on its host', async () => {
    expect(await pressOn(MEMBERS[2], 'start')).toEqual({
      focused: 'start',
      open: true,
      changes: [],
    })
  })
})
