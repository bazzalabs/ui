import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import * as React from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DropdownMenu } from '../../dropdown-menu/index.js'
import { Select } from '../../select/index.js'
import {
  SubpageContext,
  type SubpageContextValue,
  useMaybeSubpageContext,
} from './contexts/subpage-context.js'
import {
  SubpageStackContext,
  type SubpageStackContextValue,
  useMaybeSubpageStack,
} from './contexts/subpage-stack-context.js'
import {
  type MenuSurfaceTier,
  useMaybeMenuSurfaceTier,
} from './contexts/surface-tier-context.js'
import { useSubpageStackState } from './hooks/use-subpage-stack-state.js'

/**
 * A popup's subpage stack and its pages live in the menu tree; parts read
 * them through their tiers. The published `SubpageStackContext` and
 * `SubpageContext` are still provided where they were, with the same
 * values, and no longer steer the parts below them.
 */

afterEach(() => {
  vi.restoreAllMocks()
})

interface Seen {
  stack: SubpageStackContextValue | null
  page: SubpageContextValue | null
  tier: MenuSurfaceTier | null
  /** The open page as the tree has it, read in the same render. */
  active: string | null
}

function Probe({ log }: { log: Seen[] }) {
  const tier = useMaybeMenuSurfaceTier()
  const active = (tier?.tree as NonNullable<typeof tier>['tree']).useState(
    'activeSubpage',
    tier?.popupId ?? '',
  )
  log.push({
    stack: useMaybeSubpageStack(),
    page: useMaybeSubpageContext(),
    tier,
    active,
  })
  return null
}

