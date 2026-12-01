import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import * as React from 'react'
import * as ReactDOM from 'react-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Combobox } from '../../combobox/index.js'
import { CommandMenu } from '../../command-menu/index.js'
import { ContextMenu } from '../../context-menu/index.js'
import { DropdownMenu } from '../../dropdown-menu/index.js'
import { Select } from '../../select/index.js'
import { ListboxStore, useListboxKeyboard } from '../listbox/index.js'
import { useFocusOwner } from './index.js'

/**
 * The part handler contract ("Event handlers" in packages/react/AGENTS.md)
 * for every handler a part composes with its consumer's. Each case runs the
 * event three times: as it is, which shows the part's effect; with the
 * consumer calling `event.preventBaseUIHandler()`, which skips it (rule 2);
 * and with the consumer calling `event.preventDefault()`, which never skips
 * it (rule 3): it only blocks the browser's default action.
 */

type Handler = (event: React.SyntheticEvent) => void
const skip: Handler = (event) =>
  (
    event as unknown as { preventBaseUIHandler: () => void }
  ).preventBaseUIHandler()
const keep: Handler = () => {}
const prevent: Handler = (event) => event.preventDefault()

/**
 * Runs `scenario` with a consumer handler that does nothing, one that calls
 * `preventBaseUIHandler()`, and one that calls `preventDefault()`.
 */
async function each(
  scenario: (consumer: Handler) => Promise<void> | void,
): Promise<void> {
  for (const consumer of [keep, skip, prevent]) {
    await scenario(consumer)
    cleanup()
  }
}

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

function Menu({ children }: { children: React.ReactNode }) {
  return (
    <DropdownMenu.Root defaultOpen>
      <DropdownMenu.Portal>
        <DropdownMenu.Positioner>
          <DropdownMenu.Popup data-testid="popup">
            <DropdownMenu.Surface data-testid="surface">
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

const move = (element: HTMLElement) =>
  fireEvent.pointerMove(element, {
    pointerType: 'mouse',
    clientX: 5,
    clientY: 5,
  })

/** Whether a pointer move on a row highlights it, for each way. */
async function highlightOnMove(
  renderRow: (onPointerMove: Handler) => React.ReactElement,
) {
  const results: boolean[] = []
  await each(async (consumer) => {
    render(
      <Menu>
        {/* The menu highlights its first row as it opens. */}
        <DropdownMenu.Item>First</DropdownMenu.Item>
        {renderRow(consumer)}
      </Menu>,
    )
    await act(async () => {})
    move(screen.getByTestId('row'))
    results.push(screen.getByTestId('row').hasAttribute('data-highlighted'))
  })
  expect(results).toEqual([true, false, true])
}

describe('a DropdownMenu row composes its own handlers with the consumer’s', () => {
  it('Item: click selects, pointer move highlights', async () => {
    const onSelect = vi.fn()
    await each(async (consumer) => {
      render(
        <Menu>
          <DropdownMenu.Item
            data-testid="row"
            onClick={consumer}
            onSelect={onSelect}
          >
            A
          </DropdownMenu.Item>
        </Menu>,
      )
      fireEvent.click(screen.getByTestId('row'))
    })
    expect(onSelect).toHaveBeenCalledTimes(2)
    await highlightOnMove((onPointerMove) => (
      <DropdownMenu.Item data-testid="row" onPointerMove={onPointerMove}>
        A
      </DropdownMenu.Item>
    ))
  })

  it('RadioItem: click selects, pointer move highlights', async () => {
    const onValueChange = vi.fn()
    await each(async (consumer) => {
      render(
        <Menu>
          <DropdownMenu.RadioGroup onValueChange={onValueChange}>
            <DropdownMenu.RadioItem
              value="a"
              data-testid="row"
              onClick={consumer}
            >
              A
            </DropdownMenu.RadioItem>
          </DropdownMenu.RadioGroup>
        </Menu>,
      )
      fireEvent.click(screen.getByTestId('row'))
    })
    expect(onValueChange).toHaveBeenCalledTimes(2)
    await highlightOnMove((onPointerMove) => (
      <DropdownMenu.RadioGroup>
        <DropdownMenu.RadioItem
          value="a"
          data-testid="row"
          onPointerMove={onPointerMove}
        >
          A
        </DropdownMenu.RadioItem>
      </DropdownMenu.RadioGroup>
    ))
  })

  it('CheckboxItem: click checks, pointer move highlights', async () => {
    const onCheckedChange = vi.fn()
    await each(async (consumer) => {
      render(
        <Menu>
          <DropdownMenu.CheckboxItem
            data-testid="row"
            onClick={consumer}
            onCheckedChange={onCheckedChange}
          >
            A
          </DropdownMenu.CheckboxItem>
        </Menu>,
      )
      fireEvent.click(screen.getByTestId('row'))
    })
    expect(onCheckedChange).toHaveBeenCalledTimes(2)
    await highlightOnMove((onPointerMove) => (
      <DropdownMenu.CheckboxItem
        data-testid="row"
        onPointerMove={onPointerMove}
      >
        A
      </DropdownMenu.CheckboxItem>
    ))
  })

  it('LinkItem: click selects, pointer move highlights', async () => {
    const onSelect = vi.fn()
    await each(async (consumer) => {
      render(
        <Menu>
          <DropdownMenu.LinkItem
            href="#a"
            data-testid="row"
            onClick={consumer}
            onSelect={onSelect}
          >
            A
          </DropdownMenu.LinkItem>
        </Menu>,
      )
      fireEvent.click(screen.getByTestId('row'))
    })
    expect(onSelect).toHaveBeenCalledTimes(2)
    await highlightOnMove((onPointerMove) => (
      <DropdownMenu.LinkItem
        href="#a"
        data-testid="row"
        onPointerMove={onPointerMove}
      >
        A
      </DropdownMenu.LinkItem>
    ))
  })

  function SubpageMenu({
    trigger = {},
    backItem = {},
    back = {},
  }: {
    trigger?: Record<string, Handler>
    backItem?: Record<string, Handler>
    back?: Record<string, Handler>
  }) {
    return (
      <DropdownMenu.Root defaultOpen>
        <DropdownMenu.Portal>
          <DropdownMenu.Positioner>
            <DropdownMenu.Popup>
              <DropdownMenu.Surface>
                <DropdownMenu.List>
                  <DropdownMenu.Item>First</DropdownMenu.Item>
                  <DropdownMenu.SubpageTrigger
                    targetPageId="page"
                    data-testid="trigger"
                    {...trigger}
                  >
                    Page
                  </DropdownMenu.SubpageTrigger>
                </DropdownMenu.List>
              </DropdownMenu.Surface>
              <DropdownMenu.Subpage pageId="page">
                <DropdownMenu.Surface>
                  <DropdownMenu.SubpageBack data-testid="back" {...back}>
                    Back
                  </DropdownMenu.SubpageBack>
                  <DropdownMenu.List>
                    <DropdownMenu.Item>First</DropdownMenu.Item>
                    <DropdownMenu.SubpageBackItem
                      data-testid="back-item"
                      {...backItem}
                    >
                      Back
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

  const onSubpage = () => screen.queryByTestId('back-item') !== null

  it('SubpageTrigger: click opens its subpage, pointer move highlights', async () => {
    const opened: boolean[] = []
    await each(async (consumer) => {
      render(<SubpageMenu trigger={{ onClick: consumer }} />)
      fireEvent.click(screen.getByTestId('trigger'))
      await act(async () => {})
      opened.push(onSubpage())
    })
    expect(opened).toEqual([true, false, true])
    const highlighted: boolean[] = []
    await each(async (consumer) => {
      render(<SubpageMenu trigger={{ onPointerMove: consumer }} />)
      await act(async () => {})
      move(screen.getByTestId('trigger'))
      highlighted.push(
        screen.getByTestId('trigger').hasAttribute('data-highlighted'),
      )
    })
    expect(highlighted).toEqual([true, false, true])
  })

  it('SubpageBackItem and SubpageBack: click goes back, pointer move highlights', async () => {
    for (const [testId, part] of [
      ['back-item', 'backItem'],
      ['back', 'back'],
    ] as const) {
      const stayed: boolean[] = []
      await each(async (consumer) => {
        render(<SubpageMenu {...{ [part]: { onClick: consumer } }} />)
        fireEvent.click(screen.getByTestId('trigger'))
        await act(async () => {})
        fireEvent.click(screen.getByTestId(testId))
        await act(async () => {})
        stayed.push(onSubpage())
      })
      expect(stayed, testId).toEqual([false, true, false])
    }
    const highlighted: boolean[] = []
    await each(async (consumer) => {
      render(<SubpageMenu backItem={{ onPointerMove: consumer }} />)
      fireEvent.click(screen.getByTestId('trigger'))
      await act(async () => {})
      move(screen.getByTestId('back-item'))
      highlighted.push(
        screen.getByTestId('back-item').hasAttribute('data-highlighted'),
      )
    })
    expect(highlighted).toEqual([true, false, true])
  })

  it('SubmenuTrigger: pointer enter and move open its submenu', async () => {
    const opened: boolean[] = []
    await each(async (consumer) => {
      render(
        <Menu>
          <DropdownMenu.Submenu>
            <DropdownMenu.SubmenuTrigger
              data-testid="trigger"
              onPointerEnter={consumer}
              onPointerMove={consumer}
            >
              More
            </DropdownMenu.SubmenuTrigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Positioner>
                <DropdownMenu.Popup data-testid="submenu">
                  <DropdownMenu.Surface>
                    <DropdownMenu.List>
                      <DropdownMenu.Item>Sub</DropdownMenu.Item>
                    </DropdownMenu.List>
                  </DropdownMenu.Surface>
                </DropdownMenu.Popup>
              </DropdownMenu.Positioner>
            </DropdownMenu.Portal>
          </DropdownMenu.Submenu>
        </Menu>,
      )
      await act(async () => {})
      const trigger = screen.getByTestId('trigger')
      fireEvent.pointerEnter(trigger, { pointerType: 'mouse' })
      move(trigger)
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 50))
      })
      opened.push(screen.queryByTestId('submenu') !== null)
    })
    expect(opened).toEqual([true, false, true])
  })
})

