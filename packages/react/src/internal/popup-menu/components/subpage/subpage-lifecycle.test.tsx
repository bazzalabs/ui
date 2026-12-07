import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import * as React from 'react'
import { renderToString } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  CommandMenu,
  type NodeDef,
  useDataList,
  useMaybeSubpageContext,
  useSubpageStack,
} from '../../../../command-menu/index.js'

// What consumer components inside a subpage see, and when they mount, run
// their effects and unmount: while their page is closed, as it opens, as it
// closes, and as it opens again; in StrictMode, with a kept-mounted popup,
// through closes, a duplicate page id and pages opened from pages, and on
// the server. Recorded before subpages kept their closed pages empty
// (UI-834), which must not change it. Every effect, mount and unmount is
// logged in order, duplicates kept; a render is logged when what the
// component sees changes (a render that sees the same as the one before
// is a redundant render, which UI-834 may skip).

let log: string[] = []

afterEach(() => {
  ids = new Map()
  cleanup()
  vi.restoreAllMocks()
})

/** The page ids a probe reads the surface ids of (the menu under test's). */
let pageIds: string[] = []

/**
 * Generated ids, numbered by their first appearance, so a transcript reads
 * the same whichever ids React generates.
 */
let ids = new Map<string, string>()
const named = (id: string | null) => {
  if (id === null) return 'null'
  let name = ids.get(id)
  if (!name) {
    name = `id${ids.size + 1}`
    ids.set(id, name)
  }
  return name
}

/** What a consumer component reads of the published subpage contexts. */
function useSeen() {
  const page = useMaybeSubpageContext()
  const stack = useSubpageStack()
  const surfaces = pageIds
    .map((pageId) => `${pageId}=${named(stack.getSurfaceId(pageId))}`)
    .join(',')
  const pageSeen = page
    ? `${page.pageId}:${page.isActive ? 'active' : 'inactive'} surface=${named(page.surfaceId)} parent=${named(page.parentSurfaceId)} closesRoot=${page.closeRootOnEsc}`
    : 'no page'
  return `${pageSeen} top=${stack.activePageId ?? 'root'} activeSurface=${named(stack.activeSurfaceId)} closesRoot=${stack.shouldCloseRootOnEsc} pages{${surfaces}}`
}

/** Logs what it sees as it renders, its effects, its mount and unmount. */
/** Every render of each probe, none left out (`Probe` logs only changes). */
let renders: Record<string, number> = {}

function Probe({ name }: { name: string }) {
  const seen = useSeen()
  renders[name] = (renders[name] ?? 0) + 1
  const lastSeen = React.useRef<string | null>(null)
  if (lastSeen.current !== seen) {
    lastSeen.current = seen
    log.push(`${name} render ${seen}`)
  }
  React.useEffect(() => {
    log.push(`${name} effect ${seen}`)
  }, [name, seen])
  React.useEffect(() => {
    log.push(`${name} mount`)
    return () => {
      log.push(`${name} unmount`)
    }
  }, [name])
  return null
}

const inputs = () =>
  [...document.querySelectorAll('input')].map(
    (input) => `${input.dataset.testid}="${input.value}"`,
  )

/** A transcript: each step, with what was logged in it and the inputs. */
function transcript() {
  const steps: { step: string; log: string[]; inputs: string[] }[] = []
  return {
    steps,
    record(step: string) {
      steps.push({ step, log, inputs: inputs() })
      log = []
    },
  }
}

const click = (text: string) =>
  act(() => {
    fireEvent.click(screen.getByText(text))
  })
const type = (testId: string, value: string) =>
  act(() => {
    fireEvent.change(screen.getByTestId(testId), { target: { value } })
  })
const press = (testId: string, key: string) =>
  act(() => {
    fireEvent.keyDown(screen.getByTestId(testId), { key })
  })

let control: {
  setOpen: (open: boolean) => void
  setShowFirstDup: (show: boolean) => void
}