function Pages({
  log,
  pageLog,
  deepLog,
  open,
  onOpenChange,
  extra,
}: {
  extra?: React.ReactNode
  log: Seen[]
  pageLog: Seen[]
  deepLog: Seen[]
  open?: boolean
  onOpenChange?: (open: boolean) => void
}) {
  return (
    <DropdownMenu.Root
      open={open}
      onOpenChange={onOpenChange}
      defaultOpen={open === undefined ? true : undefined}
    >
      <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Positioner>
          <DropdownMenu.Popup data-testid="popup">
            {extra ?? <Probe log={log} />}
            <DropdownMenu.Surface>
              <DropdownMenu.List>
                <DropdownMenu.SubpageTrigger targetPageId="one">
                  Page one
                </DropdownMenu.SubpageTrigger>
              </DropdownMenu.List>
            </DropdownMenu.Surface>
            <DropdownMenu.Subpage pageId="one">
              {!extra && <Probe log={pageLog} />}
              <DropdownMenu.Surface>
                <DropdownMenu.List>
                  <DropdownMenu.SubpageBackItem>
                    Back
                  </DropdownMenu.SubpageBackItem>
                  <DropdownMenu.SubpageTrigger targetPageId="two">
                    Page two
                  </DropdownMenu.SubpageTrigger>
                </DropdownMenu.List>
              </DropdownMenu.Surface>
            </DropdownMenu.Subpage>
            <DropdownMenu.Subpage pageId="two" closeRootOnEsc>
              {!extra && <Probe log={deepLog} />}
              <DropdownMenu.Surface>
                <DropdownMenu.List>
                  <DropdownMenu.SubpageBackItem>
                    Back two
                  </DropdownMenu.SubpageBackItem>
                </DropdownMenu.List>
              </DropdownMenu.Surface>
            </DropdownMenu.Subpage>
          </DropdownMenu.Popup>
        </DropdownMenu.Positioner>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}

const click = (text: string) => act(() => screen.getByText(text).click())
let setMenuOpen: (open: boolean) => void = () => {}

describe('a popup’s subpage stack', () => {
  it('is the tree’s, which the published SubpageStackContext carries, in every render', async () => {
    const log: Seen[] = []
    const pageLog: Seen[] = []
    const deepLog: Seen[] = []
    render(<Pages log={log} pageLog={pageLog} deepLog={deepLog} />)
    await screen.findByText('Page one')
    click('Page one')
    await screen.findByText('Page two')
    click('Page two')
    await screen.findByText('Back two')
    click('Back two')
    await screen.findByText('Page two')
    click('Back')
    await screen.findByText('Page one')

    // The published stack and the tree's agree in every render, through
    // every navigation: none renders a page the other doesn't.
    for (const seen of [...log, ...pageLog, ...deepLog]) {
      expect(seen.stack?.activePageId ?? null).toBe(seen.active)
    }
    expect(log.map((seen) => seen.active)).toContain('two')

    const popupId = log.at(-1)?.tier?.popupId
    const page = pageLog.at(-1)
    const deep = deepLog.at(-1)
    // The stack is the popup's, by its surface id, for its pages too.
    expect(page?.tier?.popupId).toBe(popupId)
    expect(log.at(-1)?.stack?.rootSurfaceId).toBe(popupId)
    expect(deep?.stack).toMatchObject({
      activePageId: 'two',
      stack: ['one', 'two'],
      canGoBack: true,
      shouldCloseRootOnEsc: true,
      activeSurfaceId: deep?.tier?.surfaceId,
    })
    expect(log.at(-1)?.stack).toMatchObject({
      activePageId: null,
      stack: [],
      canGoBack: false,
      shouldCloseRootOnEsc: true,
      activeSurfaceId: popupId,
    })
  })

  it('gives each page the published SubpageContext from the tree', async () => {
    const log: Seen[] = []
    const pageLog: Seen[] = []
    const deepLog: Seen[] = []
    render(<Pages log={log} pageLog={pageLog} deepLog={deepLog} />)
    await screen.findByText('Page one')
    click('Page one')
    await screen.findByText('Page two')
    click('Page two')
    await screen.findByText('Back two')

    const page = pageLog.at(-1)
    const deep = deepLog.at(-1)
    expect(log.at(-1)?.page).toBeNull()
    expect(deep?.page).toMatchObject({
      pageId: 'two',
      surfaceId: deep?.tier?.surfaceId,
      parentSurfaceId: page?.tier?.surfaceId,
      isActive: true,
      closeRootOnEsc: true,
    })
    expect(deep?.tier?.page).toMatchObject({
      pageId: 'two',
      surfaceId: deep?.tier?.surfaceId,
      popupId: log.at(-1)?.tier?.popupId,
    })
    expect(page?.page).toMatchObject({
      pageId: 'one',
      parentSurfaceId: log.at(-1)?.tier?.popupId,
      closeRootOnEsc: false,
    })
  })

  it('goes back to the root surface when the popup closes, and opens there again', async () => {
    const stacks: (SubpageStackContextValue | null)[] = []
    function StackProbe() {
      stacks.push(useMaybeSubpageStack())
      return null
    }
    function Controlled() {
      const [open, setOpen] = React.useState(true)
      setMenuOpen = setOpen
      return (
        <Pages
          log={[]}
          pageLog={[]}
          deepLog={[]}
          open={open}
          onOpenChange={setOpen}
          extra={<StackProbe />}
        />
      )
    }
    render(<Controlled />)
    await screen.findByText('Page one')
    click('Page one')
    await screen.findByText('Page two')
    act(() => setMenuOpen(false))
    await waitFor(() => expect(screen.queryByText('Page two')).toBeNull())
    act(() => setMenuOpen(true))
    await screen.findByText('Page one')
    expect(stacks.at(-1)?.stack).toEqual([])
  })

  it('opens again at the root of a Select, which reports no close completion', async () => {
    function Menu() {
      const [open, setOpen] = React.useState(true)
      setMenuOpen = setOpen
      return (
        <Select.Root open={open} onOpenChange={setOpen}>
          <Select.Trigger>Pick</Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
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
    await screen.findByText('More')
    click('More')
    await screen.findByText('Deep')
    act(() => setMenuOpen(false))
    await waitFor(() => expect(screen.queryByText('Deep')).toBeNull())
    act(() => setMenuOpen(true))
    await screen.findByText('More')
    expect(screen.queryByText('Deep')).toBeNull()
  })
})

describe('a page registered twice in a popup', () => {
  function Duplicates({ first, second }: { first: boolean; second: boolean }) {
    return (
      <DropdownMenu.Root defaultOpen>
        <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Positioner>
            <DropdownMenu.Popup>
              <DropdownMenu.Surface>
                <DropdownMenu.List>
                  <DropdownMenu.SubpageTrigger targetPageId="dup">
                    Go
                  </DropdownMenu.SubpageTrigger>
                </DropdownMenu.List>
              </DropdownMenu.Surface>
              {first && (
                <DropdownMenu.Subpage pageId="dup">
                  <DropdownMenu.Surface>
                    <DropdownMenu.List>
                      <DropdownMenu.Item>First</DropdownMenu.Item>
                    </DropdownMenu.List>
                  </DropdownMenu.Surface>
                </DropdownMenu.Subpage>
              )}
              {second && (
                <DropdownMenu.Subpage pageId="dup">
                  <DropdownMenu.Surface>
                    <DropdownMenu.List>
                      <DropdownMenu.Item>Second</DropdownMenu.Item>
                    </DropdownMenu.List>
                  </DropdownMenu.Surface>
                </DropdownMenu.Subpage>
              )}
            </DropdownMenu.Popup>
          </DropdownMenu.Positioner>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    )
  }

  it('is its first registrant’s, warned of once; the next takes its place, and the last leaves the stack', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { rerender } = render(<Duplicates first second />)
    await screen.findByText('Go')
    await act(async () => {})
    expect(
      warn.mock.calls.filter(([message]) =>
        String(message).includes('"dup" is registered more than once'),
      ),
    ).toHaveLength(1)
    click('Go')
    await screen.findByText('First')
    expect(screen.queryByText('Second')).toBeNull()

    rerender(<Duplicates first={false} second />)
    await screen.findByText('Second')

    rerender(<Duplicates first={false} second={false} />)
    await screen.findByText('Go')
    expect(screen.queryByText('Second')).toBeNull()
  })
})

describe('a consumer’s own SubpageStackContext or SubpageContext provider', () => {
  it('gives the consumer’s code its value, and doesn’t steer the parts below it', async () => {
    const fakeOpen = vi.fn(() => true)
    const fakeBack = vi.fn(() => true)
    const seen: (SubpageStackContextValue | null)[] = []
    function ConsumerProbe() {
      seen.push(useMaybeSubpageStack())
      return null
    }
    const fakeStack: SubpageStackContextValue = {
      activePageId: 'elsewhere',
      rootSurfaceId: 'consumer',
      activeSurfaceId: 'consumer',
      canGoBack: true,
      shouldCloseRootOnEsc: false,
      stack: ['elsewhere'],
      registerPage: () => () => {},
      openPage: fakeOpen,
      goBack: fakeBack,
      getSurfaceId: () => null,
    }
    const fakePage: SubpageContextValue = {
      pageId: 'elsewhere',
      surfaceId: 'consumer',
      parentSurfaceId: null,
      isActive: true,
      closeRootOnEsc: false,
      goBack: fakeBack,
    }
    render(
      <DropdownMenu.Root defaultOpen>
        <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Positioner>
            <DropdownMenu.Popup>
              <SubpageStackContext.Provider value={fakeStack}>
                <ConsumerProbe />
                <DropdownMenu.Surface>
                  <DropdownMenu.List>
                    <DropdownMenu.SubpageTrigger targetPageId="real">
                      Real
                    </DropdownMenu.SubpageTrigger>
                  </DropdownMenu.List>
                </DropdownMenu.Surface>
              </SubpageStackContext.Provider>
              <DropdownMenu.Subpage pageId="real">
                <DropdownMenu.Surface>
                  <SubpageContext.Provider value={fakePage}>
                    <DropdownMenu.List>
                      <DropdownMenu.SubpageBackItem>
                        Back home
                      </DropdownMenu.SubpageBackItem>
                    </DropdownMenu.List>
                  </SubpageContext.Provider>
                </DropdownMenu.Surface>
              </DropdownMenu.Subpage>
            </DropdownMenu.Popup>
          </DropdownMenu.Positioner>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>,
    )
    await screen.findByText('Real')
    await act(async () => {})
    expect(seen.at(-1)).toBe(fakeStack)
    // The root surface shows: the consumer's stack doesn't hide it.
    click('Real')
    await screen.findByText('Back home')
    expect(fakeOpen).not.toHaveBeenCalled()
    fireEvent.click(screen.getByText('Back home'))
    await screen.findByText('Real')
    expect(fakeBack).not.toHaveBeenCalled()
  })
})

describe('navigating a popup’s subpages', () => {
  function Menu({
    keepMounted = false,
    children,
    stackLog,
  }: {
    keepMounted?: boolean
    children?: React.ReactNode
    stackLog?: (SubpageStackContextValue | null)[]
  }) {
    const [open, setOpen] = React.useState(true)
    setMenuOpen = setOpen
    function StackProbe() {
      stackLog?.push(useMaybeSubpageStack())
      return null
    }
    return (
      <DropdownMenu.Root open={open} onOpenChange={setOpen}>
        <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
        <DropdownMenu.Portal keepMounted={keepMounted}>
          <DropdownMenu.Positioner>
            <DropdownMenu.Popup data-testid="popup">
              <StackProbe />
              <DropdownMenu.Surface>
                <DropdownMenu.List>
                  <DropdownMenu.SubpageTrigger targetPageId="one">
                    Page one
                  </DropdownMenu.SubpageTrigger>
                  {children}
                </DropdownMenu.List>
              </DropdownMenu.Surface>
              <DropdownMenu.Subpage pageId="one">
                <DropdownMenu.Surface>
                  <DropdownMenu.List data-testid="page-list">
                    <DropdownMenu.SubpageBackItem>
                      Back
                    </DropdownMenu.SubpageBackItem>
                    <DropdownMenu.Submenu>
                      <DropdownMenu.SubmenuTrigger>
                        More
                      </DropdownMenu.SubmenuTrigger>
                      <DropdownMenu.Portal>
                        <DropdownMenu.Positioner>
                          <DropdownMenu.Popup>
                            <DropdownMenu.Surface>
                              <DropdownMenu.List data-testid="submenu-list">
                                <DropdownMenu.Item>
                                  In the submenu
                                </DropdownMenu.Item>
                              </DropdownMenu.List>
                            </DropdownMenu.Surface>
                          </DropdownMenu.Popup>
                        </DropdownMenu.Positioner>
                      </DropdownMenu.Portal>
                    </DropdownMenu.Submenu>
                  </DropdownMenu.List>
                </DropdownMenu.Surface>
              </DropdownMenu.Subpage>
            </DropdownMenu.Popup>
          </DropdownMenu.Positioner>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    )
  }

  it('opens neither a page the popup lacks nor the one already open', async () => {
    const stackLog: (SubpageStackContextValue | null)[] = []
    render(<Menu stackLog={stackLog} />)
    await screen.findByText('Page one')
    await act(async () => {})
    const stack = () => stackLog.at(-1) as SubpageStackContextValue
    let opened: boolean[] = []
    act(() => {
      opened = [stack().openPage('missing'), stack().openPage('one')]
    })
    act(() => {
      opened.push(stack().openPage('one'))
    })
    expect(opened).toEqual([false, true, false])
    expect(stack().stack).toEqual(['one'])
    const back: boolean[] = []
    act(() => {
      back.push(stack().goBack())
    })
    act(() => {
      back.push(stack().goBack())
    })
    expect(back).toEqual([true, false])
  })

  it('reads the stack as the tree has it: a second goBack in the same update has nothing to go back from', async () => {
    const stackLog: (SubpageStackContextValue | null)[] = []
    render(<Menu stackLog={stackLog} />)
    await screen.findByText('Page one')
    await act(async () => {})
    const stack = () => stackLog.at(-1) as SubpageStackContextValue
    act(() => {
      stack().openPage('one')
    })
    let back: boolean[] = []
    act(() => {
      back = [stack().goBack(), stack().goBack()]
    })
    expect(back).toEqual([true, false])
  })

  it('marks the popup navigating when it goes back too', async () => {
    render(<Menu />)
    await screen.findByText('Page one')
    click('Page one')
    await screen.findByText('Back')
    const popup = screen.getByTestId('popup')
    await waitFor(() => expect(popup).not.toHaveAttribute('data-navigating'))
    click('Back')
    expect(popup).toHaveAttribute('data-navigating')
  })

  it('goes back to the root surface when the close completes, while the popup stays mounted', async () => {
    render(<Menu keepMounted />)
    await screen.findByText('Page one')
    click('Page one')
    await screen.findByText('Back')
    act(() => setMenuOpen(false))
    await waitFor(() =>
      expect(screen.getByTestId('popup')).toHaveAttribute('data-closed'),
    )
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50))
    })
    act(() => setMenuOpen(true))
    await screen.findByText('Page one')
    expect(screen.queryByText('Back')).toBeNull()
  })

  it('opens a page of the popup a subpage trigger beside a submenu’s trigger is in', async () => {
    render(
      <Menu>
        <DropdownMenu.Submenu>
          <DropdownMenu.SubpageTrigger targetPageId="one">
            Beside
          </DropdownMenu.SubpageTrigger>
          <DropdownMenu.SubmenuTrigger>Sub</DropdownMenu.SubmenuTrigger>
        </DropdownMenu.Submenu>
      </Menu>,
    )
    await screen.findByText('Beside')
    click('Beside')
    await screen.findByText('Back')
  })

  it('shows a submenu opened from a page, whose ArrowLeft goes back a page, as the page reaches it', async () => {
    render(<Menu />)
    await screen.findByText('Page one')
    click('Page one')
    await screen.findByText('More')
    click('More')
    const item = await screen.findByText('In the submenu')
    expect(item).toBeVisible()
    const list = screen.getByTestId('submenu-list')
    act(() => list.focus())
    fireEvent.keyDown(list, { key: 'ArrowLeft' })
    await screen.findByText('Page one')
  })
})