describe('a SubmenuTrigger composes its own pointer leave with the consumer’s', () => {
  it('leaving away from the open submenu closes it', async () => {
    const stayed: boolean[] = []
    await each(async (consumer) => {
      render(
        <Menu>
          <DropdownMenu.Submenu>
            <DropdownMenu.SubmenuTrigger
              data-testid="trigger"
              onPointerLeave={consumer}
            >
              More
            </DropdownMenu.SubmenuTrigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Positioner>
                <DropdownMenu.Popup data-testid="submenu">
                  <DropdownMenu.Surface>
                    <DropdownMenu.List>
                      <DropdownMenu.Item>Sub</DropdownMenu.Item>
                    </DropdownMenu.List>
                  </DropdownMenu.Surface>
                </DropdownMenu.Popup>
              </DropdownMenu.Positioner>
            </DropdownMenu.Portal>
          </DropdownMenu.Submenu>
        </Menu>,
      )
      await act(async () => {})
      const trigger = screen.getByTestId('trigger')
      fireEvent.pointerEnter(trigger, { pointerType: 'mouse' })
      move(trigger)
      await waitFor(() =>
        expect(screen.getByTestId('submenu')).toBeInTheDocument(),
      )
      fireEvent.pointerLeave(trigger, {
        pointerType: 'mouse',
        clientX: -200,
        clientY: -200,
      })
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 400))
      })
      stayed.push(screen.queryByTestId('submenu') !== null)
    })
    expect(stayed).toEqual([false, true, false])
  })
})

describe('a DropdownMenu Surface, List and Input compose their own handlers with the consumer’s', () => {
  function Probe({
    seen,
  }: {
    seen: { owner: ReturnType<typeof useFocusOwner> | null }
  }) {
    seen.owner = useFocusOwner()
    return null
  }

  function SurfaceMenu({
    surface = {},
    list = {},
    input = {},
    onOpenChange,
  }: {
    surface?: Record<string, Handler>
    list?: Record<string, Handler>
    input?: Record<string, Handler>
    onOpenChange?: (open: boolean) => void
  }) {
    return (
      <DropdownMenu.Root defaultOpen onOpenChange={onOpenChange}>
        <DropdownMenu.Portal>
          <DropdownMenu.Positioner>
            <DropdownMenu.Popup data-testid="popup">
              <DropdownMenu.Surface data-testid="surface" {...surface}>
                <DropdownMenu.Input data-testid="input" {...input} />
                <DropdownMenu.List data-testid="list" {...list}>
                  <Probe seen={seen} />
                  <DropdownMenu.Item data-testid="a">A</DropdownMenu.Item>
                  <DropdownMenu.Item data-testid="b">B</DropdownMenu.Item>
                </DropdownMenu.List>
              </DropdownMenu.Surface>
            </DropdownMenu.Popup>
          </DropdownMenu.Positioner>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    )
  }
  const seen: { owner: ReturnType<typeof useFocusOwner> | null } = {
    owner: null,
  }

  it('List: a key on it navigates', async () => {
    const highlighted: (string | null)[] = []
    await each(async (consumer) => {
      render(
        <DropdownMenu.Root defaultOpen>
          <DropdownMenu.Portal>
            <DropdownMenu.Positioner>
              <DropdownMenu.Popup>
                <DropdownMenu.Surface>
                  <DropdownMenu.List data-testid="list" onKeyDown={consumer}>
                    <DropdownMenu.Item data-testid="a">A</DropdownMenu.Item>
                    <DropdownMenu.Item data-testid="b">B</DropdownMenu.Item>
                  </DropdownMenu.List>
                </DropdownMenu.Surface>
              </DropdownMenu.Popup>
            </DropdownMenu.Positioner>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>,
      )
      await act(async () => {})
      fireEvent.keyDown(screen.getByTestId('list'), { key: 'ArrowDown' })
      highlighted.push(
        ['a', 'b'].find((id) =>
          screen.getByTestId(id).hasAttribute('data-highlighted'),
        ) ?? null,
      )
    })
    expect(highlighted).toEqual(['b', 'a', 'b'])
  })

  it('useListboxKeyboard, used on its own: Escape in a submenu closes the tree', async () => {
    function Listbox({
      onKeyDown,
      closeAll,
    }: {
      onKeyDown: Handler
      closeAll: () => void
    }) {
      const [store] = React.useState(() => new ListboxStore())
      const { handleKeyDown } = useListboxKeyboard({
        store,
        surfaceId: 'listbox',
        enabled: true,
        depth: 1,
        onKeyDown,
        closeAll,
      })
      return (
        <div
          role="listbox"
          tabIndex={-1}
          data-testid="listbox"
          onKeyDown={handleKeyDown}
        />
      )
    }
    // The element takes the hook's handler as it is, with no Base UI merge
    // around it: the composed handler makes the call available itself.
    const closed: boolean[] = []
    const errors: unknown[] = []
    await each(async (consumer) => {
      const closeAll = vi.fn()
      render(
        <Listbox
          onKeyDown={(event) => {
            try {
              consumer(event)
            } catch (error) {
              errors.push(error)
            }
          }}
          closeAll={closeAll}
        />,
      )
      fireEvent.keyDown(screen.getByTestId('listbox'), { key: 'Escape' })
      closed.push(closeAll.mock.calls.length > 0)
    })
    expect(errors).toEqual([])
    expect(closed).toEqual([true, false, true])
  })

  it('Input: a key on it navigates', async () => {
    const highlighted: (string | null)[] = []
    await each(async (consumer) => {
      render(<SurfaceMenu input={{ onKeyDown: consumer }} />)
      await act(async () => {})
      fireEvent.keyDown(screen.getByTestId('input'), { key: 'ArrowDown' })
      highlighted.push(
        ['a', 'b'].find((id) =>
          screen.getByTestId(id).hasAttribute('data-highlighted'),
        ) ?? null,
      )
    })
    expect(highlighted).toEqual(['b', 'a', 'b'])
  })

  it('Surface: Tab with no focus zones closes the menu', async () => {
    const closed: boolean[] = []
    await each(async (consumer) => {
      const onOpenChange = vi.fn()
      render(
        <SurfaceMenu
          surface={{ onKeyDown: consumer }}
          onOpenChange={onOpenChange}
        />,
      )
      await act(async () => {})
      fireEvent.keyDown(screen.getByTestId('input'), { key: 'Tab' })
      closed.push(onOpenChange.mock.calls.some(([open]) => open === false))
    })
    expect(closed).toEqual([true, false, true])
  })

  /** Whether the surface takes focus ownership back from no one on `act`. */
  async function claims(
    props: Parameters<typeof SurfaceMenu>[0],
    claim: () => void,
  ): Promise<boolean> {
    render(<SurfaceMenu {...props} />)
    await act(async () => {
      // Past the Surface's pointer debounce after it opens
      await new Promise((resolve) => setTimeout(resolve, 120))
    })
    act(() => seen.owner?.setOwnerId(null))
    expect(screen.getByTestId('popup')).not.toHaveAttribute('data-focused')
    act(claim)
    return screen.getByTestId('popup').hasAttribute('data-focused')
  }

  it('Surface: pointer move and focus inside claim focus ownership', async () => {
    const onMove: boolean[] = []
    await each(async (consumer) => {
      onMove.push(
        await claims({ surface: { onPointerMove: consumer } }, () => {
          fireEvent.pointerMove(screen.getByTestId('list'), {
            pointerType: 'mouse',
          })
        }),
      )
    })
    expect(onMove, 'onPointerMove').toEqual([true, false, true])
    const onFocus: boolean[] = []
    await each(async (consumer) => {
      onFocus.push(
        await claims({ surface: { onFocus: consumer } }, () => {
          fireEvent.focus(screen.getByTestId('list'))
        }),
      )
    })
    expect(onFocus, 'onFocus').toEqual([true, false, true])
  })

  it('Input: a press claims focus ownership', async () => {
    const results: boolean[] = []
    await each(async (consumer) => {
      results.push(
        await claims({ input: { onPointerDown: consumer } }, () => {
          fireEvent.pointerDown(screen.getByTestId('input'))
        }),
      )
    })
    expect(results).toEqual([true, false, true])
  })
})

