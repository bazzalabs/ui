import { act, render, screen } from '@testing-library/react'
import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'
import {
  type AsyncLoaderResult,
  CommandMenu,
  type LoaderComponentProps,
  type NodeDef,
  type SubpageDef,
  useDataList,
  useSubpageStack,
} from '../index.js'

// ============================================================================
// An inline CommandMenu: drawn in place, always open, with no popup
// ============================================================================

const settle = () => new Promise((resolve) => setTimeout(resolve, 50))

const highlighted = () =>
  document.querySelector('[role="option"][data-highlighted]')?.textContent ??
  null

function JsxMenu(props: {
  onSelect?: (value: string) => void
  autoFocus?: boolean
}) {
  const { onSelect, autoFocus } = props
  return (
    <>
      <button type="button" data-testid="before">
        Before
      </button>
      <CommandMenu.Root inline>
        <CommandMenu.Surface data-testid="surface-root">
          <CommandMenu.Input
            aria-label="Search"
            data-testid="input-root"
            autoFocus={autoFocus}
          />
          <CommandMenu.List data-testid="list-root">
            <CommandMenu.Item
              value="Apple"
              onSelect={() => onSelect?.('Apple')}
            >
              Apple
            </CommandMenu.Item>
            <CommandMenu.Item
              value="Banana"
              onSelect={() => onSelect?.('Banana')}
            >
              Banana
            </CommandMenu.Item>
            <CommandMenu.SubpageTrigger
              targetPageId="fruit"
              data-testid="trigger-fruit"
            >
              More fruit…
            </CommandMenu.SubpageTrigger>
          </CommandMenu.List>
        </CommandMenu.Surface>
        <CommandMenu.Subpage pageId="fruit">
          <CommandMenu.Surface data-testid="surface-fruit">
            <CommandMenu.Input
              aria-label="Search fruit"
              data-testid="input-fruit"
            />
            <CommandMenu.List>
              <CommandMenu.Item
                value="Cherry"
                onSelect={() => onSelect?.('Cherry')}
              >
                Cherry
              </CommandMenu.Item>
              <CommandMenu.Item value="Damson">Damson</CommandMenu.Item>
            </CommandMenu.List>
          </CommandMenu.Surface>
        </CommandMenu.Subpage>
      </CommandMenu.Root>
      <button type="button" data-testid="after">
        After
      </button>
    </>
  )
}