describe('a popup inside a page, whose own page has the same id', () => {
  function Inner({ nestedRoot }: { nestedRoot: boolean }) {
    const content = (
      <>
        <DropdownMenu.Surface>
          <DropdownMenu.List>
            <DropdownMenu.SubpageTrigger targetPageId="details">
              Inner details
            </DropdownMenu.SubpageTrigger>
          </DropdownMenu.List>
        </DropdownMenu.Surface>
        <DropdownMenu.Subpage pageId="details">
          <DropdownMenu.Surface>
            <DropdownMenu.List>
              <DropdownMenu.Item>Inner page</DropdownMenu.Item>
            </DropdownMenu.List>
          </DropdownMenu.Surface>
        </DropdownMenu.Subpage>
      </>
    )
    if (nestedRoot) {
      return (
        <DropdownMenu.Root defaultOpen modal={false}>
          <DropdownMenu.Trigger>Nested</DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Positioner>
              <DropdownMenu.Popup>{content}</DropdownMenu.Popup>
            </DropdownMenu.Positioner>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      )
    }
    return (
      <DropdownMenu.Submenu defaultOpen>
        <DropdownMenu.SubmenuTrigger>More</DropdownMenu.SubmenuTrigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Positioner>
            <DropdownMenu.Popup>{content}</DropdownMenu.Popup>
          </DropdownMenu.Positioner>
        </DropdownMenu.Portal>
      </DropdownMenu.Submenu>
    )
  }

  for (const nestedRoot of [false, true]) {
    it(`shows its root surface and opens its own page (${nestedRoot ? 'a nested root' : 'a submenu'})`, async () => {
      render(
        <DropdownMenu.Root defaultOpen>
          <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Positioner>
              <DropdownMenu.Popup>
                <DropdownMenu.Surface>
                  <DropdownMenu.List>
                    <DropdownMenu.SubpageTrigger targetPageId="details">
                      Outer details
                    </DropdownMenu.SubpageTrigger>
                  </DropdownMenu.List>
                </DropdownMenu.Surface>
                <DropdownMenu.Subpage pageId="details">
                  <DropdownMenu.Surface>
                    <DropdownMenu.List>
                      <Inner nestedRoot={nestedRoot} />
                    </DropdownMenu.List>
                  </DropdownMenu.Surface>
                </DropdownMenu.Subpage>
              </DropdownMenu.Popup>
            </DropdownMenu.Positioner>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>,
      )
      click('Outer details')
      await screen.findByText('Inner details')
      await act(async () => {})
      expect(screen.getByText('Inner details')).toBeInTheDocument()
      click('Inner details')
      await screen.findByText('Inner page')
    })
  }
})