describe('Select and Combobox parts compose their own handlers with the consumer’s', () => {
  it('Select.Item: click picks, pointer move highlights', async () => {
    const onValueChange = vi.fn()
    const highlighted: boolean[] = []
    await each(async (consumer) => {
      render(
        <Select.Root defaultOpen onValueChange={onValueChange}>
          <Select.Trigger>Pick</Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Surface>
                  <Select.List>
                    <Select.Item value="a" data-testid="row" onClick={consumer}>
                      A
                    </Select.Item>
                    <Select.Item
                      value="b"
                      data-testid="other"
                      onPointerMove={consumer}
                    >
                      B
                    </Select.Item>
                  </Select.List>
                </Select.Surface>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>,
      )
      await act(async () => {})
      move(screen.getByTestId('other'))
      highlighted.push(
        screen.getByTestId('other').hasAttribute('data-highlighted'),
      )
      fireEvent.click(screen.getByTestId('row'))
    })
    expect(onValueChange).toHaveBeenCalledTimes(2)
    expect(highlighted).toEqual([true, false, true])
  })

  function Combo({
    item = {},
    other = {},
    clear = {},
    icon = {},
    surface = {},
    input = {},
    defaultOpen,
    onOpenChange,
    onValueChange,
  }: {
    item?: Record<string, Handler>
    other?: Record<string, Handler>
    clear?: Record<string, Handler>
    icon?: Record<string, Handler>
    surface?: Record<string, Handler>
    input?: Record<string, Handler>
    defaultOpen?: boolean
    onOpenChange?: (open: boolean) => void
    onValueChange?: (value: string) => void
  }) {
    return (
      <Combobox.Root
        defaultOpen={defaultOpen}
        defaultValue="b"
        onOpenChange={onOpenChange}
        onValueChange={onValueChange}
      >
        <Combobox.Input data-testid="input" {...input} />
        <Combobox.Icon data-testid="icon" {...icon} />
        <Combobox.Clear data-testid="clear" {...clear} />
        <Combobox.Portal>
          <Combobox.Positioner>
            <Combobox.Popup>
              <Combobox.Surface data-testid="surface" {...surface}>
                <Combobox.List>
                  <Combobox.Item value="a" data-testid="row" {...item}>
                    A
                  </Combobox.Item>
                  <Combobox.Item value="b" data-testid="other" {...other}>
                    B
                  </Combobox.Item>
                </Combobox.List>
              </Combobox.Surface>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
        <button type="button" data-testid="outside">
          Outside
        </button>
      </Combobox.Root>
    )
  }

  it('Combobox.Item: click picks, pointer move highlights', async () => {
    const onValueChange = vi.fn()
    const highlighted: boolean[] = []
    await each(async (consumer) => {
      render(
        <Combo
          defaultOpen
          item={{ onClick: consumer }}
          other={{ onPointerMove: consumer }}
          onValueChange={onValueChange}
        />,
      )
      await act(async () => {})
      move(screen.getByTestId('other'))
      highlighted.push(
        screen.getByTestId('other').hasAttribute('data-highlighted'),
      )
      fireEvent.click(screen.getByTestId('row'))
    })
    expect(onValueChange).toHaveBeenCalledTimes(2)
    expect(highlighted).toEqual([true, false, true])
  })

  it('Combobox.Clear: click clears', async () => {
    const onValueChange = vi.fn()
    await each(async (consumer) => {
      render(
        <Combo clear={{ onClick: consumer }} onValueChange={onValueChange} />,
      )
      fireEvent.click(screen.getByTestId('clear'))
    })
    expect(onValueChange).toHaveBeenCalledTimes(2)
  })

  it('Combobox.Icon: click opens', async () => {
    const opened: boolean[] = []
    await each(async (consumer) => {
      const onOpenChange = vi.fn()
      render(<Combo icon={{ onClick: consumer }} onOpenChange={onOpenChange} />)
      fireEvent.click(screen.getByTestId('icon'))
      await act(async () => {})
      opened.push(onOpenChange.mock.calls.some(([open]) => open === true))
    })
    expect(opened).toEqual([true, false, true])
  })

  it('Combobox.InputWrapper: a press beside the input focuses it', async () => {
    const focused: boolean[] = []
    await each(async (consumer) => {
      render(
        <Combobox.Root>
          <Combobox.InputWrapper data-testid="wrapper" onMouseDown={consumer}>
            <Combobox.Input data-testid="input" />
          </Combobox.InputWrapper>
          <button type="button" data-testid="outside">
            Outside
          </button>
        </Combobox.Root>,
      )
      screen.getByTestId('outside').focus()
      fireEvent.mouseDown(screen.getByTestId('wrapper'))
      focused.push(document.activeElement === screen.getByTestId('input'))
    })
    expect(focused).toEqual([true, false, true])
  })

  it('Combobox.Surface: pointer move focuses the input', async () => {
    const focused: boolean[] = []
    await each(async (consumer) => {
      render(<Combo defaultOpen surface={{ onPointerMove: consumer }} />)
      await act(async () => {})
      screen.getByTestId('outside').focus()
      fireEvent.pointerMove(screen.getByTestId('surface'), {
        pointerType: 'mouse',
      })
      focused.push(document.activeElement === screen.getByTestId('input'))
    })
    expect(focused).toEqual([true, false, true])
  })

  it('Combobox.Input: focus, click and ArrowDown open; blur to outside closes', async () => {
    for (const [name, fire] of [
      ['onFocus', (input: HTMLElement) => fireEvent.focus(input)],
      ['onClick', (input: HTMLElement) => fireEvent.click(input)],
      [
        'onKeyDown',
        (input: HTMLElement) => fireEvent.keyDown(input, { key: 'ArrowDown' }),
      ],
    ] as const) {
      const opened: boolean[] = []
      await each(async (consumer) => {
        const onOpenChange = vi.fn()
        render(
          <Combo input={{ [name]: consumer }} onOpenChange={onOpenChange} />,
        )
        fire(screen.getByTestId('input'))
        await act(async () => {})
        opened.push(onOpenChange.mock.calls.some(([open]) => open === true))
      })
      expect(opened, name).toEqual([true, false, true])
    }

    const closed: boolean[] = []
    await each(async (consumer) => {
      const onOpenChange = vi.fn()
      render(
        <Combo
          defaultOpen
          input={{ onBlur: consumer }}
          onOpenChange={onOpenChange}
        />,
      )
      await act(async () => {})
      const outside = screen.getByTestId('outside')
      outside.focus()
      fireEvent.blur(screen.getByTestId('input'), { relatedTarget: outside })
      await act(async () => {
        await new Promise((resolve) =>
          requestAnimationFrame(() => resolve(null)),
        )
      })
      closed.push(onOpenChange.mock.calls.some(([open]) => open === false))
    })
    expect(closed).toEqual([true, false, true])
  })
})

describe('a ContextMenu.Trigger composes its own handlers with the consumer’s', () => {
  function Context({ trigger }: { trigger: Record<string, Handler> }) {
    return (
      <ContextMenu.Root>
        <ContextMenu.Trigger data-testid="trigger" {...trigger}>
          Area
        </ContextMenu.Trigger>
        <ContextMenu.Portal>
          <ContextMenu.Positioner>
            <ContextMenu.Popup>
              <ContextMenu.Surface data-testid="surface">
                <ContextMenu.List>
                  <ContextMenu.Item>A</ContextMenu.Item>
                </ContextMenu.List>
              </ContextMenu.Surface>
            </ContextMenu.Popup>
          </ContextMenu.Positioner>
        </ContextMenu.Portal>
      </ContextMenu.Root>
    )
  }
  const isOpen = () => screen.queryByTestId('surface') !== null

  it('a context menu press opens it', async () => {
    const opened: boolean[] = []
    await each(async (consumer) => {
      render(<Context trigger={{ onContextMenu: consumer }} />)
      fireEvent.contextMenu(screen.getByTestId('trigger'), {
        clientX: 10,
        clientY: 10,
      })
      await act(async () => {})
      opened.push(isOpen())
    })
    expect(opened).toEqual([true, false, true])
  })

  /** Touch start, then `then` at 250ms, then past the 500ms long press. */
  async function longPress(
    trigger: Record<string, Handler>,
    then?: (el: HTMLElement) => void,
  ) {
    vi.useFakeTimers()
    render(<Context trigger={trigger} />)
    const element = screen.getByTestId('trigger')
    await act(async () => {
      fireEvent.touchStart(element, {
        touches: [{ clientX: 100, clientY: 100 }],
      })
    })
    await act(async () => {
      vi.advanceTimersByTime(250)
    })
    if (then) await act(async () => then(element))
    await act(async () => {
      vi.advanceTimersByTime(300)
    })
    const open = isOpen()
    vi.useRealTimers()
    return open
  }

  it('a long press opens it; a move, an end or a cancel stops it', async () => {
    const started: boolean[] = []
    await each(async (consumer) => {
      started.push(await longPress({ onTouchStart: consumer }))
    })
    expect(started, 'onTouchStart').toEqual([true, false, true])
    // Skipping a move, an end or a cancel skips the stop, so the long press
    // still opens the menu.
    for (const [name, fire] of [
      [
        'onTouchMove',
        (el: HTMLElement) =>
          fireEvent.touchMove(el, {
            touches: [{ clientX: 130, clientY: 100 }],
          }),
      ],
      [
        'onTouchEnd',
        (el: HTMLElement) =>
          fireEvent.touchEnd(el, {
            changedTouches: [{ clientX: 100, clientY: 100 }],
          }),
      ],
      ['onTouchCancel', (el: HTMLElement) => fireEvent.touchCancel(el)],
    ] as const) {
      const opened: boolean[] = []
      await each(async (consumer) => {
        opened.push(await longPress({ [name]: consumer }, fire))
      })
      expect(opened, name).toEqual([false, true, false])
    }
  })
})

describe('a CommandMenu.Backdrop composes its own handlers with the consumer’s', () => {
  it('a press on it closes the menu', async () => {
    const closed: boolean[] = []
    await each(async (consumer) => {
      const onOpenChange = vi.fn()
      render(
        <CommandMenu.Root defaultOpen onOpenChange={onOpenChange}>
          <CommandMenu.Portal>
            <CommandMenu.Backdrop
              data-testid="backdrop"
              onPointerDown={consumer}
            />
            <CommandMenu.Popup>
              <CommandMenu.Surface>
                <CommandMenu.Input />
                <CommandMenu.List>
                  <CommandMenu.Item>One</CommandMenu.Item>
                </CommandMenu.List>
              </CommandMenu.Surface>
            </CommandMenu.Popup>
          </CommandMenu.Portal>
        </CommandMenu.Root>,
      )
      await waitFor(() =>
        expect(screen.getByTestId('backdrop')).toBeInTheDocument(),
      )
      fireEvent.pointerDown(screen.getByTestId('backdrop'))
      closed.push(onOpenChange.mock.calls.some(([open]) => open === false))
    })
    expect(closed).toEqual([true, false, true])
  })
})