describe('CommandMenu.Root inline', () => {
  it('renders in place, open, with its first row highlighted and no focus taken', async () => {
    render(<JsxMenu />)
    await settle()

    expect(screen.getByTestId('list-root')).toBeTruthy()
    expect(document.querySelector('[role="dialog"]')).toBeNull()
    await vi.waitFor(() => expect(highlighted()).toBe('Apple'))
    expect(document.activeElement).toBe(document.body)
  })

  it('focuses its Input as it mounts with `autoFocus`', async () => {
    render(<JsxMenu autoFocus />)
    await vi.waitFor(() =>
      expect(document.activeElement).toBe(screen.getByTestId('input-root')),
    )
  })

  it('highlights the best match after each search', async () => {
    render(<JsxMenu />)
    await userEvent.click(screen.getByTestId('input-root'))
    await userEvent.keyboard('ban')
    await vi.waitFor(() => expect(highlighted()).toBe('Banana'))
    await userEvent.keyboard('{Backspace}{Backspace}{Backspace}')
    await vi.waitFor(() => expect(highlighted()).toBe('Apple'))
  })

  it('stays open: a chosen row, an outside press and Escape close nothing', async () => {
    const onSelect = vi.fn()
    const onDocumentEscape = vi.fn()
    const listener = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onDocumentEscape(event.defaultPrevented)
    }
    document.addEventListener('keydown', listener)
    try {
      render(<JsxMenu onSelect={onSelect} />)
      await userEvent.click(screen.getByTestId('input-root'))
      await userEvent.keyboard('ban{Enter}')
      expect(onSelect).toHaveBeenCalledWith('Banana')
      await settle()
      expect(screen.getByTestId('list-root')).toBeTruthy()
      expect((screen.getByTestId('input-root') as HTMLInputElement).value).toBe(
        'ban',
      )

      await userEvent.click(screen.getByTestId('after'))
      await settle()
      expect(screen.getByTestId('list-root')).toBeTruthy()

      await userEvent.click(screen.getByTestId('input-root'))
      await userEvent.keyboard('{Escape}')
      await settle()
      expect(screen.getByTestId('list-root')).toBeTruthy()
      // Escape on the first page isn't the menu's: it reaches the page.
      expect(onDocumentEscape).toHaveBeenCalledWith(false)
    } finally {
      document.removeEventListener('keydown', listener)
    }
  })

  it('ignores `open`, `onOpenChange` and `hotkey`', async () => {
    const onOpenChange = vi.fn()
    render(
      <CommandMenu.Root
        inline
        open={false}
        onOpenChange={onOpenChange}
        hotkey="ctrl+k"
      >
        <CommandMenu.Surface>
          <CommandMenu.Input aria-label="Search" data-testid="input-root" />
          <CommandMenu.List data-testid="list-root">
            <CommandMenu.Item value="Apple">Apple</CommandMenu.Item>
          </CommandMenu.List>
        </CommandMenu.Surface>
      </CommandMenu.Root>,
    )
    await vi.waitFor(() => expect(highlighted()).toBe('Apple'))
    // A hotkey that's on takes its key (`preventDefault()`)
    const hotkeyTaken: boolean[] = []
    const listener = (event: KeyboardEvent) => {
      if (event.key === 'k' && event.ctrlKey)
        hotkeyTaken.push(event.defaultPrevented)
    }
    window.addEventListener('keydown', listener)
    try {
      await userEvent.click(screen.getByTestId('input-root'))
      await userEvent.keyboard('{Control>}k{/Control}{Enter}')
      await userEvent.click(document.body)
      await settle()
    } finally {
      window.removeEventListener('keydown', listener)
    }
    expect(hotkeyTaken).toEqual([false])
    expect(screen.getByTestId('list-root')).toBeTruthy()
    expect(onOpenChange).not.toHaveBeenCalled()
  })

  // As in the popup ("Native listeners" in packages/react/AGENTS.md): the
  // consumer's handler sees the Escape before the span is cancelled.
  it('lets Escape during a keyboard span reach the consumer first, then cancels the span', async () => {
    const seen: number[] = []
    const pending = () => document.querySelectorAll('[data-pending]').length
    render(
      <CommandMenu.Root inline>
        <CommandMenu.Surface>
          <CommandMenu.Input
            aria-label="Search"
            data-testid="input-root"
            onKeyDown={(event) => {
              if (event.key === 'Escape') seen.push(pending())
            }}
          />
          <CommandMenu.List>
            {['a', 'b', 'c'].map((name) => (
              <CommandMenu.CheckboxItem key={name} value={name}>
                {name}
              </CommandMenu.CheckboxItem>
            ))}
          </CommandMenu.List>
        </CommandMenu.Surface>
      </CommandMenu.Root>,
    )
    await userEvent.click(screen.getByTestId('input-root'))
    await userEvent.keyboard('{Shift>}{ArrowDown}')
    expect(pending()).toBeGreaterThan(0)
    await userEvent.keyboard('{Escape}{/Shift}')
    expect(seen).toHaveLength(1)
    expect(seen[0]).toBeGreaterThan(0)
    expect(pending()).toBe(0)
  })

  it('ends an Escape during a keyboard span on other content in its Surface, after the consumer', async () => {
    const seen: number[] = []
    const reachedDocument: boolean[] = []
    const pending = () => document.querySelectorAll('[data-pending]').length
    const listener = (event: KeyboardEvent) => {
      if (event.key === 'Escape') reachedDocument.push(event.defaultPrevented)
    }
    render(
      <CommandMenu.Root inline>
        <CommandMenu.Surface>
          <CommandMenu.Input aria-label="Search" data-testid="input-root" />
          <CommandMenu.List>
            {['a', 'b', 'c'].map((name) => (
              <CommandMenu.CheckboxItem key={name} value={name}>
                {name}
              </CommandMenu.CheckboxItem>
            ))}
          </CommandMenu.List>
          <CommandMenu.Footer>
            <button
              type="button"
              data-testid="footer-button"
              onKeyDown={(event) => {
                if (event.key === 'Escape') seen.push(pending())
              }}
            >
              Settings
            </button>
          </CommandMenu.Footer>
        </CommandMenu.Surface>
      </CommandMenu.Root>,
    )
    document.addEventListener('keydown', listener)
    try {
      await userEvent.click(screen.getByTestId('input-root'))
      await userEvent.keyboard('{Shift>}{ArrowDown}')
      expect(pending()).toBeGreaterThan(0)
      act(() => screen.getByTestId('footer-button').focus())
      await userEvent.keyboard('{Escape}{/Shift}')
    } finally {
      document.removeEventListener('keydown', listener)
    }
    expect(seen).toHaveLength(1)
    expect(seen[0]).toBeGreaterThan(0)
    expect(pending()).toBe(0)
    // Ended there, as in a popup: a dialog the menu is in doesn't hear it
    expect(reachedDocument).toEqual([])
  })

  it('listens for no press outside it: never asks for its exempt elements', async () => {
    const getDismissExemptElements = vi.fn(() => [])
    render(
      <>
        <button type="button" data-testid="outside">
          Outside
        </button>
        <CommandMenu.Root
          inline
          getDismissExemptElements={getDismissExemptElements}
        >
          <CommandMenu.Surface>
            <CommandMenu.Input aria-label="Search" data-testid="input-root" />
            <CommandMenu.List data-testid="list-root">
              <CommandMenu.Item value="Apple">Apple</CommandMenu.Item>
            </CommandMenu.List>
          </CommandMenu.Surface>
        </CommandMenu.Root>
      </>,
    )
    await userEvent.click(screen.getByTestId('input-root'))
    await userEvent.click(screen.getByTestId('outside'))
    await userEvent.click(document.body)
    await settle()
    expect(getDismissExemptElements).not.toHaveBeenCalled()
    expect(screen.getByTestId('list-root')).toBeTruthy()
  })

  it('opens a page from code with `useSubpageStack()`', async () => {
    function OpenFruit() {
      const stack = useSubpageStack()
      return (
        <button
          type="button"
          data-testid="open-fruit"
          data-depth={stack.stack.length}
          onClick={() => stack.openPage('fruit')}
        >
          Open fruit
        </button>
      )
    }
    render(
      <CommandMenu.Root inline>
        <OpenFruit />
        <CommandMenu.Surface>
          <CommandMenu.Input aria-label="Search" data-testid="input-root" />
          <CommandMenu.List data-testid="list-root">
            <CommandMenu.Item value="Apple">Apple</CommandMenu.Item>
          </CommandMenu.List>
        </CommandMenu.Surface>
        <CommandMenu.Subpage pageId="fruit">
          <CommandMenu.Surface>
            <CommandMenu.Input aria-label="Fruit" data-testid="input-fruit" />
            <CommandMenu.List>
              <CommandMenu.Item value="Cherry">Cherry</CommandMenu.Item>
            </CommandMenu.List>
          </CommandMenu.Surface>
        </CommandMenu.Subpage>
      </CommandMenu.Root>,
    )
    expect(screen.getByTestId('open-fruit').dataset.depth).toBe('0')
    await userEvent.click(screen.getByTestId('open-fruit'))
    await vi.waitFor(() =>
      expect(document.activeElement).toBe(screen.getByTestId('input-fruit')),
    )
    expect(screen.getByTestId('open-fruit').dataset.depth).toBe('1')
    expect(screen.queryByTestId('list-root')).toBeNull()
  })

  it('remounts when `inline` changes, its children switching between a Surface and a popup', async () => {
    function Switching() {
      const [inline, setInline] = React.useState(true)
      const surface = (
        <CommandMenu.Surface>
          <CommandMenu.Input aria-label="Search" data-testid="input-root" />
          <CommandMenu.List data-testid="list-root">
            <CommandMenu.Item value="Apple">Apple</CommandMenu.Item>
          </CommandMenu.List>
        </CommandMenu.Surface>
      )
      return (
        <>
          <button
            type="button"
            data-testid="flip"
            onClick={() => setInline((value) => !value)}
          >
            Flip
          </button>
          <CommandMenu.Root inline={inline} defaultOpen>
            {inline ? (
              surface
            ) : (
              <CommandMenu.Portal>
                <CommandMenu.Popup data-testid="popup">
                  {surface}
                </CommandMenu.Popup>
              </CommandMenu.Portal>
            )}
          </CommandMenu.Root>
        </>
      )
    }
    render(<Switching />)
    await vi.waitFor(() => expect(highlighted()).toBe('Apple'))
    expect(document.querySelector('[role="dialog"]')).toBeNull()

    await userEvent.click(screen.getByTestId('flip'))
    await vi.waitFor(() => expect(screen.getByTestId('popup')).toBeTruthy())
    expect(document.querySelector('[role="dialog"]')).not.toBeNull()

    act(() => screen.getByTestId('flip').click())
    await vi.waitFor(() => expect(screen.queryByTestId('popup')).toBeNull())
    await vi.waitFor(() => expect(highlighted()).toBe('Apple'))
    expect(screen.getByTestId('list-root')).toBeTruthy()
  })

  it('traps no focus: Tab and Shift+Tab leave its Input', async () => {
    render(<JsxMenu />)
    await userEvent.click(screen.getByTestId('input-root'))
    await userEvent.keyboard('{Tab}')
    expect(document.activeElement).toBe(screen.getByTestId('after'))
    await userEvent.click(screen.getByTestId('input-root'))
    await userEvent.keyboard('{Shift>}{Tab}{/Shift}')
    expect(document.activeElement).toBe(screen.getByTestId('before'))
  })

  it('opens a page in place, and Escape and Backspace go back to the first page focused', async () => {
    const onSelect = vi.fn()
    render(<JsxMenu onSelect={onSelect} />)
    await userEvent.click(screen.getByTestId('trigger-fruit'))
    await vi.waitFor(() =>
      expect(document.activeElement).toBe(screen.getByTestId('input-fruit')),
    )
    expect(screen.queryByTestId('list-root')).toBeNull()
    await vi.waitFor(() => expect(highlighted()).toBe('Cherry'))

    // A row chosen on a page leaves the page open.
    await userEvent.keyboard('{Enter}')
    expect(onSelect).toHaveBeenCalledWith('Cherry')
    await settle()
    expect(screen.getByTestId('input-fruit')).toBeTruthy()

    await userEvent.keyboard('{Escape}')
    await vi.waitFor(() =>
      expect(document.activeElement).toBe(screen.getByTestId('input-root')),
    )
    expect(screen.queryByTestId('input-fruit')).toBeNull()

    await userEvent.click(screen.getByTestId('trigger-fruit'))
    await vi.waitFor(() =>
      expect(document.activeElement).toBe(screen.getByTestId('input-fruit')),
    )
    await userEvent.keyboard('{Backspace}')
    await vi.waitFor(() =>
      expect(document.activeElement).toBe(screen.getByTestId('input-root')),
    )
    await vi.waitFor(() => expect(highlighted()).toBe('Apple'))
  })
})