describe('a SubpageBack beside a submenu’s trigger in a page', () => {
  it('reads the stack of the popup it’s in', async () => {
    render(
      <DropdownMenu.Root defaultOpen>
        <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Positioner>
            <DropdownMenu.Popup>
              <DropdownMenu.Surface>
                <DropdownMenu.List>
                  <DropdownMenu.SubpageTrigger targetPageId="one">
                    Page one
                  </DropdownMenu.SubpageTrigger>
                </DropdownMenu.List>
              </DropdownMenu.Surface>
              <DropdownMenu.Subpage pageId="one">
                <DropdownMenu.Surface>
                  <DropdownMenu.List>
                    <DropdownMenu.Submenu>
                      <DropdownMenu.SubpageBack data-testid="back">
                        Back
                      </DropdownMenu.SubpageBack>
                      <DropdownMenu.SubmenuTrigger>
                        More
                      </DropdownMenu.SubmenuTrigger>
                    </DropdownMenu.Submenu>
                  </DropdownMenu.List>
                </DropdownMenu.Surface>
              </DropdownMenu.Subpage>
            </DropdownMenu.Popup>
          </DropdownMenu.Positioner>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>,
    )
    click('Page one')
    const back = await screen.findByTestId('back')
    expect(back).toHaveAttribute('data-can-go-back')
    fireEvent.click(back)
    await screen.findByText('Page one')
  })
})