describe('a disabled LinkItem never follows its link', () => {
  it('whatever the consumer’s click handler does', async () => {
    const blocked: boolean[] = []
    await each(async (consumer) => {
      render(
        <Menu>
          <DropdownMenu.LinkItem
            href="https://example.com"
            disabled
            data-testid="link"
            onClick={consumer}
          >
            Go
          </DropdownMenu.LinkItem>
        </Menu>,
      )
      await act(async () => {})
      // false once something canceled the click: the link doesn't navigate
      blocked.push(!fireEvent.click(screen.getByTestId('link')))
    })
    expect(blocked).toEqual([true, true, true])
  })
})

describe('preventBaseUIHandler() stays on the element it was called on', () => {
  /** A render element with handlers of its own, which Base UI merges. */
  const Box = (props: React.ComponentProps<'div'>) => <div {...props} />

  function OwnerProbe({
    seen,
  }: {
    seen: { owner: ReturnType<typeof useFocusOwner> | null }
  }) {
    seen.owner = useFocusOwner()
    return null
  }

  it('a skip on an Item doesn’t skip the Surface around it, whose render element has a handler too', async () => {
    const seen: { owner: ReturnType<typeof useFocusOwner> | null } = {
      owner: null,
    }
    const fromRender = vi.fn()
    const fromProp = vi.fn()
    render(
      <DropdownMenu.Root defaultOpen>
        <DropdownMenu.Portal>
          <DropdownMenu.Positioner>
            <DropdownMenu.Popup data-testid="popup">
              <DropdownMenu.Surface
                render={<Box onPointerMove={fromRender} />}
                onPointerMove={fromProp}
              >
                <DropdownMenu.List>
                  <OwnerProbe seen={seen} />
                  <DropdownMenu.Item data-testid="a" onPointerMove={skip}>
                    A
                  </DropdownMenu.Item>
                </DropdownMenu.List>
              </DropdownMenu.Surface>
            </DropdownMenu.Popup>
          </DropdownMenu.Positioner>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>,
    )
    await act(async () => {
      // Past the Surface's pointer debounce after it opens
      await new Promise((resolve) => setTimeout(resolve, 120))
    })
    act(() => seen.owner?.setOwnerId(null))
    act(() => {
      fireEvent.pointerMove(screen.getByTestId('a'), { pointerType: 'mouse' })
    })
    expect(fromRender).toHaveBeenCalledOnce()
    // The Surface's consumer handler and its own focus reclaim both run.
    expect(fromProp).toHaveBeenCalledOnce()
    expect(screen.getByTestId('popup')).toHaveAttribute('data-focused')
  })

  it('a skip on an Input’s key doesn’t skip the Surface’s Tab handling, whose render element has a key handler too', async () => {
    const onOpenChange = vi.fn()
    render(
      <DropdownMenu.Root defaultOpen onOpenChange={onOpenChange}>
        <DropdownMenu.Portal>
          <DropdownMenu.Positioner>
            <DropdownMenu.Popup>
              <DropdownMenu.Surface render={<Box onKeyDown={() => {}} />}>
                <DropdownMenu.Input data-testid="input" onKeyDown={skip} />
                <DropdownMenu.List>
                  <DropdownMenu.Item>A</DropdownMenu.Item>
                </DropdownMenu.List>
              </DropdownMenu.Surface>
            </DropdownMenu.Popup>
          </DropdownMenu.Positioner>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>,
    )
    await act(async () => {})
    fireEvent.keyDown(screen.getByTestId('input'), { key: 'Tab' })
    expect(onOpenChange).toHaveBeenCalledWith(false, expect.anything())
  })

  it('a skip on a CommandMenu.Input’s key doesn’t skip Dialog.Popup’s, which keeps ArrowDown in the dialog', async () => {
    const outside = vi.fn()
    render(
      <Box onKeyDown={(event) => outside(event.key)}>
        <CommandMenu.Root defaultOpen>
          <CommandMenu.Portal>
            <CommandMenu.Popup onKeyDown={() => {}}>
              <CommandMenu.Surface>
                <CommandMenu.Input data-testid="input" onKeyDown={skip} />
                <CommandMenu.List>
                  <CommandMenu.Item>One</CommandMenu.Item>
                </CommandMenu.List>
              </CommandMenu.Surface>
            </CommandMenu.Popup>
          </CommandMenu.Portal>
        </CommandMenu.Root>
      </Box>,
    )
    await waitFor(() => expect(screen.getByTestId('input')).toBeInTheDocument())
    fireEvent.keyDown(screen.getByTestId('input'), { key: 'ArrowDown' })
    expect(outside).not.toHaveBeenCalledWith('ArrowDown')
  })

  it('a skip still reaches what is composed over the handler on the same element', async () => {
    // Combobox.Surface's handler is the engine Surface's consumer handler:
    // the consumer's skip on Combobox.Surface skips both parts' own handlers.
    const focused: boolean[] = []
    for (const consumer of [keep, skip]) {
      const seen: { owner: ReturnType<typeof useFocusOwner> | null } = {
        owner: null,
      }
      render(
        <Combobox.Root defaultOpen>
          <Combobox.Input data-testid="input" />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup data-testid="popup">
                <Combobox.Surface
                  data-testid="surface"
                  onPointerMove={consumer}
                >
                  <Combobox.List>
                    <OwnerProbe seen={seen} />
                    <Combobox.Item value="a">A</Combobox.Item>
                  </Combobox.List>
                </Combobox.Surface>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
          <button type="button" data-testid="outside">
            Outside
          </button>
        </Combobox.Root>,
      )
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 120))
      })
      act(() => seen.owner?.setOwnerId(null))
      screen.getByTestId('outside').focus()
      act(() => {
        fireEvent.pointerMove(screen.getByTestId('surface'), {
          pointerType: 'mouse',
        })
      })
      focused.push(
        document.activeElement === screen.getByTestId('input') ||
          seen.owner?.state.ownerId != null,
      )
      cleanup()
    }
    expect(focused).toEqual([true, false])
  })
})

describe('a part’s handler skips an event a child already prevented (rule 4)', () => {
  it('Surface: Tab a child prevented doesn’t close the menu', async () => {
    const onOpenChange = vi.fn()
    render(
      <DropdownMenu.Root defaultOpen onOpenChange={onOpenChange}>
        <DropdownMenu.Portal>
          <DropdownMenu.Positioner>
            <DropdownMenu.Popup>
              <DropdownMenu.Surface>
                <input
                  data-testid="child"
                  onKeyDown={(event) => event.preventDefault()}
                />
                <DropdownMenu.List>
                  <DropdownMenu.Item>A</DropdownMenu.Item>
                </DropdownMenu.List>
              </DropdownMenu.Surface>
            </DropdownMenu.Popup>
          </DropdownMenu.Positioner>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>,
    )
    await act(async () => {})
    fireEvent.keyDown(screen.getByTestId('child'), { key: 'Tab' })
    expect(onOpenChange).not.toHaveBeenCalled()
  })

  it('List: a key a child prevented doesn’t navigate', async () => {
    render(
      <Menu>
        <DropdownMenu.Item data-testid="a">A</DropdownMenu.Item>
        <DropdownMenu.Item data-testid="b">
          B
          <button
            type="button"
            data-testid="child"
            onKeyDown={(event) => event.preventDefault()}
          />
        </DropdownMenu.Item>
      </Menu>,
    )
    await act(async () => {})
    fireEvent.keyDown(screen.getByTestId('child'), { key: 'ArrowDown' })
    expect(screen.getByTestId('a')).toHaveAttribute('data-highlighted')
  })

  it('Item: a click a child prevented doesn’t select it', async () => {
    const onSelect = vi.fn()
    render(
      <Menu>
        <DropdownMenu.Item onSelect={onSelect}>
          A
          <button
            type="button"
            data-testid="child"
            onClick={(event) => event.preventDefault()}
          >
            Action
          </button>
        </DropdownMenu.Item>
      </Menu>,
    )
    fireEvent.click(screen.getByTestId('child'))
    expect(onSelect).not.toHaveBeenCalled()
  })
})

