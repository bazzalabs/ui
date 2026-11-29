import { Popover } from '@base-ui/react/popover'
import { act, render, screen } from '@testing-library/react'
import * as React from 'react'
import { createPortal } from 'react-dom'
import { describe, expect, it } from 'vitest'
import {
  type OverlayOpenChangeDetails,
  OverlayRoot,
  type OverlayRootActions,
  presenceAttributes,
  useOverlayRoot,
  usePopupOpenComplete,
} from './overlay-root.js'

// ============================================================================
// Our own popover root's presence (UI-699) against Base UI's Popover: the
// popup's attributes frame by frame as it opens and closes, with and
// without animations, kept mounted, reopened while exiting, its actions,
// the transitions it skips, and when it reports its opens and closes done.
// Base UI's result is asserted first, then ours, for the same script.
// ============================================================================

const STYLES = `
  .enters { transition: opacity 300ms }
  .enters[data-starting-style] { opacity: 0 }
  .exits { transition: opacity 300ms }
  .exits[data-ending-style] { opacity: 0 }
`

interface PopupProps {
  keepMounted?: boolean
  /**
   * What the popup is told to become while open (`swap`): another element
   * from its `render`, or a remount (a new `key`).
   */
  swap?: 'render' | 'key'
  /** Its class: `enters` or `exits` animates that way, 300ms. */
  className?: string
  /** Cancels every open change asked for. */
  cancel?: boolean
}

/** What the script records: each open change asked for, each completion. */
interface Log {
  changes: string[]
  completes: boolean[]
}

let log: Log = { changes: [], completes: [] }
let actions: React.RefObject<OverlayRootActions | null> = { current: null }
let baseActions: React.RefObject<Popover.Root.Actions | null> = {
  current: null,
}

function onOpenChange(
  open: boolean,
  details: OverlayOpenChangeDetails | Popover.Root.ChangeEventDetails,
) {
  log.changes.push(`${open} ${details.reason}`)
}

/** Tells the popup to become another element, or remount. */
let swap = () => {}

