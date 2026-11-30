import { DirectionProvider } from '@base-ui/react/direction-provider'
import { Popover } from '@base-ui/react/popover'
import { act, render, screen } from '@testing-library/react'
import * as React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { backdrop, scrollLocked } from '../layer/test-helpers.js'
import { OverlayBackdrop } from './overlay-backdrop.js'
import { OverlayPopup } from './overlay-popup.js'
import { OverlayPortal } from './overlay-portal.js'
import { OverlayPositioner } from './overlay-positioner.js'
import { OverlayRoot } from './overlay-root.js'
import { OverlayTrigger } from './overlay-trigger.js'

// ============================================================================
// Our trigger's hover open (UI-773) against Base UI's `openOnHover` popover:
// the same page, the same mouse, the same script. Time is faked (`setTimeout`
// and `performance.now`, which Base UI's timers and safe polygon read, and
// our root's clock too), and the mouse is dispatched as Chromium does it
// (over, enter, out and leave as the element under it changes), so every
// sample is taken at a known time. Base UI's premise is asserted first,
// then ours must match it whole.
// ============================================================================

interface Scene {
  delay?: number
  closeDelay?: number
  modal?: boolean
  /**
   * A second trigger right after the first: one opening on hover (with its
   * own `delay`, else the first's), one on hover but disabled, or one only
   * pressed.
   */
  secondTrigger?: 'hover' | 'disabled' | 'press'
  secondDelay?: number
  side?: 'inline-start' | 'inline-end'
  rtl?: boolean
  keepMounted?: boolean
  /** The first trigger opens on hover only once `switchHoverOn` says. */
  hoverLater?: boolean
}

/** The first trigger's settings a script switches as it runs. */
interface Switches {
  hoverOn: boolean
  disabled: boolean
}

let changes: string[] = []
/** Switches the first trigger's settings as a script runs. */
let switchFirst: ((changes: Partial<Switches>) => void) | null = null
const switchHoverOn = () => switchFirst?.({ hoverOn: true })

/** Its popup: narrower beside its trigger, so it fits either side of it. */
const popupStyle = (scene: Scene) => ({
  width: scene.side ? 120 : 200,
  height: 100,
})

function Page(props: { scene: Scene; children: React.ReactNode }) {
  const { scene } = props
  const before = (
    <button type="button" data-testid="before">
      before
    </button>
  )
  // Taller than the viewport, so a scroll lock shows
  if (!scene.side) {
    return (
      <div style={{ padding: '200px 300px', height: 3000 }}>
        {before}
        {props.children}
      </div>
    )
  }
  // Its trigger in the middle of the page, room on both sides
  return (
    <div
      dir={scene.rtl ? 'rtl' : undefined}
      style={{ paddingTop: 200, height: 3000, textAlign: 'center' }}
    >
      <div>{before}</div>
      {props.children}
    </div>
  )
}

function onOpenChange(
  open: boolean,
  details: { reason: string; event?: Event },
) {
  changes.push(`${open} ${details.reason} ${details.event?.type}`)
}

/** The first trigger's settings, `switchFirst` switches them. */
function useSwitches(scene: Scene): Switches {
  const [switches, setSwitches] = React.useState<Switches>({
    hoverOn: !scene.hoverLater,
    disabled: false,
  })
  React.useEffect(() => {
    switchFirst = (changes) =>
      setSwitches((current) => ({ ...current, ...changes }))
    return () => {
      switchFirst = null
    }
  }, [])
  return switches
}

/** The second trigger's props, as both triggers take them. */
function secondProps(scene: Scene) {
  return {
    'data-testid': 'second',
    openOnHover: scene.secondTrigger !== 'press',
    disabled: scene.secondTrigger === 'disabled',
    delay: scene.secondDelay ?? scene.delay,
    children: 'second',
  }
}