function JsxContent({ showFirstDup }: { showFirstDup: boolean }) {
  return (
    <>
      <CommandMenu.Surface>
        <CommandMenu.Input data-testid="root-input" />
        <CommandMenu.List>
          <CommandMenu.SubpageTrigger targetPageId="settings" value="settings">
            Settings
          </CommandMenu.SubpageTrigger>
          <CommandMenu.SubpageTrigger targetPageId="dup" value="dup">
            Duplicate
          </CommandMenu.SubpageTrigger>
        </CommandMenu.List>
      </CommandMenu.Surface>
      <Probe name="beside" />
      <CommandMenu.Subpage pageId="settings" closeRootOnEsc={false}>
        <Probe name="settings" />
        <CommandMenu.Surface>
          <CommandMenu.Input data-testid="settings-input" />
          <CommandMenu.List>
            <CommandMenu.SubpageBackItem value="back">
              Back
            </CommandMenu.SubpageBackItem>
            <CommandMenu.SubpageTrigger targetPageId="deep" value="deep">
              Deeper
            </CommandMenu.SubpageTrigger>
            <CommandMenu.Item value="account">Account</CommandMenu.Item>
          </CommandMenu.List>
        </CommandMenu.Surface>
      </CommandMenu.Subpage>
      <CommandMenu.Subpage pageId="deep">
        <Probe name="deep" />
        <CommandMenu.Surface>
          <CommandMenu.Input data-testid="deep-input" />
          <CommandMenu.List>
            <CommandMenu.SubpageBackItem value="back two">
              Back two
            </CommandMenu.SubpageBackItem>
            <CommandMenu.Item value="leaf">Leaf</CommandMenu.Item>
          </CommandMenu.List>
        </CommandMenu.Surface>
      </CommandMenu.Subpage>
      {showFirstDup ? (
        <CommandMenu.Subpage pageId="dup">
          <Probe name="dup-first" />
        </CommandMenu.Subpage>
      ) : null}
      <CommandMenu.Subpage pageId="dup">
        <Probe name="dup-second" />
        <CommandMenu.Surface>
          <CommandMenu.Input data-testid="dup-input" />
          <CommandMenu.List>
            <CommandMenu.Item value="d one">Pick D</CommandMenu.Item>
          </CommandMenu.List>
        </CommandMenu.Surface>
      </CommandMenu.Subpage>
      <CommandMenu.Subpage pageId="never">
        <Probe name="never-opened" />
      </CommandMenu.Subpage>
    </>
  )
}

const JSX_PAGES = ['settings', 'deep', 'dup', 'never']

function JsxMenu({ keepMounted = false }: { keepMounted?: boolean }) {
  const [open, setOpen] = React.useState(true)
  const [showFirstDup, setShowFirstDup] = React.useState(true)
  control = { setOpen, setShowFirstDup }
  return (
    <CommandMenu.Root
      open={open}
      onOpenChange={(next) => {
        log.push(`root onOpenChange ${next}`)
        setOpen(next)
      }}
    >
      <CommandMenu.Portal keepMounted={keepMounted}>
        <CommandMenu.Popup aria-label="Commands">
          <JsxContent showFirstDup={showFirstDup} />
        </CommandMenu.Popup>
      </CommandMenu.Portal>
    </CommandMenu.Root>
  )
}

/** A page of data-first content: the consumer's own component around it. */
function PageWrapper({
  name,
  children,
}: {
  name: string
  children: React.ReactNode
}) {
  return (
    <>
      <Probe name={name} />
      {children}
    </>
  )
}

const page = (id: string, nodes: NodeDef[]): NodeDef => ({
  kind: 'subpage',
  id,
  value: id,
  nodes,
  renderTrigger: ({ props }) => (
    <CommandMenu.SubpageTrigger {...props} data-testid={`open-${id}`}>
      {id}
    </CommandMenu.SubpageTrigger>
  ),
  renderContent: ({ pageId, nodes: children, renderNode }) => (
    <PageWrapper name={`${id}-wrapper`}>
      <CommandMenu.Subpage pageId={pageId}>
        <Probe name={`${id}-inner`} />
        <CommandMenu.Surface content={children}>
          <CommandMenu.Input data-testid={`${id}-input`} />
          <CommandMenu.List>{children.map(renderNode)}</CommandMenu.List>
        </CommandMenu.Surface>
      </CommandMenu.Subpage>
    </PageWrapper>
  ),
})

const leaf = (value: string): NodeDef => ({
  kind: 'item',
  value,
  render: ({ props }) => (
    <CommandMenu.Item {...props}>{value}</CommandMenu.Item>
  ),
})

const dataContent: NodeDef[] = [
  page('outer', [leaf('One'), page('nested', [leaf('Two')])]),
  page('other', [leaf('Three')]),
]