function BasePopover(props: PopupProps) {
  const [version, setVersion] = React.useState(0)
  swap = () => setVersion((value) => value + 1)
  return (
    <Popover.Root
      actionsRef={baseActions}
      onOpenChange={(open, details) => {
        onOpenChange(open, details)
        if (props.cancel) details.cancel()
      }}
      onOpenChangeComplete={(open) => log.completes.push(open)}
    >
      <Popover.Trigger data-testid="base-trigger">trigger</Popover.Trigger>
      <Popover.Portal keepMounted={props.keepMounted}>
        <Popover.Positioner data-testid="base-positioner">
          <Popover.Popup
            key={props.swap === 'key' ? version : undefined}
            data-testid="base-popup"
            className={props.className}
            render={
              props.swap === 'render' && version % 2 === 1 ? (
                <section />
              ) : undefined
            }
          >
            popup
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}

/** A trigger on our root: its press toggles it, as Base UI's trigger. */
function Trigger() {
  const root = useOverlayRoot()
  return (
    <button
      type="button"
      data-testid="layer-trigger"
      onClick={(event) =>
        root.requestOpenChange(
          !root.state.open,
          'trigger-press',
          event.nativeEvent,
          event.currentTarget,
        )
      }
    >
      trigger
    </button>
  )
}

/**
 * A popup on our root, portaled, in a positioner hidden while it's not
 * mounted (kept mounted), as Base UI's; Escape on the page closes it, as
 * Base UI's dismissal does.
 */
function Popup(props: PopupProps) {
  const root = useOverlayRoot()
  const open = root.useState('open')
  const mounted = root.useState('mounted')
  const [version, setVersion] = React.useState(0)
  swap = () => setVersion((value) => value + 1)
  React.useEffect(() => {
    if (!open) return undefined
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        root.requestOpenChange(false, 'escape-key', event)
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [open, root])
  if (!mounted && !props.keepMounted) return null
  return createPortal(
    <div data-testid="layer-positioner" hidden={!mounted}>
      <PopupElement
        key={props.swap === 'key' ? version : undefined}
        className={props.className}
        as={props.swap === 'render' && version % 2 === 1 ? 'section' : 'div'}
      />
    </div>,
    document.body,
  )
}

/** The popup part: its element, its attributes, its open completion. */
function PopupElement(props: { className?: string; as: 'div' | 'section' }) {
  const root = useOverlayRoot()
  const open = root.useState('open')
  const transitionStatus = root.useState('transitionStatus')
  const instant = root.useState('instant')
  usePopupOpenComplete(root)
  const Element = props.as
  return (
    <Element
      ref={root.setPopupElement}
      data-testid="layer-popup"
      className={props.className}
      {...presenceAttributes({ open, transitionStatus, instant })}
    >
      popup
    </Element>
  )
}

function Harness(props: PopupProps) {
  return (
    <OverlayRoot
      actionsRef={actions}
      onOpenChange={(open, details) => {
        onOpenChange(open, details)
        if (props.cancel) details.cancel()
      }}
      onOpenChangeComplete={(open) => log.completes.push(open)}
    >
      <Trigger />
      <Popup {...props} />
    </OverlayRoot>
  )
}

/** The popup as the script sees it at a step. */
function sample(): [string, boolean[]] {
  const popup = document.querySelector<HTMLElement>('[data-testid$="-popup"]')
  const positioner = document.querySelector<HTMLElement>(
    '[data-testid$="-positioner"]',
  )
  return [
    popup
      ? [
          popup.hasAttribute('data-open') ? 'open' : '',
          popup.hasAttribute('data-closed') ? 'closed' : '',
          popup.hasAttribute('data-starting-style') ? 'starting' : '',
          popup.hasAttribute('data-ending-style') ? 'ending' : '',
          popup.getAttribute('data-instant')
            ? `instant=${popup.getAttribute('data-instant')}`
            : '',
          popup.style.transition === 'none' ? 'no-transition' : '',
          positioner?.hidden ? 'hidden' : '',
        ]
          .filter(Boolean)
          .join(' ')
      : 'unmounted',
    [...log.completes],
  ]
}

const trigger = () => screen.getByText('trigger')

/** A press with the pointer (a click that counts one). */
const press = () =>
  act(() => {
    trigger().dispatchEvent(
      new PointerEvent('click', {
        bubbles: true,
        cancelable: true,
        detail: 1,
        pointerType: 'mouse',
      }),
    )
  })

/** A press from the keyboard (a click with no count). */
const keyPress = () =>
  act(() => {
    trigger().click()
  })

const pressEscape = () =>
  act(() => {
    document.body.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
    )
  })

/** `count` frames, each with the tasks after it. */
const frames = (count = 1) =>
  act(async () => {
    for (let index = 0; index < count; index++) {
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => resolve()),
      )
      await new Promise<void>((resolve) => setTimeout(resolve, 0))
    }
  })

const wait = (ms: number) =>
  act(() => new Promise<void>((resolve) => setTimeout(resolve, ms)))

/**
 * A step, and when it's sampled: an action (a press, Escape, an action
 * ref's call) at once, its render committed, before a frame can pass; a
 * wait once it's over.
 */
type Step = [string, () => PromiseLike<unknown>, 'at once'?]

interface Script {
  name: string
  popup?: PopupProps
  steps: Step[]
  /**
   * Base UI's: the popup at each step (its attributes, or `unmounted`), the
   * completions reported by then, and the open changes asked for.
   */
  expected: {
    samples: Array<[string, string, boolean[]]>
    changes: string[]
  }
}