describe('a `render` element’s handlers are the consumer’s', () => {
  const Div = (props: React.ComponentProps<'div'>) => <div {...props} />
  const Anchor = (props: React.ComponentProps<'a'>) => <a {...props} />

  /**
   * Runs `scenario` for each consumer handler on the `render` element, with
   * and without a handler for the event on the part as well.
   */
  async function eachOnRender(
    scenario: (consumer: Handler, onPart: Handler | undefined) => Promise<void>,
  ): Promise<boolean[][]> {
    const runs: boolean[][] = []
    for (const onPart of [undefined, keep]) {
      const results: boolean[] = []
      await each(async (consumer) => {
        results.push(...(await collect(() => scenario(consumer, onPart))))
      })
      runs.push(results)
    }
    return runs
  }
  let pushed: boolean[] = []
  const push = (value: boolean) => pushed.push(value)
  async function collect(run: () => Promise<void>) {
    pushed = []
    await run()
    return pushed
  }
  const both = [
    [true, false, true],
    [true, false, true],
  ]

  it('Item: a click selects it', async () => {
    const runs = await eachOnRender(async (consumer, onPart) => {
      const onSelect = vi.fn()
      render(
        <Menu>
          <DropdownMenu.Item
            data-testid="row"
            onClick={onPart}
            onSelect={onSelect}
            render={<Div onClick={consumer} />}
          >
            A
          </DropdownMenu.Item>
        </Menu>,
      )
      fireEvent.click(screen.getByTestId('row'))
      push(onSelect.mock.calls.length > 0)
    })
    expect(runs).toEqual(both)
  })

  it('Item: a click selects it, from a `render` function’s element', async () => {
    const selected: boolean[] = []
    for (const consumer of [keep, prevent]) {
      const onSelect = vi.fn()
      render(
        <Menu>
          <DropdownMenu.Item
            data-testid="row"
            onSelect={onSelect}
            render={(props) => (
              <Div
                {...props}
                onClick={(event) => {
                  consumer(event)
                  props.onClick?.(event)
                }}
              />
            )}
          >
            A
          </DropdownMenu.Item>
        </Menu>,
      )
      fireEvent.click(screen.getByTestId('row'))
      selected.push(onSelect.mock.calls.length > 0)
      cleanup()
    }
    expect(selected).toEqual([true, true])
  })

  it('LinkItem: a click selects it', async () => {
    const runs = await eachOnRender(async (consumer, onPart) => {
      const onSelect = vi.fn()
      render(
        <Menu>
          <DropdownMenu.LinkItem
            href="#a"
            data-testid="row"
            onClick={onPart}
            onSelect={onSelect}
            render={<Anchor href="#a" onClick={consumer} />}
          >
            A
          </DropdownMenu.LinkItem>
        </Menu>,
      )
      fireEvent.click(screen.getByTestId('row'))
      await act(async () => {})
      push(onSelect.mock.calls.length > 0)
    })
    expect(runs).toEqual(both)
  })

  it('List: a key on it navigates', async () => {
    const runs = await eachOnRender(async (consumer, onPart) => {
      render(
        <DropdownMenu.Root defaultOpen>
          <DropdownMenu.Portal>
            <DropdownMenu.Positioner>
              <DropdownMenu.Popup>
                <DropdownMenu.Surface>
                  <DropdownMenu.List
                    data-testid="list"
                    onKeyDown={onPart}
                    render={<Div onKeyDown={consumer} />}
                  >
                    <DropdownMenu.Item data-testid="a">A</DropdownMenu.Item>
                    <DropdownMenu.Item data-testid="b">B</DropdownMenu.Item>
                  </DropdownMenu.List>
                </DropdownMenu.Surface>
              </DropdownMenu.Popup>
            </DropdownMenu.Positioner>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>,
      )
      await act(async () => {})
      fireEvent.keyDown(screen.getByTestId('list'), { key: 'ArrowDown' })
      push(screen.getByTestId('b').hasAttribute('data-highlighted'))
    })
    expect(runs).toEqual(both)
  })

  it('Input: a key on it navigates', async () => {
    const Input = (props: React.ComponentProps<'input'>) => <input {...props} />
    const runs = await eachOnRender(async (consumer, onPart) => {
      render(
        <DropdownMenu.Root defaultOpen>
          <DropdownMenu.Portal>
            <DropdownMenu.Positioner>
              <DropdownMenu.Popup>
                <DropdownMenu.Surface>
                  <DropdownMenu.Input
                    data-testid="input"
                    onKeyDown={onPart}
                    render={<Input onKeyDown={consumer} />}
                  />
                  <DropdownMenu.List>
                    <DropdownMenu.Item data-testid="a">A</DropdownMenu.Item>
                    <DropdownMenu.Item data-testid="b">B</DropdownMenu.Item>
                  </DropdownMenu.List>
                </DropdownMenu.Surface>
              </DropdownMenu.Popup>
            </DropdownMenu.Positioner>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>,
      )
      await act(async () => {})
      fireEvent.keyDown(screen.getByTestId('input'), { key: 'ArrowDown' })
      push(screen.getByTestId('b').hasAttribute('data-highlighted'))
    })
    expect(runs).toEqual(both)
  })

  it('SubmenuTrigger: pointer enter and move open its submenu', async () => {
    const runs = await eachOnRender(async (consumer, onPart) => {
      render(
        <Menu>
          <DropdownMenu.Submenu>
            <DropdownMenu.SubmenuTrigger
              data-testid="trigger"
              onPointerEnter={onPart}
              onPointerMove={onPart}
              render={
                <Div onPointerEnter={consumer} onPointerMove={consumer} />
              }
            >
              More
            </DropdownMenu.SubmenuTrigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Positioner>
                <DropdownMenu.Popup data-testid="submenu">
                  <DropdownMenu.Surface>
                    <DropdownMenu.List>
                      <DropdownMenu.Item>Sub</DropdownMenu.Item>
                    </DropdownMenu.List>
                  </DropdownMenu.Surface>
                </DropdownMenu.Popup>
              </DropdownMenu.Positioner>
            </DropdownMenu.Portal>
          </DropdownMenu.Submenu>
        </Menu>,
      )
      await act(async () => {})
      const trigger = screen.getByTestId('trigger')
      fireEvent.pointerEnter(trigger, { pointerType: 'mouse' })
      move(trigger)
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 50))
      })
      push(screen.queryByTestId('submenu') !== null)
    })
    expect(runs).toEqual(both)
  })

  it('Combobox.Icon: a click opens it', async () => {
    const Span = (props: React.ComponentProps<'span'>) => <span {...props} />
    const runs = await eachOnRender(async (consumer, onPart) => {
      const onOpenChange = vi.fn()
      render(
        <Combobox.Root onOpenChange={onOpenChange}>
          <Combobox.Input />
          <Combobox.Icon
            data-testid="icon"
            onClick={onPart}
            render={<Span onClick={consumer} />}
          />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.Surface>
                  <Combobox.List>
                    <Combobox.Item value="a">A</Combobox.Item>
                  </Combobox.List>
                </Combobox.Surface>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>,
      )
      fireEvent.click(screen.getByTestId('icon'))
      await act(async () => {})
      push(onOpenChange.mock.calls.some(([open]) => open === true))
    })
    expect(runs).toEqual(both)
  })

  it('Combobox.InputWrapper: a press beside the input focuses it', async () => {
    const Div = (props: React.ComponentProps<'div'>) => <div {...props} />
    const runs = await eachOnRender(async (consumer, onPart) => {
      render(
        <Combobox.Root>
          <Combobox.InputWrapper
            data-testid="wrapper"
            onMouseDown={onPart}
            render={<Div onMouseDown={consumer} />}
          >
            <Combobox.Input data-testid="input" />
          </Combobox.InputWrapper>
          <button type="button" data-testid="outside">
            Outside
          </button>
        </Combobox.Root>,
      )
      screen.getByTestId('outside').focus()
      fireEvent.mouseDown(screen.getByTestId('wrapper'))
      push(document.activeElement === screen.getByTestId('input'))
    })
    expect(runs).toEqual(both)
  })

  function Backdrop(props: CommandMenu.Backdrop.Props) {
    return (
      <CommandMenu.Portal>
        <CommandMenu.Backdrop data-testid="backdrop" {...props} />
        <CommandMenu.Popup>
          <CommandMenu.Surface>
            <CommandMenu.Input />
            <CommandMenu.List>
              <CommandMenu.Item>One</CommandMenu.Item>
            </CommandMenu.List>
          </CommandMenu.Surface>
        </CommandMenu.Popup>
      </CommandMenu.Portal>
    )
  }

  it('CommandMenu.Backdrop: a press on it closes the menu', async () => {
    const runs = await eachOnRender(async (consumer, onPart) => {
      const onOpenChange = vi.fn()
      render(
        <CommandMenu.Root defaultOpen onOpenChange={onOpenChange}>
          <Backdrop
            onPointerDown={onPart}
            render={<Div onPointerDown={consumer} />}
          />
        </CommandMenu.Root>,
      )
      await waitFor(() =>
        expect(screen.getByTestId('backdrop')).toBeInTheDocument(),
      )
      fireEvent.pointerDown(screen.getByTestId('backdrop'))
      push(onOpenChange.mock.calls.some(([open]) => open === false))
    })
    expect(runs).toEqual(both)
  })

  it('Combobox.Input: a click and a key open it', async () => {
    for (const [name, fire] of [
      ['onClick', (input: HTMLElement) => fireEvent.click(input)],
      [
        'onKeyDown',
        (input: HTMLElement) => fireEvent.keyDown(input, { key: 'ArrowDown' }),
      ],
    ] as const) {
      const runs = await eachOnRender(async (consumer, onPart) => {
        const onOpenChange = vi.fn()
        render(
          <Combobox.Root onOpenChange={onOpenChange}>
            <Combobox.Input
              data-testid="input"
              {...{ [name]: onPart }}
              render={<input {...{ [name]: consumer }} />}
            />
            <Combobox.Portal>
              <Combobox.Positioner>
                <Combobox.Popup>
                  <Combobox.Surface>
                    <Combobox.List>
                      <Combobox.Item value="a">A</Combobox.Item>
                    </Combobox.List>
                  </Combobox.Surface>
                </Combobox.Popup>
              </Combobox.Positioner>
            </Combobox.Portal>
          </Combobox.Root>,
        )
        fire(screen.getByTestId('input'))
        await act(async () => {})
        push(onOpenChange.mock.calls.some(([open]) => open === true))
      })
      expect(runs, name).toEqual(both)
    }
  })

  it('Combobox.Input: a key on its open menu navigates it', async () => {
    const runs = await eachOnRender(async (consumer, onPart) => {
      render(
        <Combobox.Root defaultOpen>
          <Combobox.Input
            data-testid="input"
            onKeyDown={onPart}
            render={<input onKeyDown={consumer} />}
          />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.Surface>
                  <Combobox.List>
                    <Combobox.Item value="a" data-testid="a">
                      A
                    </Combobox.Item>
                    <Combobox.Item value="b" data-testid="b">
                      B
                    </Combobox.Item>
                  </Combobox.List>
                </Combobox.Surface>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>,
      )
      await act(async () => {})
      const before = screen.getByTestId('b').hasAttribute('data-highlighted')
      fireEvent.keyDown(screen.getByTestId('input'), { key: 'ArrowDown' })
      await act(async () => {})
      push(screen.getByTestId('b').hasAttribute('data-highlighted') !== before)
    })
    expect(runs).toEqual(both)
  })

  it('a child inside the `render` element that prevents still skips the part', async () => {
    const onSelect = vi.fn()
    const onOpenChange = vi.fn()
    render(
      <Menu>
        <DropdownMenu.Item onSelect={onSelect} render={<div />}>
          <button
            type="button"
            data-testid="child"
            onClick={(event) => event.preventDefault()}
          >
            A
          </button>
        </DropdownMenu.Item>
      </Menu>,
    )
    fireEvent.click(screen.getByTestId('child'))
    expect(onSelect).not.toHaveBeenCalled()
    cleanup()

    render(
      <CommandMenu.Root defaultOpen onOpenChange={onOpenChange}>
        <Backdrop render={<div />}>
          <Div
            data-testid="child"
            onPointerDown={(event) => event.preventDefault()}
          />
        </Backdrop>
      </CommandMenu.Root>,
    )
    await waitFor(() =>
      expect(screen.getByTestId('backdrop')).toBeInTheDocument(),
    )
    fireEvent.pointerDown(screen.getByTestId('child'))
    expect(onOpenChange).not.toHaveBeenCalled()
  })
})