// ============================================================================
// Data-first content, a static page and a `search` page, inline
// ============================================================================

function result(data: NodeDef[] | undefined): AsyncLoaderResult<NodeDef[]> {
  const done = data !== undefined
  return {
    data,
    source: 'vanilla',
    error: null,
    status: done ? 'success' : 'pending',
    fetchStatus: done ? 'idle' : 'fetching',
    loadingPhase: done ? 'none' : 'initial',
    isLoading: !done,
    isFetching: !done,
    isInitialLoading: !done,
    isRefetching: false,
    isPending: !done,
    isSuccess: done,
    isError: false,
    isPaused: false,
    hasData: done,
    hasFetched: done,
  } as AsyncLoaderResult<NodeDef[]>
}

function item(value: string): NodeDef {
  return {
    kind: 'item',
    value,
    render: ({ props }) => (
      <CommandMenu.Item {...props} data-testid={`item-${value}`}>
        {value}
      </CommandMenu.Item>
    ),
  }
}

function page(
  id: string,
  value: string,
  options: { nodes?: NodeDef[]; asyncNodes?: SubpageDef['asyncNodes'] },
): SubpageDef {
  return {
    kind: 'subpage',
    id,
    value,
    nodes: options.nodes ?? [],
    asyncNodes: options.asyncNodes,
    renderTrigger: ({ props }) => (
      <CommandMenu.SubpageTrigger {...props} data-testid={`trigger-${id}`}>
        {value}
      </CommandMenu.SubpageTrigger>
    ),
    renderContent: ({ pageId, nodes, asyncContent }) => (
      <CommandMenu.Subpage pageId={pageId}>
        <CommandMenu.Surface content={nodes} asyncContent={asyncContent}>
          <CommandMenu.Input aria-label={value} data-testid={`input-${id}`} />
          <CommandMenu.List>
            <Rows />
          </CommandMenu.List>
          <CommandMenu.Loading data-testid={`loading-${id}`}>
            Loading
          </CommandMenu.Loading>
        </CommandMenu.Surface>
      </CommandMenu.Subpage>
    ),
  }
}