describe('a Subpage outside a Popup', () => {
  function Menu({ where }: { where: 'none' | 'root' | 'positioner' }) {
    const lost = <DropdownMenu.Subpage pageId="lost">Lost</DropdownMenu.Subpage>
    return (
      <DropdownMenu.Root defaultOpen>
        <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
        {where === 'root' && lost}
        <DropdownMenu.Portal>
          <DropdownMenu.Positioner>
            {where === 'positioner' && lost}
            <DropdownMenu.Popup>
              <DropdownMenu.Surface>
                <DropdownMenu.List>
                  <DropdownMenu.Item>Here</DropdownMenu.Item>
                </DropdownMenu.List>
              </DropdownMenu.Surface>
            </DropdownMenu.Popup>
          </DropdownMenu.Positioner>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    )
  }

  for (const where of ['root', 'positioner'] as const) {
    it(`throws when it mounts after the popup, ${where === 'root' ? 'under the Root' : 'beside the popup in its Positioner'}`, async () => {
      const { rerender } = render(<Menu where="none" />)
      await screen.findByText('Here')
      const error = vi.spyOn(console, 'error').mockImplementation(() => {})
      expect(() => rerender(<Menu where={where} />)).toThrow(
        'Subpage components must be used within a PopupMenu.Popup',
      )
      error.mockRestore()
    })
  }

  it('throws, as it always did', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(() =>
      render(
        <DropdownMenu.Root defaultOpen>
          <DropdownMenu.Subpage pageId="lost">Lost</DropdownMenu.Subpage>
        </DropdownMenu.Root>,
      ),
    ).toThrow('Subpage components must be used within a PopupMenu.Popup')
    error.mockRestore()
  })
})