describe('the part’s handler runs after the consumer’s, which can skip it (UI-752)', () => {
  /**
   * Runs `scenario` for each consumer (`each`), wrapped so it first reads
   * `before(event)`: what the part's handler would have done had it run
   * first. Returns what each run's `scenario` resolved and what the
   * consumer read.
   */
  async function eachFirst(
    before: (event: React.SyntheticEvent) => boolean,
    scenario: (consumer: Handler) => Promise<boolean>,
  ): Promise<{ effects: boolean[]; sawBefore: boolean[] }> {
    const effects: boolean[] = []
    const sawBefore: boolean[] = []
    await each(async (consumer) => {
      effects.push(
        await scenario((event) => {
          sawBefore.push(before(event))
          consumer(event)
        }),
      )
    })
    return { effects, sawBefore }
  }
  const prevented = (event: React.SyntheticEvent) => event.defaultPrevented

  /**
   * A row press, read from the List's consumer handler, which runs before
   * the List's own `preventDefault()`.
   */
  async function rowPress(
    list: (
      row: React.ReactNode,
      onListPointerDown: Handler,
    ) => React.ReactElement,
    row: (onPointerDown: Handler) => React.ReactNode,
  ) {
    return eachFirst(prevented, async (consumer) => {
      let atList = false
      render(
        list(row(consumer), (event) => {
          atList = event.defaultPrevented
        }),
      )
      await act(async () => {})
      fireEvent.pointerDown(screen.getByTestId('row'))
      return atList
    })
  }
  const dropdown = (row: React.ReactNode, onListPointerDown: Handler) => (
    <DropdownMenu.Root defaultOpen>
      <DropdownMenu.Portal>
        <DropdownMenu.Positioner>
          <DropdownMenu.Popup data-testid="popup">
            <DropdownMenu.Surface data-testid="surface">
              <DropdownMenu.List
                data-testid="list"
                onPointerDown={onListPointerDown}
              >
                {row}
                <DropdownMenu.Subpage pageId="page">
                  <DropdownMenu.Surface>
                    <DropdownMenu.List>
                      <DropdownMenu.Item>In the page</DropdownMenu.Item>
                    </DropdownMenu.List>
                  </DropdownMenu.Surface>
                </DropdownMenu.Subpage>
              </DropdownMenu.List>
            </DropdownMenu.Surface>
          </DropdownMenu.Popup>
        </DropdownMenu.Positioner>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
  const first = { sawBefore: [false, false, false] }

  it.each([
    [
      'Item',
      (h: Handler) => (
        <DropdownMenu.Item data-testid="row" onPointerDown={h}>
          A
        </DropdownMenu.Item>
      ),
    ],
    [
      'RadioItem',
      (h: Handler) => (
        <DropdownMenu.RadioGroup defaultValue="b">
          <DropdownMenu.RadioItem value="a" data-testid="row" onPointerDown={h}>
            A
          </DropdownMenu.RadioItem>
        </DropdownMenu.RadioGroup>
      ),
    ],
    [
      'CheckboxItem',
      (h: Handler) => (
        <DropdownMenu.CheckboxItem data-testid="row" onPointerDown={h}>
          A
        </DropdownMenu.CheckboxItem>
      ),
    ],
    [
      'LinkItem',
      (h: Handler) => (
        <DropdownMenu.LinkItem href="#a" data-testid="row" onPointerDown={h}>
          A
        </DropdownMenu.LinkItem>
      ),
    ],
    [
      'SubpageTrigger',
      (h: Handler) => (
        <DropdownMenu.SubpageTrigger
          targetPageId="page"
          data-testid="row"
          onPointerDown={h}
        >
          Page
        </DropdownMenu.SubpageTrigger>
      ),
    ],
    [
      'SubmenuTrigger',
      (h: Handler) => (
        <DropdownMenu.Submenu>
          <DropdownMenu.SubmenuTrigger data-testid="row" onPointerDown={h}>
            More
          </DropdownMenu.SubmenuTrigger>
        </DropdownMenu.Submenu>
      ),
    ],
  ] as const)('%s: a press keeps focus where it is', async (_, row) => {
    expect(await rowPress(dropdown, row)).toEqual({
      ...first,
      effects: [true, false, true],
    })
  })

  it('SubpageBackItem: a press keeps focus where it is', async () => {
    const results = await eachFirst(prevented, async (consumer) => {
      let atList = false
      render(
        <DropdownMenu.Root defaultOpen>
          <DropdownMenu.Portal>
            <DropdownMenu.Positioner>
              <DropdownMenu.Popup>
                <DropdownMenu.Surface>
                  <DropdownMenu.List>
                    <DropdownMenu.SubpageTrigger
                      targetPageId="page"
                      data-testid="trigger"
                    >
                      Page
                    </DropdownMenu.SubpageTrigger>
                  </DropdownMenu.List>
                </DropdownMenu.Surface>
                <DropdownMenu.Subpage pageId="page">
                  <DropdownMenu.Surface>
                    <DropdownMenu.List
                      onPointerDown={(event) => {
                        atList = event.defaultPrevented
                      }}
                    >
                      <DropdownMenu.SubpageBackItem
                        data-testid="row"
                        onPointerDown={consumer}
                      >
                        Back
                      </DropdownMenu.SubpageBackItem>
                    </DropdownMenu.List>
                  </DropdownMenu.Surface>
                </DropdownMenu.Subpage>
              </DropdownMenu.Popup>
            </DropdownMenu.Positioner>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>,
      )
      await act(async () => {})
      fireEvent.click(screen.getByTestId('trigger'))
      await act(async () => {})
      fireEvent.pointerDown(await screen.findByTestId('row'))
      return atList
    })
    expect(results).toEqual({ ...first, effects: [true, false, true] })
  })

  it.each([
    [
      'Select.Item',
      (row: React.ReactNode, onListPointerDown: Handler) => (
        <Select.Root defaultOpen>
          <Select.Trigger>Pick</Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Surface>
                  <Select.List onPointerDown={onListPointerDown}>
                    {row}
                  </Select.List>
                </Select.Surface>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ),
      (h: Handler) => (
        <Select.Item value="a" data-testid="row" onPointerDown={h}>
          A
        </Select.Item>
      ),
    ],
    [
      'Combobox.Item',
      (row: React.ReactNode, onListPointerDown: Handler) => (
        <Combobox.Root defaultOpen>
          <Combobox.Input />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.Surface>
                  <Combobox.List onPointerDown={onListPointerDown}>
                    {row}
                  </Combobox.List>
                </Combobox.Surface>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ),
      (h: Handler) => (
        <Combobox.Item value="a" data-testid="row" onPointerDown={h}>
          A
        </Combobox.Item>
      ),
    ],
  ] as const)('%s: a press keeps focus where it is', async (_, list, row) => {
    expect(await rowPress(list, row)).toEqual({
      ...first,
      effects: [true, false, true],
    })
  })

  it('List: a press keeps focus where it is', async () => {
    const results = await eachFirst(prevented, async (consumer) => {
      let atSurface = false
      render(
        <DropdownMenu.Root defaultOpen>
          <DropdownMenu.Portal>
            <DropdownMenu.Positioner>
              <DropdownMenu.Popup>
                <DropdownMenu.Surface
                  onPointerDown={(event) => {
                    atSurface = event.defaultPrevented
                  }}
                >
                  <DropdownMenu.List
                    data-testid="list"
                    onPointerDown={consumer}
                  >
                    <DropdownMenu.Item>A</DropdownMenu.Item>
                  </DropdownMenu.List>
                </DropdownMenu.Surface>
              </DropdownMenu.Popup>
            </DropdownMenu.Positioner>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>,
      )
      await act(async () => {})
      fireEvent.pointerDown(screen.getByTestId('list'))
      return atSurface
    })
    expect(results).toEqual({ ...first, effects: [true, false, true] })
  })

  it.each([
    [
      'Surface',
      (h: Handler) => (
        <DropdownMenu.Root defaultOpen>
          <DropdownMenu.Portal>
            <DropdownMenu.Positioner>
              <DropdownMenu.Popup>
                <DropdownMenu.Surface data-testid="target" onPointerDown={h}>
                  <DropdownMenu.List>
                    <DropdownMenu.Item>A</DropdownMenu.Item>
                  </DropdownMenu.List>
                </DropdownMenu.Surface>
              </DropdownMenu.Popup>
            </DropdownMenu.Positioner>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      ),
    ],
    [
      'Combobox.Clear',
      (h: Handler) => (
        <Combobox.Root defaultValue="a">
          <Combobox.Input />
          <Combobox.Clear data-testid="target" onPointerDown={h} />
        </Combobox.Root>
      ),
    ],
    [
      'Combobox.Icon',
      (h: Handler) => (
        <Combobox.Root>
          <Combobox.Input />
          <Combobox.Icon data-testid="target" onPointerDown={h} />
        </Combobox.Root>
      ),
    ],
  ] as const)('%s: a press keeps focus where it is', async (_, part) => {
    const results = await eachFirst(prevented, async (consumer) => {
      render(part(consumer))
      await act(async () => {})
      return !fireEvent.pointerDown(screen.getByTestId('target'))
    })
    expect(results).toEqual({ ...first, effects: [true, false, true] })
  })

  it('Popup: a pointer move over a submenu’s popup takes focus ownership', async () => {
    let owner: ReturnType<typeof useFocusOwner> | null = null
    function Owner() {
      owner = useFocusOwner()
      return null
    }
    const results = await eachFirst(
      // Read from the store as the consumer's handler runs: no one owns
      // focus until the popup's transfer
      () =>
        (owner as ReturnType<typeof useFocusOwner> | null)?.state.ownerId !=
        null,
      async (consumer) => {
        render(
          <DropdownMenu.Root defaultOpen>
            <DropdownMenu.Portal>
              <DropdownMenu.Positioner>
                <DropdownMenu.Popup>
                  <DropdownMenu.Surface>
                    <Owner />
                    <DropdownMenu.List>
                      <DropdownMenu.Submenu defaultOpen>
                        <DropdownMenu.SubmenuTrigger>
                          More
                        </DropdownMenu.SubmenuTrigger>
                        <DropdownMenu.Portal>
                          <DropdownMenu.Positioner>
                            <DropdownMenu.Popup
                              data-testid="submenu"
                              onPointerMove={consumer}
                            >
                              <DropdownMenu.Surface>
                                <DropdownMenu.List>
                                  <DropdownMenu.Item>Sub</DropdownMenu.Item>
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
          </DropdownMenu.Root>,
        )
        const submenu = await screen.findByTestId('submenu')
        await act(async () => {
          // Past the popup's pointer debounce after it opens
          await new Promise((resolve) => setTimeout(resolve, 120))
        })
        act(() =>
          (owner as ReturnType<typeof useFocusOwner> | null)?.setOwnerId(null),
        )
        expect(submenu).not.toHaveAttribute('data-focused')
        act(() => {
          fireEvent.pointerMove(submenu, { pointerType: 'mouse' })
        })
        return submenu.hasAttribute('data-focused')
      },
    )
    expect(results).toEqual({ ...first, effects: [true, false, true] })
  })

  function ScrollMenu({
    arrow,
  }: {
    arrow: DropdownMenu.ScrollDownArrow.Props
  }) {
    return (
      <DropdownMenu.Root defaultOpen>
        <DropdownMenu.Portal>
          <DropdownMenu.Positioner>
            <DropdownMenu.Popup>
              <DropdownMenu.Surface>
                <DropdownMenu.List data-testid="list">
                  <DropdownMenu.Item>A</DropdownMenu.Item>
                </DropdownMenu.List>
                <DropdownMenu.ScrollDownArrow
                  keepMounted
                  data-testid="arrow"
                  {...arrow}
                />
              </DropdownMenu.Surface>
            </DropdownMenu.Popup>
          </DropdownMenu.Positioner>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    )
  }
  /** Counts the List's scroll steps from here on. */
  function countScrolls() {
    const steps = { count: 0 }
    Object.defineProperty(screen.getByTestId('list'), 'scrollTop', {
      configurable: true,
      get: () => 0,
      set: () => {
        steps.count++
      },
    })
    return steps
  }
  const frames = () =>
    act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 60))
    })

  beforeEach(() => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    )
  })
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('ScrollArrow: a pointer enter starts scrolling', async () => {
    // Starting asks for its first frame at once
    const frame = vi.spyOn(window, 'requestAnimationFrame')
    let framesAtEnter = 0
    const results = await eachFirst(
      () => frame.mock.calls.length > framesAtEnter,
      async (consumer) => {
        render(<ScrollMenu arrow={{ onPointerEnter: consumer }} />)
        await act(async () => {})
        const steps = countScrolls()
        framesAtEnter = frame.mock.calls.length
        fireEvent.pointerEnter(screen.getByTestId('arrow'))
        await frames()
        const scrolling = steps.count > 0
        fireEvent.pointerLeave(screen.getByTestId('arrow'))
        return scrolling
      },
    )
    frame.mockRestore()
    expect(results).toEqual({ ...first, effects: [true, false, true] })
  })

  it('ScrollArrow: a pointer leave stops scrolling, whatever the consumer’s handler does', async () => {
    const stopped: boolean[] = []
    await each(async (consumer) => {
      render(<ScrollMenu arrow={{ onPointerLeave: consumer }} />)
      await act(async () => {})
      const steps = countScrolls()
      fireEvent.pointerEnter(screen.getByTestId('arrow'))
      await frames()
      expect(steps.count).toBeGreaterThan(0)
      fireEvent.pointerLeave(screen.getByTestId('arrow'))
      const atLeave = steps.count
      await frames()
      stopped.push(steps.count === atLeave)
    })
    expect(stopped).toEqual([true, true, true])
  })

  it('Input: Backspace in an empty input goes back a subpage', async () => {
    const results = await eachFirst(
      () => screen.queryByTestId('page-input') === null,
      async (consumer) => {
        render(
          <DropdownMenu.Root defaultOpen>
            <DropdownMenu.Portal>
              <DropdownMenu.Positioner>
                <DropdownMenu.Popup>
                  <DropdownMenu.Surface>
                    <DropdownMenu.List>
                      <DropdownMenu.SubpageTrigger
                        targetPageId="page"
                        data-testid="trigger"
                      >
                        Page
                      </DropdownMenu.SubpageTrigger>
                    </DropdownMenu.List>
                  </DropdownMenu.Surface>
                  <DropdownMenu.Subpage pageId="page">
                    <DropdownMenu.Surface>
                      <DropdownMenu.Input
                        data-testid="page-input"
                        backspaceGoesBack
                        onKeyDown={consumer}
                      />
                      <DropdownMenu.List>
                        <DropdownMenu.Item>In the page</DropdownMenu.Item>
                      </DropdownMenu.List>
                    </DropdownMenu.Surface>
                  </DropdownMenu.Subpage>
                </DropdownMenu.Popup>
              </DropdownMenu.Positioner>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>,
        )
        await act(async () => {})
        fireEvent.click(screen.getByTestId('trigger'))
        const input = await screen.findByTestId('page-input')
        fireEvent.keyDown(input, { key: 'Backspace' })
        await act(async () => {
          await new Promise((resolve) => setTimeout(resolve, 30))
        })
        return screen.queryByTestId('page-input') === null
      },
    )
    expect(results).toEqual({ ...first, effects: [true, false, true] })
  })

  it.each([
    ['Popup', 'popup'],
    ['CommandMenu.Popup', 'command'],
  ] as const)('%s: a press on what it portals out is the menu’s, whatever the consumer’s capture handler does', async (_, kind) => {
    const closed: boolean[] = []
    const content = (
      <>
        {ReactDOM.createPortal(
          <div data-testid="portaled">Portaled</div>,
          document.body,
        )}
        {kind === 'popup' ? (
          <DropdownMenu.Surface>
            <DropdownMenu.List>
              <DropdownMenu.Item>A</DropdownMenu.Item>
            </DropdownMenu.List>
          </DropdownMenu.Surface>
        ) : (
          <CommandMenu.Surface>
            <CommandMenu.List>
              <CommandMenu.Item>A</CommandMenu.Item>
            </CommandMenu.List>
          </CommandMenu.Surface>
        )}
      </>
    )
    await each(async (consumer) => {
      const onOpenChange = vi.fn()
      const onPointerDownCapture = vi.fn(consumer)
      render(
        kind === 'popup' ? (
          <DropdownMenu.Root defaultOpen onOpenChange={onOpenChange}>
            <DropdownMenu.Portal>
              <DropdownMenu.Positioner>
                <DropdownMenu.Popup onPointerDownCapture={onPointerDownCapture}>
                  {content}
                </DropdownMenu.Popup>
              </DropdownMenu.Positioner>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
        ) : (
          <CommandMenu.Root defaultOpen onOpenChange={onOpenChange}>
            <CommandMenu.Portal>
              <CommandMenu.Popup onPointerDownCapture={onPointerDownCapture}>
                {content}
              </CommandMenu.Popup>
            </CommandMenu.Portal>
          </CommandMenu.Root>
        ),
      )
      fireEvent.pointerDown(await screen.findByTestId('portaled'))
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 30))
      })
      expect(onPointerDownCapture).toHaveBeenCalledOnce()
      closed.push(onOpenChange.mock.calls.some(([open]) => open === false))
    })
    expect(closed).toEqual([false, false, false])
  })

  // ContextMenu's Popup and Positioner, on its popup layer (UI-784): the
  // same contract as on Base UI's. The Positioner has no handler of its own.
  it('ContextMenu.Popup: a pointer move over a submenu’s popup takes focus ownership', async () => {
    let owner: ReturnType<typeof useFocusOwner> | null = null
    function Owner() {
      owner = useFocusOwner()
      return null
    }
    const results = await eachFirst(
      () =>
        (owner as ReturnType<typeof useFocusOwner> | null)?.state.ownerId !=
        null,
      async (consumer) => {
        render(
          <ContextMenu.Root defaultOpen>
            <ContextMenu.Portal>
              <ContextMenu.Positioner>
                <ContextMenu.Popup>
                  <ContextMenu.Surface>
                    <Owner />
                    <ContextMenu.List>
                      <ContextMenu.Submenu defaultOpen>
                        <ContextMenu.SubmenuTrigger>
                          More
                        </ContextMenu.SubmenuTrigger>
                        <ContextMenu.Portal>
                          <ContextMenu.Positioner>
                            <ContextMenu.Popup
                              data-testid="submenu"
                              onPointerMove={consumer}
                            >
                              <ContextMenu.Surface>
                                <ContextMenu.List>
                                  <ContextMenu.Item>Sub</ContextMenu.Item>
                                </ContextMenu.List>
                              </ContextMenu.Surface>
                            </ContextMenu.Popup>
                          </ContextMenu.Positioner>
                        </ContextMenu.Portal>
                      </ContextMenu.Submenu>
                    </ContextMenu.List>
                  </ContextMenu.Surface>
                </ContextMenu.Popup>
              </ContextMenu.Positioner>
            </ContextMenu.Portal>
          </ContextMenu.Root>,
        )
        const submenu = await screen.findByTestId('submenu')
        await act(async () => {
          await new Promise((resolve) => setTimeout(resolve, 120))
        })
        act(() =>
          (owner as ReturnType<typeof useFocusOwner> | null)?.setOwnerId(null),
        )
        expect(submenu).not.toHaveAttribute('data-focused')
        act(() => {
          fireEvent.pointerMove(submenu, { pointerType: 'mouse' })
        })
        return submenu.hasAttribute('data-focused')
      },
    )
    expect(results).toEqual({ ...first, effects: [true, false, true] })
  })

  it('ContextMenu.Popup: a press on what it portals out is the menu’s, whatever the consumer’s capture handler does', async () => {
    const closed: boolean[] = []
    await each(async (consumer) => {
      const onOpenChange = vi.fn()
      const onPointerDownCapture = vi.fn(consumer)
      render(
        <ContextMenu.Root defaultOpen onOpenChange={onOpenChange}>
          <ContextMenu.Portal>
            <ContextMenu.Positioner>
              <ContextMenu.Popup onPointerDownCapture={onPointerDownCapture}>
                {ReactDOM.createPortal(
                  <div data-testid="portaled">Portaled</div>,
                  document.body,
                )}
                <ContextMenu.Surface>
                  <ContextMenu.List>
                    <ContextMenu.Item>A</ContextMenu.Item>
                  </ContextMenu.List>
                </ContextMenu.Surface>
              </ContextMenu.Popup>
            </ContextMenu.Positioner>
          </ContextMenu.Portal>
        </ContextMenu.Root>,
      )
      fireEvent.pointerDown(await screen.findByTestId('portaled'))
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 30))
      })
      expect(onPointerDownCapture).toHaveBeenCalledOnce()
      closed.push(onOpenChange.mock.calls.some(([open]) => open === false))
    })
    expect(closed).toEqual([false, false, false])
  })

  it('ContextMenu.Popup and Positioner: Escape on the popup closes the menu, whatever their consumer’s key handlers do', async () => {
    const closed: string[] = []
    await each(async (consumer) => {
      const onOpenChange = vi.fn()
      const onPopupKeyDown = vi.fn(consumer)
      const onPositionerKeyDown = vi.fn(consumer)
      render(
        <ContextMenu.Root defaultOpen onOpenChange={onOpenChange}>
          <ContextMenu.Portal>
            <ContextMenu.Positioner onKeyDown={onPositionerKeyDown}>
              <ContextMenu.Popup data-testid="popup" onKeyDown={onPopupKeyDown}>
                <ContextMenu.Surface>
                  <ContextMenu.List>
                    <ContextMenu.Item>A</ContextMenu.Item>
                  </ContextMenu.List>
                </ContextMenu.Surface>
              </ContextMenu.Popup>
            </ContextMenu.Positioner>
          </ContextMenu.Portal>
        </ContextMenu.Root>,
      )
      const popup = await screen.findByTestId('popup')
      act(() => popup.focus())
      fireEvent.keyDown(popup, { key: 'Escape' })
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 30))
      })
      expect(onPopupKeyDown).toHaveBeenCalledOnce()
      const close = onOpenChange.mock.calls.find(([open]) => open === false)
      closed.push(
        `${onPositionerKeyDown.mock.calls.length} ${close?.[1]?.reason ?? 'open'}`,
      )
    })
    // The popup stops the key it closes on, so the Positioner around it
    // doesn't see it, unless the consumer skipped the popup's handler: the
    // menu still closes, at the document
    expect(closed).toEqual(['0 escape-key', '1 escape-key', '0 escape-key'])
  })

  /** A consumer handler that throws, as a bug in it would. */
  const thrower: Handler = () => {
    throw new Error('consumer')
  }
  /**
   * Runs `run` with React's report of an error a handler threw caught, and
   * returns the errors reported.
   */
  async function reporting(run: () => Promise<void>): Promise<unknown[]> {
    const errors: unknown[] = []
    const onError = (event: ErrorEvent) => {
      event.preventDefault()
      errors.push(event.error)
    }
    window.addEventListener('error', onError)
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      await run()
    } finally {
      window.removeEventListener('error', onError)
      consoleError.mockRestore()
    }
    return errors
  }
  const Div = (props: React.ComponentProps<'div'>) => <div {...props} />

  it.each([
    ['its consumer’s handler throws', { onPointerLeave: thrower }],
    [
      'its `render` element’s handler skips it',
      { render: <Div onPointerLeave={skip} /> },
    ],
    [
      'its `render` element’s handler throws',
      { render: <Div onPointerLeave={thrower} /> },
    ],
  ] as const)('ScrollArrow: a pointer leave stops scrolling when %s', async (what, arrow) => {
    render(<ScrollMenu arrow={arrow} />)
    await act(async () => {})
    const steps = countScrolls()
    fireEvent.pointerEnter(screen.getByTestId('arrow'))
    await frames()
    expect(steps.count).toBeGreaterThan(0)
    let atLeave = 0
    const errors = await reporting(async () => {
      fireEvent.pointerLeave(screen.getByTestId('arrow'))
      atLeave = steps.count
    })
    expect(errors.length > 0).toBe(what.includes('throws'))
    await frames()
    expect(steps.count).toBe(atLeave)
  })

  function PressMenu({
    kind,
    popup,
  }: {
    kind: 'popup' | 'command'
    popup: {
      onPointerDownCapture?: Handler
      render?: React.ReactElement
    }
  }) {
    const content = (
      <>
        <Div
          data-testid="inside"
          onPointerDownCapture={(event) => {
            insideSaw.push(
              (event as unknown as { baseUIHandlerPrevented?: boolean })
                .baseUIHandlerPrevented === true,
            )
          }}
        />
        {ReactDOM.createPortal(
          <div data-testid="portaled">Portaled</div>,
          document.body,
        )}
      </>
    )
    return kind === 'popup' ? (
      <DropdownMenu.Root defaultOpen onOpenChange={onOpenChange}>
        <DropdownMenu.Portal>
          <DropdownMenu.Positioner>
            <DropdownMenu.Popup {...popup}>{content}</DropdownMenu.Popup>
          </DropdownMenu.Positioner>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    ) : (
      <CommandMenu.Root defaultOpen onOpenChange={onOpenChange}>
        <CommandMenu.Portal>
          <CommandMenu.Popup {...popup}>{content}</CommandMenu.Popup>
        </CommandMenu.Portal>
      </CommandMenu.Root>
    )
  }
  let insideSaw: boolean[] = []
  const onOpenChange = vi.fn()

  it.each(
    (['popup', 'command'] as const).flatMap((kind) =>
      (
        [
          [
            'its consumer’s capture handler throws',
            { onPointerDownCapture: thrower },
          ],
          [
            'its `render` element’s capture handler skips it',
            { render: <Div onPointerDownCapture={skip} /> },
          ],
          [
            'its `render` element’s capture handler throws',
            { render: <Div onPointerDownCapture={thrower} /> },
          ],
        ] as const
      ).map(([what, popup]) => [kind, what, popup] as const),
    ),
  )('%s: a press on what it portals out is the menu’s when %s', async (kind, what, popup) => {
    onOpenChange.mockClear()
    render(<PressMenu kind={kind} popup={popup} />)
    const portaled = await screen.findByTestId('portaled')
    const errors = await reporting(async () => {
      fireEvent.pointerDown(portaled)
    })
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 30))
    })
    // The error still reaches React, which reports it
    expect(errors.length > 0).toBe(what.includes('throws'))
    expect(onOpenChange).not.toHaveBeenCalled()
  })

  it.each([
    'popup',
    'command',
  ] as const)('%s: a skip in its capture handler stays on its element', async (kind) => {
    insideSaw = []
    render(<PressMenu kind={kind} popup={{ onPointerDownCapture: skip }} />)
    fireEvent.pointerDown(await screen.findByTestId('inside'))
    expect(insideSaw).toEqual([false])
  })

  it('LinkItem: a disabled link never navigates when its consumer’s click handler throws', async () => {
    render(
      <Menu>
        <DropdownMenu.LinkItem
          href="#a"
          disabled
          data-testid="row"
          onClick={thrower}
        >
          A
        </DropdownMenu.LinkItem>
      </Menu>,
    )
    let followed = true
    const errors = await reporting(async () => {
      followed = fireEvent.click(screen.getByTestId('row'))
    })
    expect(errors).toHaveLength(1)
    expect(followed).toBe(false)
  })
})