function DataRows() {
  const { nodes, renderNode } = useDataList()
  return <>{nodes.map(renderNode)}</>
}

const DATA_PAGES = ['outer', 'outer/nested', 'other']

function DataContent() {
  return (
    <CommandMenu.Surface content={dataContent}>
      <CommandMenu.Input data-testid="root-input" />
      <CommandMenu.List>
        <DataRows />
      </CommandMenu.List>
    </CommandMenu.Surface>
  )
}

function DataMenu({ withLatePage = false }: { withLatePage?: boolean }) {
  return (
    <CommandMenu.Root defaultOpen>
      <CommandMenu.Portal>
        <CommandMenu.Popup
          aria-label="Commands"
          className={() => {
            renders.popupClassName = (renders.popupClassName ?? 0) + 1
            return 'popup'
          }}
        >
          <DataContent />
          {withLatePage ? <LatePage /> : null}
        </CommandMenu.Popup>
      </CommandMenu.Portal>
    </CommandMenu.Root>
  )
}

/**
 * A page a component inside the popup's content mounts with its own state
 * (as a page body shown from an effect or a feature flag would be): neither
 * the popup nor its data-first content renders in that commit.
 */
function LatePage() {
  const [shown, setShown] = React.useState(false)
  return (
    <>
      <button type="button" onClick={() => setShown((was) => !was)}>
        Toggle the late page
      </button>
      {shown ? (
        <CommandMenu.Subpage pageId="late">
          <Probe name="late-inner" />
        </CommandMenu.Subpage>
      ) : null}
    </>
  )
}

/** A boundary around a page that suspends again once it has shown. */
let suspend: () => void = () => {}
let resume: () => void = () => {}
let pending: Promise<void> | null = null
function Gate() {
  const [, rerender] = React.useState(0)
  suspend = () => {
    pending = new Promise((done) => {
      resume = () => {
        pending = null
        done()
      }
    })
    rerender((was) => was + 1)
  }
  if (pending) throw pending
  return null
}

/** A page a component inside the popup hides and shows with `<Activity>`. */
let setActivity: (mode: 'visible' | 'hidden') => void = () => {}
function ActivityPage() {
  const [mode, setMode] = React.useState<'visible' | 'hidden'>('visible')
  setActivity = setMode
  return (
    <React.Activity mode={mode}>
      <CommandMenu.Subpage pageId="kept">
        <Probe name="kept-inner" />
      </CommandMenu.Subpage>
    </React.Activity>
  )
}

const suspendedPage = (
  <CommandMenu.Subpage pageId="suspended">
    <Probe name="suspended-inner" />
  </CommandMenu.Subpage>
)

let setMenuOpen: (open: boolean) => void = () => {}
function BoundaryMenu({ around }: { around: 'suspense' | 'activity' }) {
  const [open, setOpen] = React.useState(true)
  setMenuOpen = setOpen
  return (
    <CommandMenu.Root open={open} onOpenChange={setOpen}>
      <CommandMenu.Portal>
        <CommandMenu.Popup aria-label="Commands">
          <DataContent />
          {around === 'suspense' ? (
            <React.Suspense fallback={<i>loading</i>}>
              <Gate />
              {suspendedPage}
            </React.Suspense>
          ) : (
            <ActivityPage />
          )}
          <LatePage />
        </CommandMenu.Popup>
      </CommandMenu.Portal>
    </CommandMenu.Root>
  )
}

const strict = (element: React.ReactElement) => (
  <React.StrictMode>{element}</React.StrictMode>
)

describe('consumer components in JSX subpages', () => {
  it.each([
    ['plain', <JsxMenu key="plain" />],
    ['in StrictMode', strict(<JsxMenu />)],
    [
      'with a kept-mounted popup, in StrictMode',
      strict(<JsxMenu keepMounted />),
    ],
    ['with a kept-mounted popup', <JsxMenu key="kept" keepMounted />],
  ])('%s: none while closed, mounted while open, gone after', (_, element) => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    log = []
    pageIds = JSX_PAGES
    const { steps, record } = transcript()
    const view = render(element)
    record('mount')

    click('Settings')
    record('push settings')
    type('settings-input', 'acc')
    record('type in settings')
    click('Back')
    record('back to the root')
    click('Settings')
    record('push settings again')

    type('settings-input', '')
    click('Deeper')
    record('push deep, a page opened from a page')
    click('Back two')
    record('back to settings')
    click('Deeper')
    record('push deep again')
    press('deep-input', 'Escape')
    record('Escape: closes the menu')
    act(() => control.setOpen(true))
    record('open again')

    act(() => control.setShowFirstDup(false))
    record('the first page of a duplicate id goes while closed')
    click('Duplicate')
    record('push the duplicate id: its second page')
    click('Pick D')
    record('choose an item: closes the menu')
    act(() => control.setOpen(true))
    record('open again')

    view.unmount()
    record('unmount')
    expect(steps).toMatchSnapshot()
  })
})