describe('the subpage stack hook', () => {
  it('leaves no navigating timer behind when it unmounts without a store', () => {
    vi.useFakeTimers()
    try {
      let stack: SubpageStackContextValue | null = null
      function Holder() {
        const state = useSubpageStackState({ surfaceId: 'popup', store: null })
        stack = state.subpageStackContextValue
        return null
      }
      // Registers a page once the holder has rendered its stack.
      function Page() {
        React.useEffect(
          () =>
            (stack as SubpageStackContextValue | null)?.registerPage({
              pageId: 'p',
              surfaceId: 'page',
              closeRootOnEsc: false,
            }),
          [],
        )
        return null
      }
      const { unmount } = render(
        <>
          <Holder />
          <Page />
        </>,
      )
      act(() => {
        ;(stack as SubpageStackContextValue | null)?.openPage('p')
      })
      expect(vi.getTimerCount()).toBe(1)
      unmount()
      expect(vi.getTimerCount()).toBe(0)
    } finally {
      vi.useRealTimers()
    }
  })

  it('keeps nothing for a popup with no pages when its close completes', async () => {
    let tier: MenuSurfaceTier | null = null
    function TierProbe() {
      tier = useMaybeMenuSurfaceTier()
      return null
    }
    function Menu() {
      const [open, setOpen] = React.useState(true)
      setMenuOpen = setOpen
      return (
        <DropdownMenu.Root open={open} onOpenChange={setOpen}>
          <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
          <DropdownMenu.Portal keepMounted>
            <DropdownMenu.Positioner>
              <DropdownMenu.Popup data-testid="popup">
                <TierProbe />
                <DropdownMenu.Surface>
                  <DropdownMenu.List>
                    <DropdownMenu.Item>Only</DropdownMenu.Item>
                  </DropdownMenu.List>
                </DropdownMenu.Surface>
              </DropdownMenu.Popup>
            </DropdownMenu.Positioner>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      )
    }
    render(<Menu />)
    await screen.findByText('Only')
    act(() => setMenuOpen(false))
    await waitFor(() =>
      expect(screen.getByTestId('popup')).toHaveAttribute('data-closed'),
    )
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50))
    })
    const current = tier as MenuSurfaceTier | null
    expect(current?.tree.state.subpages).toEqual({})
  })
})