function Rows() {
  const { nodes, renderNode } = useDataList()
  return <>{nodes.map(renderNode)}</>
}

function DataMenu(props: { nodes: NodeDef[] }) {
  return (
    <CommandMenu.Root inline>
      <CommandMenu.Surface content={props.nodes}>
        <CommandMenu.Input aria-label="Search" data-testid="input-root" />
        <CommandMenu.List data-testid="list-root">
          <Rows />
        </CommandMenu.List>
      </CommandMenu.Surface>
    </CommandMenu.Root>
  )
}

/** A loader that answers each query with one row named after it. */
function searchLoader(queries: string[]) {
  return function SearchLoader({ query, children }: LoaderComponentProps) {
    const [answer, setAnswer] = React.useState<NodeDef[] | undefined>()
    React.useEffect(() => {
      queries.push(query)
      setAnswer(undefined)
      const timeout = setTimeout(() => setAnswer([item(`Found ${query}`)]), 20)
      return () => clearTimeout(timeout)
    }, [query])
    return <>{children(result(answer))}</>
  }
}

describe('CommandMenu.Root inline, data-first', () => {
  it('opens a data-first page and loads its rows', async () => {
    const nodes = [
      item('Home'),
      page('teams', 'Teams', {
        asyncNodes: {
          type: 'static',
          loadStrategy: 'lazy',
          Loader: ({ children }: LoaderComponentProps) => {
            const [answer, setAnswer] = React.useState<NodeDef[]>()
            React.useEffect(() => {
              const timeout = setTimeout(
                () => setAnswer([item('Design'), item('Product')]),
                20,
              )
              return () => clearTimeout(timeout)
            }, [])
            return <>{children(result(answer))}</>
          },
        },
      }),
    ]
    render(<DataMenu nodes={nodes} />)
    await vi.waitFor(() => expect(highlighted()).toBe('Home'))

    await userEvent.click(screen.getByTestId('trigger-teams'))
    await vi.waitFor(() =>
      expect(document.activeElement).toBe(screen.getByTestId('input-teams')),
    )
    await vi.waitFor(() =>
      expect(screen.getByTestId('item-Design')).toBeTruthy(),
    )
    await vi.waitFor(() => expect(highlighted()).toBe('Design'))

    await userEvent.keyboard('{Escape}')
    await vi.waitFor(() =>
      expect(document.activeElement).toBe(screen.getByTestId('input-root')),
    )
    expect(screen.getByTestId('list-root')).toBeTruthy()
  })

  it("runs a `search` page's loader for what's typed into the page", async () => {
    const queries: string[] = []
    const nodes = [
      item('Home'),
      page('people', 'People', {
        asyncNodes: { type: 'query', Loader: searchLoader(queries) },
      }),
    ]
    render(<DataMenu nodes={nodes} />)
    await userEvent.click(screen.getByTestId('trigger-people'))
    await vi.waitFor(() =>
      expect(document.activeElement).toBe(screen.getByTestId('input-people')),
    )
    await userEvent.keyboard('ada')
    await vi.waitFor(() =>
      expect(screen.getByTestId('item-Found ada')).toBeTruthy(),
    )
    expect(queries).toContain('ada')
    await vi.waitFor(() => expect(highlighted()).toBe('Found ada'))

    await userEvent.keyboard('{Backspace}{Backspace}{Backspace}{Backspace}')
    await vi.waitFor(() =>
      expect(document.activeElement).toBe(screen.getByTestId('input-root')),
    )
  })
})