/** Runs `script` on `popup`, sampling after each step. */
async function outcome(script: Script, popup: React.ReactNode) {
  log = { changes: [], completes: [] }
  actions = { current: null }
  baseActions = { current: null }
  const view = render(
    <>
      <style>{STYLES}</style>
      {popup}
    </>,
  )
  const samples: Array<[string, string, boolean[]]> = [
    ['rendered', ...sample()],
  ]
  for (const [name, step, when] of script.steps) {
    const done = step()
    if (when === 'at once') samples.push([name, ...sample()])
    await done
    if (when !== 'at once') samples.push([name, ...sample()])
  }
  const changes = log.changes
  view.unmount()
  return { samples, changes }
}

const scripts: Script[] = [
  {
    name: 'opens starting for a frame, its transitions off, and reports it done; closes ending, unmounts a frame later',
    steps: [
      ['pressed', press, 'at once'],
      ['a frame on', () => frames(1)],
      ['two frames on', () => frames(1)],
      ['pressed again', press, 'at once'],
      ['a frame on', () => frames(1)],
      ['two frames on', () => frames(1)],
    ],
    expected: {
      samples: [
        ['rendered', 'unmounted', []],
        ['pressed', 'open starting no-transition', []],
        ['a frame on', 'open', [true]],
        ['two frames on', 'open', [true]],
        ['pressed again', 'closed ending', [true]],
        ['a frame on', 'unmounted', [true, false]],
        ['two frames on', 'unmounted', [true, false]],
      ],
      changes: ['true trigger-press', 'false trigger-press'],
    },
  },
  {
    name: 'stays mounted, ending, while its exit animates, and reports it done after',
    popup: { className: 'exits' },
    steps: [
      ['pressed', press, 'at once'],
      ['opened', () => frames(2)],
      ['pressed again', press, 'at once'],
      ['two frames on', () => frames(2)],
      ['exited', () => wait(450)],
    ],
    expected: {
      samples: [
        ['rendered', 'unmounted', []],
        ['pressed', 'open starting no-transition', []],
        ['opened', 'open', [true]],
        ['pressed again', 'closed ending', [true]],
        ['two frames on', 'closed ending', [true]],
        ['exited', 'unmounted', [true, false]],
      ],
      changes: ['true trigger-press', 'false trigger-press'],
    },
  },
  {
    name: 'reports its open done once its enter animation ends',
    popup: { className: 'enters' },
    steps: [
      ['pressed', press, 'at once'],
      ['two frames on', () => frames(2)],
      ['entered', () => wait(450)],
    ],
    expected: {
      samples: [
        ['rendered', 'unmounted', []],
        ['pressed', 'open starting no-transition', []],
        ['two frames on', 'open', []],
        ['entered', 'open', [true]],
      ],
      changes: ['true trigger-press'],
    },
  },
  {
    name: 'kept mounted: in the page closed, hidden, before it opens and after it closes',
    popup: { keepMounted: true },
    steps: [
      ['pressed', press, 'at once'],
      ['opened', () => frames(2)],
      ['pressed again', press, 'at once'],
      ['closed', () => frames(2)],
    ],
    expected: {
      samples: [
        ['rendered', 'closed hidden', []],
        ['pressed', 'open starting no-transition', []],
        ['opened', 'open', [true]],
        ['pressed again', 'closed ending', [true]],
        ['closed', 'closed hidden', [true, false]],
      ],
      changes: ['true trigger-press', 'false trigger-press'],
    },
  },
  {
    name: 'reopened while it exits: open, its ending style gone a frame later, no starting style',
    popup: { className: 'exits' },
    steps: [
      ['pressed', press, 'at once'],
      ['opened', () => frames(2)],
      ['pressed again', press, 'at once'],
      ['exiting', () => wait(100)],
      ['pressed again', press, 'at once'],
      ['a frame on', () => frames(1)],
      ['two frames on', () => frames(1)],
      ['done', () => wait(450)],
    ],
    expected: {
      samples: [
        ['rendered', 'unmounted', []],
        ['pressed', 'open starting no-transition', []],
        ['opened', 'open', [true]],
        ['pressed again', 'closed ending', [true]],
        ['exiting', 'closed ending', [true]],
        ['pressed again', 'open ending', [true]],
        ['a frame on', 'open', [true]],
        ['two frames on', 'open', [true]],
        ['done', 'open', [true, true]],
      ],
      changes: [
        'true trigger-press',
        'false trigger-press',
        'true trigger-press',
      ],
    },
  },
  {
    name: 'skips transitions for a press from the keyboard, then for Escape',
    steps: [
      ['key pressed', keyPress, 'at once'],
      ['opened', () => frames(2)],
      ['Escape', pressEscape, 'at once'],
      ['closed', () => frames(2)],
      ['pressed', press, 'at once'],
      ['opened', () => frames(2)],
    ],
    expected: {
      samples: [
        ['rendered', 'unmounted', []],
        ['key pressed', 'open starting instant=click no-transition', []],
        ['opened', 'open instant=click', [true]],
        ['Escape', 'closed ending instant=dismiss', [true]],
        ['closed', 'unmounted', [true, false]],
        ['pressed', 'open starting no-transition', [true, false]],
        ['opened', 'open', [true, false, true]],
      ],
      changes: ['true trigger-press', 'false escape-key', 'true trigger-press'],
    },
  },
  {
    name: 'its actions: close asks to close; unmount cuts its exit short, reporting it done',
    popup: { className: 'exits' },
    steps: [
      ['pressed', press, 'at once'],
      ['opened', () => frames(2)],
      [
        'closed by its actions',
        () =>
          act(() => {
            ;(actions.current ?? baseActions.current)?.close()
          }),
        'at once',
      ],
      ['a frame on', () => frames(1)],
      [
        'unmounted by its actions',
        () =>
          act(() => {
            ;(actions.current ?? baseActions.current)?.unmount()
          }),
        'at once',
      ],
      ['a frame on', () => frames(1)],
    ],
    expected: {
      samples: [
        ['rendered', 'unmounted', []],
        ['pressed', 'open starting no-transition', []],
        ['opened', 'open', [true]],
        ['closed by its actions', 'closed ending', [true]],
        ['a frame on', 'closed ending', [true]],
        ['unmounted by its actions', 'unmounted', [true, false]],
        ['a frame on', 'unmounted', [true, false]],
      ],
      changes: ['true trigger-press', 'false imperative-action'],
    },
  },
  ...(['render', 'key'] as const).map(
    (how): Script => ({
      name:
        how === 'render'
          ? 'its popup element swapped while open (its render): the open reported done once'
          : 'its popup remounted while open (a new key): the open reported done again',
      popup: { swap: how },
      steps: [
        ['pressed', press, 'at once'],
        ['opened', () => frames(3)],
        ['swapped', () => act(() => swap()), 'at once'],
        ['three frames on', () => frames(3)],
      ],
      expected: {
        samples: [
          ['rendered', 'unmounted', []],
          ['pressed', 'open starting no-transition', []],
          ['opened', 'open', [true]],
          ['swapped', 'open', [true]],
          ['three frames on', 'open', how === 'render' ? [true] : [true, true]],
        ],
        changes: ['true trigger-press'],
      },
    }),
  ),
  {
    name: 'an open change canceled changes nothing',
    popup: { cancel: true },
    steps: [
      ['key pressed', keyPress, 'at once'],
      ['a frame on', () => frames(2)],
    ],
    expected: {
      samples: [
        ['rendered', 'unmounted', []],
        ['key pressed', 'unmounted', []],
        ['a frame on', 'unmounted', []],
      ],
      changes: ['true trigger-press'],
    },
  },
]

describe('our root’s presence against Base UI’s Popover', () => {
  for (const script of scripts) {
    it(script.name, async () => {
      expect(await outcome(script, <BasePopover {...script.popup} />)).toEqual(
        script.expected,
      )
      expect(await outcome(script, <Harness {...script.popup} />)).toEqual(
        script.expected,
      )
    })
  }
})