describe('consumer components in data-first subpages', () => {
  it.each([
    ['plain', <DataMenu key="plain" />],
    ['in StrictMode', strict(<DataMenu />)],
  ])('%s: the component around each page mounts with the menu', (_, element) => {
    log = []
    renders = {}
    pageIds = DATA_PAGES
    const { steps, record } = transcript()
    const view = render(element)
    record('mount')
    // Every render of the mount, none left out.
    expect(renders).toMatchSnapshot()
    click('outer')
    record('push outer')
    click('nested')
    record('push nested')
    press('nested-input', 'Escape')
    record('Escape: closes the menu')
    view.unmount()
    record('unmount')
    expect(steps).toMatchSnapshot()
  })
})

describe('a page a component inside the popup mounts on its own', () => {
  it.each([
    ['plain', <DataMenu key="plain" withLatePage />],
    ['in StrictMode', strict(<DataMenu withLatePage />)],
  ])('%s: the data-first content sees it, and renders, in the commit that registers it', (_, element) => {
    log = []
    renders = {}
    pageIds = [...DATA_PAGES, 'late']
    const { steps, record } = transcript()
    const counts: Record<string, Record<string, number>> = {}
    const take = (step: string) => {
      record(step)
      counts[step] = renders
      renders = {}
    }
    const view = render(element)
    take('mount')
    click('Toggle the late page')
    take('the late page mounts')
    click('Toggle the late page')
    take('the late page goes')
    click('Toggle the late page')
    take('the late page mounts again')
    view.unmount()
    take('unmount')
    expect({ steps, counts }).toMatchSnapshot()
  })
})

describe('a page inside a boundary that hides and shows it again', () => {
  it('in a Suspense boundary that suspends again: what reads the pages sees every later change, after a reopen too', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    log = []
    renders = {}
    pageIds = [...DATA_PAGES, 'suspended', 'late']
    const { steps, record } = transcript()
    render(<BoundaryMenu around="suspense" />)
    record('mount')
    act(() => suspend())
    record('the boundary suspends again')
    await act(async () => {
      resume()
      await Promise.resolve()
      await new Promise((done) => setTimeout(done, 0))
    })
    record('it shows again')
    click('Toggle the late page')
    record('a late page mounts')
    click('Toggle the late page')
    record('it goes')
    click('Toggle the late page')
    record('it mounts again')
    act(() => setMenuOpen(false))
    await act(async () => {
      await new Promise((done) => setTimeout(done, 50))
    })
    record('the menu closes')
    act(() => setMenuOpen(true))
    record('the menu opens again')
    expect(steps).toMatchSnapshot()
  })

  it('in an Activity hidden and shown: what reads the pages sees every later change', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    log = []
    renders = {}
    pageIds = [...DATA_PAGES, 'kept', 'late']
    const { steps, record } = transcript()
    render(<BoundaryMenu around="activity" />)
    record('mount')
    act(() => setActivity('hidden'))
    record('hidden')
    act(() => setActivity('visible'))
    record('shown')
    click('Toggle the late page')
    record('a late page mounts')
    click('Toggle the late page')
    record('it goes')
    expect(steps).toMatchSnapshot()
  })
})

describe('subpages rendered on the server, in an inline root', () => {
  it('render what they rendered, and run no effect', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    log = []
    pageIds = JSX_PAGES
    const jsx = renderToString(
      <CommandMenu.Root inline>
        <JsxContent showFirstDup />
      </CommandMenu.Root>,
    )
    const jsxLog = log
    log = []
    pageIds = DATA_PAGES
    const data = renderToString(
      <CommandMenu.Root inline>
        <DataContent />
      </CommandMenu.Root>,
    )
    expect(jsx).toContain('root-input')
    expect(data).toContain('outer')
    expect({ jsx, jsxLog, data, dataLog: log }).toMatchSnapshot()
  })
})
