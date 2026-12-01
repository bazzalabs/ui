import { act, render, screen } from '@testing-library/react'
import type * as React from 'react'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import { Combobox } from '../../combobox/index.js'
import { CommandMenu } from '../../command-menu/index.js'
import { ContextMenu } from '../../context-menu/index.js'
import { DropdownMenu } from '../../dropdown-menu/index.js'
import { Select } from '../../select/index.js'
import { backdrop, scrollLocked, tap } from './layer/test-helpers.js'

// Whether today's open members lock the page's scroll, and the backdrop
// they put over it (with a cutout around their trigger, or covering it
// all), pinned before they move onto the layer stack's modal effects
// (UI-699, UI-700). Each member sits above a page taller than the viewport.

const sleep = (ms = 200) =>
  act(() => new Promise<void>((resolve) => setTimeout(resolve, ms)))

function Page(props: { children: React.ReactNode }) {
  return (
    <>
      {props.children}
      <div style={{ height: 2000 }}>page</div>
    </>
  )
}

/** What the open member does to the page, its trigger cut out or not. */
function effects() {
  return {
    lock: scrollLocked(),
    backdrop: backdrop(screen.queryByTestId('trigger')),
  }
}

function Dropdown(props: {
  modal?: boolean | 'trap-focus'
  hover?: boolean
  /** The positioner's width (a touch's open locks only a full-width one). */
  width?: string
  submenu?: boolean
}) {
  return (
    <DropdownMenu.Root modal={props.modal}>
      <DropdownMenu.Trigger
        data-testid="trigger"
        openOnHover={props.hover}
        delay={0}
      >
        Open
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Positioner style={{ width: props.width }}>
          <DropdownMenu.Popup data-testid="popup">
            <DropdownMenu.Surface>
              <DropdownMenu.List>
                <DropdownMenu.Item value="a">A</DropdownMenu.Item>
                {props.submenu && (
                  <DropdownMenu.Submenu defaultOpen>
                    <DropdownMenu.SubmenuTrigger>
                      More
                    </DropdownMenu.SubmenuTrigger>
                    <DropdownMenu.Portal>
                      <DropdownMenu.Positioner>
                        <DropdownMenu.Popup data-testid="submenu">
                          <DropdownMenu.Surface>
                            <DropdownMenu.List>
                              <DropdownMenu.Item value="b">B</DropdownMenu.Item>
                            </DropdownMenu.List>
                          </DropdownMenu.Surface>
                        </DropdownMenu.Popup>
                      </DropdownMenu.Positioner>
                    </DropdownMenu.Portal>
                  </DropdownMenu.Submenu>
                )}
              </DropdownMenu.List>
            </DropdownMenu.Surface>
          </DropdownMenu.Popup>
        </DropdownMenu.Positioner>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}

async function click() {
  await userEvent.click(screen.getByTestId('trigger'))
  await sleep()
}

const NONE = { lock: false, backdrop: 'none' }
const CUT_OUT = { lock: true, backdrop: 'cutout' }
const COVERED = { lock: true, backdrop: 'full' }

describe('DropdownMenu: scroll lock and backdrop', () => {
  const cases: [string, React.ReactNode, () => Promise<void>, object][] = [
    ['modal by default', <Dropdown key="d" />, click, CUT_OUT],
    ['modal', <Dropdown key="d" modal />, click, CUT_OUT],
    ['modal={false}', <Dropdown key="d" modal={false} />, click, NONE],
    [
      "modal='trap-focus'",
      <Dropdown key="d" modal="trap-focus" />,
      click,
      NONE,
    ],
    [
      'opened by a hover',
      <Dropdown key="d" hover />,
      async () => {
        await userEvent.hover(screen.getByTestId('trigger'))
        await sleep(400)
      },
      NONE,
    ],
    [
      'opened by a tap, narrower than the page: the backdrop, no lock',
      <Dropdown key="d" />,
      async () => {
        tap(screen.getByTestId('trigger'))
        await sleep()
      },
      { lock: false, backdrop: 'cutout' },
    ],
    [
      'opened by a tap, within 20px of the page’s width: both',
      <Dropdown key="d" width="calc(100vw - 18px)" />,
      async () => {
        tap(screen.getByTestId('trigger'))
        await sleep()
      },
      CUT_OUT,
    ],
    [
      'opened by a tap, 22px narrower than the page: the backdrop, no lock',
      <Dropdown key="d" width="calc(100vw - 22px)" />,
      async () => {
        tap(screen.getByTestId('trigger'))
        await sleep()
      },
      { lock: false, backdrop: 'cutout' },
    ],
    [
      'with a submenu open: the root’s, once',
      <Dropdown key="d" submenu />,
      async () => {
        await click()
        await sleep(200)
        expect(screen.getByTestId('submenu')).toBeInTheDocument()
      },
      CUT_OUT,
    ],
  ]
  for (const [name, element, open, expected] of cases) {
    it(name, async () => {
      render(<Page>{element}</Page>)
      await open()
      expect(screen.getByTestId('popup')).toBeInTheDocument()
      expect(effects()).toEqual(expected)
    })
  }

  it('lets go of both once it closed', async () => {
    render(
      <Page>
        <Dropdown />
      </Page>,
    )
    await click()
    expect(effects()).toEqual(CUT_OUT)

    await userEvent.keyboard('{Escape}')
    await sleep()

    expect(screen.queryByTestId('popup')).not.toBeInTheDocument()
    expect(effects()).toEqual(NONE)
  })
})

function SelectMenu(props: { modal?: boolean | 'trap-focus' }) {
  return (
    <Select.Root modal={props.modal}>
      <Select.Trigger data-testid="trigger">
        <Select.Value placeholder="Fruit" />
      </Select.Trigger>
      <Select.Portal>
        <Select.Positioner>
          <Select.Popup data-testid="popup">
            <Select.Surface>
              <Select.List>
                <Select.Item value="apple">Apple</Select.Item>
              </Select.List>
            </Select.Surface>
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  )
}

describe('Select: scroll lock and backdrop', () => {
  for (const [name, modal, expected] of [
    ['modal by default', undefined, CUT_OUT],
    ['modal={false}', false, NONE],
    ["modal='trap-focus'", 'trap-focus', NONE],
  ] as const) {
    it(name, async () => {
      render(
        <Page>
          <SelectMenu modal={modal} />
        </Page>,
      )
      await click()
      expect(screen.getByTestId('popup')).toBeInTheDocument()
      expect(effects()).toEqual(expected)
    })
  }
})

// Cut out around its input, as Base UI's combobox cuts out its input group
// (UI-791: on Base UI's popover, its backdrop covered the page)
describe('Combobox: scroll lock and backdrop (cut out around its input)', () => {
  for (const [name, modal, expected] of [
    ['not modal by default', undefined, NONE],
    ['modal', true, CUT_OUT],
    ["modal='trap-focus'", 'trap-focus', NONE],
  ] as const) {
    it(name, async () => {
      render(
        <Page>
          <Combobox.Root modal={modal}>
            <Combobox.Input aria-label="Fruit" data-testid="input" />
            <Combobox.Portal>
              <Combobox.Positioner>
                <Combobox.Popup data-testid="popup">
                  <Combobox.Surface>
                    <Combobox.List>
                      <Combobox.Item value="apple">Apple</Combobox.Item>
                    </Combobox.List>
                  </Combobox.Surface>
                </Combobox.Popup>
              </Combobox.Positioner>
            </Combobox.Portal>
          </Combobox.Root>
        </Page>,
      )
      await userEvent.click(screen.getByTestId('input'))
      await userEvent.keyboard('a')
      await sleep()
      expect(screen.getByTestId('popup')).toBeInTheDocument()
      expect({
        lock: scrollLocked(),
        backdrop: backdrop(screen.getByTestId('input')),
      }).toEqual(expected)
    })
  }
})

describe('ContextMenu: scroll lock and backdrop (no cutout: the page is covered)', () => {
  for (const [name, modal, expected] of [
    ['modal by default', undefined, COVERED],
    ['modal={false}', false, NONE],
  ] as const) {
    it(name, async () => {
      render(
        <Page>
          <ContextMenu.Root modal={modal}>
            <ContextMenu.Trigger
              data-testid="trigger"
              style={{ width: 200, height: 200 }}
            />
            <ContextMenu.Portal>
              <ContextMenu.Positioner>
                <ContextMenu.Popup data-testid="popup">
                  <ContextMenu.Surface>
                    <ContextMenu.List>
                      <ContextMenu.Item>A</ContextMenu.Item>
                    </ContextMenu.List>
                  </ContextMenu.Surface>
                </ContextMenu.Popup>
              </ContextMenu.Positioner>
            </ContextMenu.Portal>
          </ContextMenu.Root>
        </Page>,
      )
      await userEvent.click(screen.getByTestId('trigger'), { button: 'right' })
      await sleep()
      expect(screen.getByTestId('popup')).toBeInTheDocument()
      expect(effects()).toEqual(expected)
    })
  }
})

describe('CommandMenu: scroll lock and backdrop (the dialog kind)', () => {
  for (const [name, modal, expected] of [
    ['modal by default', undefined, COVERED],
    ['modal={false}', false, NONE],
  ] as const) {
    it(name, async () => {
      render(
        <Page>
          <CommandMenu.Root defaultOpen modal={modal}>
            <CommandMenu.Portal>
              <CommandMenu.Popup data-testid="popup">
                <CommandMenu.Surface>
                  <CommandMenu.Input aria-label="Search" />
                  <CommandMenu.List>
                    <CommandMenu.Item value="a">A</CommandMenu.Item>
                  </CommandMenu.List>
                </CommandMenu.Surface>
              </CommandMenu.Popup>
            </CommandMenu.Portal>
          </CommandMenu.Root>
        </Page>,
      )
      await sleep()
      expect(screen.getByTestId('popup')).toBeInTheDocument()
      expect(effects()).toEqual(expected)
    })
  }
})