function Base(props: { scene: Scene }) {
  const { scene } = props
  const { hoverOn, disabled } = useSwitches(scene)
  const popover = (
    <Popover.Root modal={scene.modal} onOpenChange={onOpenChange}>
      <Popover.Trigger
        data-testid="trigger"
        openOnHover={hoverOn}
        disabled={disabled}
        delay={scene.delay}
        closeDelay={scene.closeDelay}
      >
        trigger
      </Popover.Trigger>
      {scene.secondTrigger && <Popover.Trigger {...secondProps(scene)} />}
      <Popover.Portal keepMounted={scene.keepMounted}>
        <Popover.Backdrop data-testid="backdrop-part" />
        <Popover.Positioner side={scene.side} sideOffset={20}>
          <Popover.Popup data-testid="popup" style={popupStyle(scene)}>
            <button type="button">inside</button>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
  return (
    <Page scene={scene}>
      {scene.rtl ? (
        <DirectionProvider direction="rtl">{popover}</DirectionProvider>
      ) : (
        popover
      )}
    </Page>
  )
}

function Ours(props: { scene: Scene }) {
  const { scene } = props
  const { hoverOn, disabled } = useSwitches(scene)
  return (
    <Page scene={scene}>
      <OverlayRoot modal={scene.modal} onOpenChange={onOpenChange}>
        <OverlayTrigger
          data-testid="trigger"
          openOnHover={hoverOn}
          disabled={disabled}
          delay={scene.delay}
          closeDelay={scene.closeDelay}
        >
          trigger
        </OverlayTrigger>
        {scene.secondTrigger && <OverlayTrigger {...secondProps(scene)} />}
        <OverlayPortal keepMounted={scene.keepMounted}>
          <OverlayBackdrop data-testid="backdrop-part" />
          <OverlayPositioner
            side={scene.side}
            direction={scene.rtl ? 'rtl' : 'ltr'}
            sideOffset={20}
          >
            <OverlayPopup data-testid="popup" style={popupStyle(scene)}>
              <button type="button">inside</button>
            </OverlayPopup>
          </OverlayPositioner>
        </OverlayPortal>
      </OverlayRoot>
    </Page>
  )
}

// ---------------------------------------------------------------------------
// The mouse, as Chromium moves it
// ---------------------------------------------------------------------------

type Point = { x: number; y: number }

let under: Element | null = null
let last: Point = { x: 0, y: 0 }
let pointerType = 'mouse'

function fire(
  target: Element,
  type: string,
  point: Point,
  related: Element | null,
) {
  const init = {
    clientX: point.x,
    clientY: point.y,
    bubbles: !type.endsWith('enter') && !type.endsWith('leave'),
    cancelable: true,
    relatedTarget: related,
    pointerType,
    isPrimary: true,
    movementX: point.x - last.x,
    movementY: point.y - last.y,
  }
  target.dispatchEvent(
    type.startsWith('pointer')
      ? new PointerEvent(type, init)
      : new MouseEvent(type, init),
  )
}

const ancestry = (element: Element | null) => {
  const chain: Element[] = []
  for (let at = element; at; at = at.parentElement) chain.push(at)
  return chain
}

/** Moves the mouse to `point`: the boundary events, then the moves. */
function moveTo(point: Point) {
  const next = document.elementFromPoint(point.x, point.y)
  if (next !== under) {
    const from = ancestry(under?.isConnected ? under : null)
    const to = ancestry(next)
    const leaving = from.filter((element) => !to.includes(element))
    const entering = to.filter((element) => !from.includes(element)).reverse()
    if (under?.isConnected) {
      fire(under, 'pointerout', point, next)
      for (const element of leaving) fire(element, 'pointerleave', point, next)
    }
    if (next) {
      fire(next, 'pointerover', point, under)
      for (const element of entering) {
        fire(element, 'pointerenter', point, under)
      }
    }
    if (under?.isConnected) {
      fire(under, 'mouseout', point, next)
      for (const element of leaving) fire(element, 'mouseleave', point, next)
    }
    if (next) {
      fire(next, 'mouseover', point, under)
      for (const element of entering) fire(element, 'mouseenter', point, under)
    }
    under = next
  }
  if (next) {
    fire(next, 'pointermove', point, null)
    fire(next, 'mousemove', point, null)
  }
  last = point
}

/** Moves the mouse from where it is to `to` in `steps`, `ms` apart. */
function glide(to: Point, steps: number, ms: number) {
  const from = last
  for (let step = 1; step <= steps; step++) {
    vi.advanceTimersByTime(ms)
    moveTo({
      x: from.x + ((to.x - from.x) * step) / steps,
      y: from.y + ((to.y - from.y) * step) / steps,
    })
  }
}

/** A press and click of the mouse (or `pointerType`'s) where it is. */
function click(target: Element) {
  const point = last
  const init = {
    clientX: point.x,
    clientY: point.y,
    bubbles: true,
    cancelable: true,
    pointerType,
    isPrimary: true,
    detail: 1,
  }
  target.dispatchEvent(new PointerEvent('pointerdown', init))
  target.dispatchEvent(new MouseEvent('mousedown', init))
  ;(target as HTMLElement).focus()
  target.dispatchEvent(new PointerEvent('pointerup', init))
  target.dispatchEvent(new MouseEvent('mouseup', init))
  target.dispatchEvent(new PointerEvent('click', init))
}

// ---------------------------------------------------------------------------
// Scripts
// ---------------------------------------------------------------------------

const trigger = () => screen.getByTestId('trigger')
const rectOf = (element: Element) => element.getBoundingClientRect()
const popupElement = () => document.querySelector('[data-testid="popup"]')

/** A point on the trigger, `dx` from its centre. */
function onTrigger(dx = 0): Point {
  const rect = rectOf(trigger())
  return { x: rect.left + rect.width / 2 + dx, y: rect.top + rect.height / 2 }
}

function describeFocus(): string {
  const active = document.activeElement
  if (!active || active === document.body) return 'body'
  if (active === trigger()) return 'trigger'
  if (active === popupElement()) return 'popup'
  return active.textContent ?? active.tagName
}

function sample() {
  const popup = popupElement()
  const backdropPart = document.querySelector<HTMLElement>(
    '[data-testid="backdrop-part"]',
  )
  return {
    popup: popup
      ? popup.hasAttribute('data-open')
        ? 'open'
        : 'closed'
      : 'unmounted',
    instant: popup?.getAttribute('data-instant') ?? null,
    trigger: {
      'aria-expanded': trigger().getAttribute('aria-expanded'),
      'data-popup-open': trigger().getAttribute('data-popup-open'),
      'data-pressed': trigger().getAttribute('data-pressed'),
    },
    second: document
      .querySelector('[data-testid="second"]')
      ?.getAttribute('aria-expanded'),
    focus: describeFocus(),
    scrollLocked: scrollLocked(),
    // The modal popup's own backdrop (not the backdrop part), cut out
    // around the trigger it's open from
    backdrop: backdrop(
      document.querySelector('[aria-expanded="true"]') ?? trigger(),
    ),
    backdropPart: backdropPart
      ? getComputedStyle(backdropPart).pointerEvents
      : 'none',
  }
}

type Sample = ReturnType<typeof sample>
/** A step, and whether it's sampled (not while a timeout is pending). */
type Step = readonly [string, () => void, { sampled: false }?]

interface Script {
  readonly name: string
  readonly scene?: Scene
  readonly steps: readonly Step[]
  readonly premise: (base: Result) => void
}

interface Result {
  readonly samples: readonly (readonly [string, Sample])[]
  readonly changes: readonly string[]
}

const frames = () =>
  act(async () => {
    for (let i = 0; i < 3; i++) {
      await new Promise((resolve) => requestAnimationFrame(resolve))
    }
  })

async function run(
  Popover: React.ComponentType<{ scene: Scene }>,
  script: Script,
): Promise<Result> {
  changes = []
  under = null
  last = { x: 0, y: 0 }
  pointerType = 'mouse'
  const view = render(<Popover scene={script.scene ?? {}} />)
  await frames()
  const samples: [string, Sample][] = []
  for (const [name, step, options] of script.steps) {
    await act(async () => step())
    await frames()
    if (options?.sampled !== false) samples.push([name, sample()])
  }
  view.unmount()
  // What's left to undo once it's gone (Base UI's scroll lock's release
  // waits for a timeout)
  await act(async () => {
    vi.advanceTimersByTime(100)
  })
  await frames()
  return { samples, changes: [...changes] }
}

const at = (result: Result, name: string): Sample => {
  const found = result.samples.find(([step]) => step === name)
  if (!found) throw new Error(`no step ${name}`)
  return found[1]
}

/** The mouse comes in from the page's corner and rests on the trigger. */
const enterTrigger: Step = [
  'on the trigger',
  () => {
    moveTo({ x: 5, y: 5 })
    moveTo(onTrigger(-4))
    moveTo(onTrigger(-3))
  },
]

const wait = (name: string, ms: number): Step => [
  name,
  () => vi.advanceTimersByTime(ms),
]

/** Opened by a rest of its delay (100ms). */
const hoverOpen: Step[] = [enterTrigger, wait('rested', 110)]

/** The mouse leaves the trigger's top edge, away from the popup. */
const leaveAway: Step = [
  'left away',
  () => {
    const rect = rectOf(trigger())
    glide({ x: rect.left + rect.width / 2, y: rect.top - 30 }, 4, 5)
  },
]

/** A unit step from the trigger toward the popup, on the axis they're apart on. */
function towardPopup(): Point {
  const t = rectOf(trigger())
  const p = rectOf(popupElement() as Element)
  const dx = p.left + p.width / 2 - (t.left + t.width / 2)
  const dy = p.top + p.height / 2 - (t.top + t.height / 2)
  return Math.abs(dx) > Math.abs(dy)
    ? { x: Math.sign(dx), y: 0 }
    : { x: 0, y: Math.sign(dy) }
}

/** The mouse leaves the trigger on the side away from the popup. */
const leaveAwayFromPopup: Step = [
  'left away from the popup',
  () => {
    const toward = towardPopup()
    const centre = onTrigger()
    glide({ x: centre.x - toward.x * 80, y: centre.y - toward.y * 40 }, 4, 5)
  },
]

/** The mouse crosses from the trigger to the popup's centre. */
const crossToPopup: Step = [
  'crossed to the popup',
  () => {
    const p = rectOf(popupElement() as Element)
    glide({ x: p.left + p.width / 2, y: p.top + p.height / 2 }, 10, 5)
  },
]

/** The mouse leaves the popup on its side away from the trigger. */
const leavePopup: Step = [
  'left the popup',
  () => {
    const toward = towardPopup()
    const p = rectOf(popupElement() as Element)
    glide(
      {
        x: p.left + p.width / 2 + toward.x * (p.width / 2 + 60),
        y: p.top + p.height / 2 + toward.y * (p.height / 2 + 60),
      },
      4,
      5,
    )
  },
]

/** The two scripts on a popup beside its trigger, for `side` and `rtl`. */
function besideScripts(side: 'inline-start' | 'inline-end', rtl: boolean) {
  const scene: Scene = { delay: 100, side, rtl }
  const where = `on ${side}${rtl ? ' (rtl)' : ''}`
  return [
    {
      name: `${where}: closes as the mouse leaves the trigger away from the popup`,
      scene,
      steps: [...hoverOpen, leaveAwayFromPopup],
      premise: (base: Result) => {
        expect(at(base, 'rested').popup).toBe('open')
        expect(at(base, 'left away from the popup').popup).toBe('unmounted')
        expect(base.changes).toEqual([
          'true trigger-hover mousemove',
          'false trigger-hover mouseleave',
        ])
      },
    },
    {
      name: `${where}: stays open crossing to the popup, closes as the mouse leaves it`,
      scene,
      steps: [
        ...hoverOpen,
        crossToPopup,
        wait('a while on it', 500),
        leavePopup,
      ],
      premise: (base: Result) => {
        expect(at(base, 'a while on it').popup).toBe('open')
        expect(at(base, 'left the popup').popup).toBe('unmounted')
        expect(base.changes).toEqual([
          'true trigger-hover mousemove',
          'false trigger-hover mouseleave',
        ])
      },
    },
  ] satisfies Script[]
}

/** The mouse rests on the second trigger. */
const restOnSecond: Step = [
  'on the second trigger',
  () => {
    const second = rectOf(screen.getByTestId('second'))
    glide({ x: second.left + 8, y: second.top + second.height / 2 }, 2, 5)
    moveTo({ x: second.left + 9, y: second.top + second.height / 2 })
  },
]

const scripts: Script[] = [
  ...besideScripts('inline-start', false),
  ...besideScripts('inline-end', false),
  ...besideScripts('inline-start', true),
  ...besideScripts('inline-end', true),
  {
    name: 'its trigger disabled while a hover’s open lasts: leaving it and the popup leaves it open',
    scene: { delay: 100 },
    steps: [
      ...hoverOpen,
      ['disabled', () => switchFirst?.({ disabled: true })],
      crossToPopup,
      leavePopup,
      wait('a while', 500),
    ],
    premise: (base) => {
      expect(at(base, 'a while').popup).toBe('open')
      expect(base.changes).toEqual(['true trigger-hover mousemove'])
    },
  },
  {
    name: 'a disabled second trigger leaves the first’s hover close on',
    scene: { delay: 100, secondTrigger: 'disabled' },
    steps: [...hoverOpen, leaveAway],
    premise: (base) => {
      expect(at(base, 'rested').popup).toBe('open')
      expect(at(base, 'left away').popup).toBe('unmounted')
      expect(base.changes).toEqual([
        'true trigger-hover mousemove',
        'false trigger-hover mouseleave',
      ])
    },
  },
  {
    name: 'each trigger opens after its own delay',
    scene: { delay: 100, secondTrigger: 'hover', secondDelay: 800 },
    steps: [
      enterTrigger,
      wait('the first’s delay over', 150),
      leaveAway,
      wait('closed', 50),
      restOnSecond,
      wait('the first’s delay over again', 150),
      wait('the second’s delay over', 700),
    ],
    premise: (base) => {
      expect(at(base, 'the first’s delay over').popup).toBe('open')
      expect(at(base, 'closed').popup).toBe('unmounted')
      expect(at(base, 'the first’s delay over again').popup).toBe('unmounted')
      expect(at(base, 'the second’s delay over')).toMatchObject({
        popup: 'open',
        second: 'true',
      })
      expect(base.changes).toEqual([
        'true trigger-hover mousemove',
        'false trigger-hover mouseleave',
        'true trigger-hover mousemove',
      ])
    },
  },
  {
    name: 'a click on another trigger of a hover’s modal open makes it a click’s: focus moves in, the lock and the backdrop come on',
    scene: { delay: 100, modal: true, secondTrigger: 'press' },
    steps: [
      ...hoverOpen,
      [
        'second clicked',
        () => {
          const second = rectOf(screen.getByTestId('second'))
          glide({ x: second.left + 8, y: second.top + second.height / 2 }, 2, 5)
          click(screen.getByTestId('second'))
        },
        // Base UI's scroll lock waits for a timeout; ours doesn't
        { sampled: false },
      ],
      wait('a moment later', 10),
    ],
    premise: (base) => {
      expect(at(base, 'a moment later')).toMatchObject({
        popup: 'open',
        second: 'true',
        focus: 'inside',
        scrollLocked: true,
        backdrop: 'cutout',
      })
      expect(base.changes).toEqual([
        'true trigger-hover mousemove',
        'true trigger-press click',
      ])
    },
  },
  {
    name: 'kept mounted, its hover switched on later: entering the popup keeps it open, leaving it closes it',
    scene: { delay: 100, closeDelay: 150, keepMounted: true, hoverLater: true },
    steps: [
      ['hover switched on', switchHoverOn],
      ...hoverOpen,
      [
        'on the popup the long way round',
        () => {
          const t = rectOf(trigger())
          const p = rectOf(popupElement() as Element)
          // Up off the trigger, away from the popup: its close starts
          glide({ x: t.left + t.width / 2, y: t.top - 30 }, 2, 5)
          // Round the trigger, onto the popup
          glide({ x: p.left + 20, y: t.top - 30 }, 2, 5)
          glide({ x: p.left + 20, y: p.top + 30 }, 3, 5)
        },
      ],
      wait('past its close delay', 300),
      [
        'left the popup',
        () => {
          const p = rectOf(popupElement() as Element)
          glide({ x: p.left + 20, y: p.bottom + 60 }, 3, 5)
        },
      ],
      wait('past its close delay again', 300),
    ],
    premise: (base) => {
      expect(at(base, 'rested').popup).toBe('open')
      expect(at(base, 'past its close delay').popup).toBe('open')
      expect(at(base, 'past its close delay again').popup).toBe('closed')
      expect(base.changes).toEqual([
        'true trigger-hover mousemove',
        'false trigger-hover mouseleave',
      ])
    },
  },
  {
    name: 'opens once the mouse rests on it for its delay, with no focus move and no modal effects',
    scene: { delay: 100, modal: true },
    steps: [
      enterTrigger,
      wait('before its delay', 80),
      wait('after its delay', 30),
    ],
    premise: (base) => {
      expect(at(base, 'before its delay').popup).toBe('unmounted')
      expect(at(base, 'after its delay')).toMatchObject({
        popup: 'open',
        focus: 'body',
        scrollLocked: false,
        backdrop: 'none',
        backdropPart: 'none',
      })
      expect(base.changes).toEqual(['true trigger-hover mousemove'])
    },
  },
  {
    name: 'closes after its close delay as the mouse leaves away from the popup',
    scene: { delay: 100, closeDelay: 150 },
    steps: [
      ...hoverOpen,
      leaveAway,
      wait('before its close delay', 100),
      wait('after its close delay', 100),
    ],
    premise: (base) => {
      expect(at(base, 'before its close delay').popup).toBe('open')
      expect(at(base, 'after its close delay').popup).toBe('unmounted')
      expect(base.changes).toEqual([
        'true trigger-hover mousemove',
        'false trigger-hover mouseleave',
      ])
    },
  },
  {
    name: 're-entering the trigger cancels its close',
    scene: { delay: 100, closeDelay: 150 },
    steps: [
      ...hoverOpen,
      leaveAway,
      wait('left a while', 50),
      ['back on the trigger', () => glide(onTrigger(), 4, 5)],
      wait('past its close delay', 300),
    ],
    premise: (base) => {
      expect(at(base, 'past its close delay').popup).toBe('open')
      expect(base.changes).toEqual(['true trigger-hover mousemove'])
    },
  },
  {
    name: 'stays open as the mouse crosses diagonally to the popup’s far corner, and closes as it leaves the popup',
    scene: { delay: 100 },
    steps: [
      ...hoverOpen,
      [
        'crossed to the popup',
        () => {
          const from = rectOf(trigger())
          moveTo({ x: from.right - 4, y: from.bottom - 2 })
          const to = rectOf(popupElement() as Element)
          glide({ x: to.right - 10, y: to.top + 10 }, 10, 5)
        },
      ],
      wait('a while on it', 1000),
      [
        'left the popup',
        () => {
          const rect = rectOf(popupElement() as Element)
          glide({ x: rect.right + 60, y: rect.top + 10 }, 4, 5)
        },
      ],
    ],
    premise: (base) => {
      expect(at(base, 'crossed to the popup').popup).toBe('open')
      expect(at(base, 'a while on it').popup).toBe('open')
      expect(at(base, 'left the popup').popup).toBe('unmounted')
      expect(base.changes).toEqual([
        'true trigger-hover mousemove',
        'false trigger-hover mouseleave',
      ])
    },
  },
  {
    name: 'closes as the mouse leaves the safe polygon sideways',
    scene: { delay: 100 },
    steps: [
      ...hoverOpen,
      [
        'out sideways',
        () => {
          const rect = rectOf(trigger())
          moveTo({ x: rect.left + 4, y: rect.bottom - 2 })
          glide({ x: rect.left - 150, y: rect.bottom + 6 }, 6, 5)
        },
      ],
    ],
    premise: (base) => {
      expect(at(base, 'out sideways').popup).toBe('unmounted')
      expect(base.changes).toEqual([
        'true trigger-hover mousemove',
        'false trigger-hover mouseleave',
      ])
    },
  },
  {
    name: 'moving on to another trigger of the open popup opens it there at once',
    scene: { delay: 100, secondTrigger: 'hover' },
    steps: [
      ...hoverOpen,
      [
        'on the second trigger',
        () => {
          const second = rectOf(screen.getByTestId('second'))
          glide({ x: second.left + 6, y: second.top + second.height / 2 }, 4, 5)
        },
      ],
      wait('a while', 500),
    ],
    premise: (base) => {
      expect(at(base, 'on the second trigger')).toMatchObject({
        popup: 'open',
        second: 'true',
        trigger: { 'aria-expanded': 'false' },
      })
      expect(at(base, 'a while').popup).toBe('open')
      expect(base.changes).toEqual([
        'true trigger-hover mousemove',
        'true trigger-hover mouseenter',
      ])
    },
  },
  {
    name: 'a click soon after a hover’s open keeps it open, now with its modal effects; leaving then doesn’t close it',
    scene: { delay: 100, modal: true },
    steps: [
      ...hoverOpen,
      wait('a moment', 100),
      // Base UI's scroll lock waits for a timeout; ours doesn't
      ['clicked', () => click(trigger()), { sampled: false }],
      wait('a moment later', 10),
      leaveAway,
      wait('a while', 1000),
    ],
    premise: (base) => {
      expect(at(base, 'a moment later')).toMatchObject({
        popup: 'open',
        // Base UI's focus manager comes on, and moves focus in
        focus: 'inside',
        scrollLocked: true,
        backdrop: 'cutout',
        backdropPart: 'auto',
      })
      expect(at(base, 'a while').popup).toBe('open')
      expect(base.changes).toEqual([
        'true trigger-hover mousemove',
        'true trigger-press click',
      ])
    },
  },
  {
    name: 'focus leaving the trigger leaves a hover’s open alone',
    scene: { delay: 100 },
    steps: [
      ['trigger focused', () => trigger().focus()],
      ...hoverOpen,
      ['focus moved before it', () => screen.getByTestId('before').focus()],
      wait('a while', 500),
    ],
    premise: (base) => {
      expect(at(base, 'a while')).toMatchObject({
        popup: 'open',
        focus: 'before',
      })
      expect(base.changes).toEqual(['true trigger-hover mousemove'])
    },
  },
  {
    name: 'a click well after a hover’s open closes it',
    scene: { delay: 100 },
    steps: [
      ...hoverOpen,
      wait('a while', 600),
      ['clicked', () => click(trigger())],
    ],
    premise: (base) => {
      expect(at(base, 'clicked').popup).toBe('unmounted')
      expect(base.changes).toEqual([
        'true trigger-hover mousemove',
        'false trigger-press click',
      ])
    },
  },
  {
    name: 'a click’s open is a click’s: the mouse leaving leaves it open, the next click closes it',
    scene: { delay: 100 },
    steps: [
      [
        'clicked',
        () => {
          moveTo(onTrigger())
          click(trigger())
        },
      ],
      wait('resting', 200),
      leaveAway,
      wait('a while', 500),
      [
        'back and clicked',
        () => {
          glide(onTrigger(), 4, 5)
          click(trigger())
        },
      ],
    ],
    premise: (base) => {
      expect(at(base, 'a while').popup).toBe('open')
      expect(at(base, 'back and clicked').popup).toBe('unmounted')
      expect(base.changes).toEqual([
        'true trigger-press click',
        'false trigger-press click',
      ])
    },
  },
  {
    name: 'a keyboard’s open stays as the mouse comes and goes',
    scene: { delay: 100 },
    steps: [
      [
        'opened by the keyboard',
        () => {
          trigger().focus()
          trigger().dispatchEvent(
            new MouseEvent('click', { bubbles: true, detail: 0 }),
          )
        },
      ],
      ...hoverOpen,
      leaveAway,
      wait('a while', 500),
    ],
    premise: (base) => {
      expect(at(base, 'a while').popup).toBe('open')
      expect(base.changes).toEqual(['true trigger-press click'])
    },
  },
  {
    name: 'a touch doesn’t open it by hovering; its tap opens it as a press',
    scene: { delay: 100 },
    steps: [
      [
        'touched',
        () => {
          pointerType = 'touch'
          moveTo(onTrigger())
        },
      ],
      wait('rested', 300),
      ['tapped', () => click(trigger())],
      wait('a while', 600),
    ],
    premise: (base) => {
      expect(at(base, 'rested').popup).toBe('unmounted')
      expect(at(base, 'a while').popup).toBe('open')
      expect(base.changes).toEqual(['true trigger-press click'])
    },
  },
]

describe('our trigger’s hover open against Base UI’s', () => {
  beforeEach(() => {
    vi.useFakeTimers({
      toFake: ['setTimeout', 'clearTimeout', 'performance'],
    })
  })
  afterEach(() => {
    vi.runOnlyPendingTimers()
    vi.useRealTimers()
  })

  // Base UI renders a hover's change at once (`flushSync`)
  it('renders a hover’s open in the task its delay ends in', async () => {
    const opened: boolean[] = []
    for (const Popover of [Base, Ours]) {
      under = null
      pointerType = 'mouse'
      const view = render(<Popover scene={{ delay: 100 }} />)
      await frames()
      enterTrigger[1]()
      vi.advanceTimersByTime(110)
      opened.push(popupElement() !== null)
      await frames()
      view.unmount()
    }
    expect(opened).toEqual([true, true])
  })

  for (const script of scripts) {
    it(script.name, async () => {
      const base = await run(Base, script)
      script.premise(base)
      expect(await run(Ours, script)).toEqual(base)
    })
  }
})
