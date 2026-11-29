import { Popover } from '@base-ui/react/popover'
import { act, render, screen } from '@testing-library/react'
import * as React from 'react'
import { describe, expect, it } from 'vitest'
import { OverlayPortal } from './overlay-portal.js'
import {
  OverlayArrow,
  type OverlayPlacementProps,
  OverlayPositioner,
  type VirtualAnchor,
} from './overlay-positioner.js'
import {
  OverlayRoot,
  presenceAttributes,
  useOverlayRoot,
  usePopupOpenComplete,
} from './overlay-root.js'

// ============================================================================
// Our own popover portal, positioner and arrow (UI-771) against Base UI's
// `Popover.Portal`, `Popover.Positioner` and `Popover.Arrow`: the portal's
// element and where it goes, the positioner's attributes, styles, CSS
// variables and position, and the arrow's, for the same scene. Base UI's
// premise is asserted first (its sides, its `hidden`), then ours must
// match it whole.
// ============================================================================

const STYLES = `
  .exits { transition: opacity 300ms }
  .exits[data-ending-style] { opacity: 0 }
`

interface Scene {
  placement?: Omit<OverlayPlacementProps, 'anchor'>
  /** A point the popup is placed against instead of its trigger. */
  point?: { x: number; y: number }
  keepMounted?: boolean
  arrow?: boolean
  /** The popup's class: `exits` animates its exit, 300ms. */
  className?: string
  /** Portals into the page's `container` element. */
  container?: boolean
  /** A second popover inside the popup, opened by its own trigger. */
  nested?: boolean
  /** A second trigger for the same popup. */
  secondTrigger?: boolean
  /** Where the (first) trigger sits, and its width. */
  triggerAt?: { left: number; top: number }
  triggerWidth?: number
  /** No trigger at all: nothing to place it against yet. */
  noTrigger?: boolean
  /** The point given as a function returning a virtual element. */
  anchorFunction?: boolean
  /** Told each time the function `anchor` is called. */
  onAnchorCall?: () => void
  /** The consumer's `style` on the positioner. */
  positionerStyle?: React.CSSProperties
  /** The positioner rendered through a `render` function. */
  renderFunction?: boolean
  /** An input in the popup that focuses itself as it mounts. */
  autoFocus?: boolean
  /** A page taller than the viewport, scrolled to its top. */
  tallPage?: boolean
}

/** The positioner's style as a `render` function receives it. */
let rendered: React.CSSProperties | undefined

function renderPositioner(props: React.HTMLAttributes<HTMLElement>) {
  rendered = props.style
  return <div {...props} />
}

/** The positioner as the popup's mounting commit has it. */
let mounting: unknown

/** Samples the positioner in the commit the popup mounts in. */
function MountProbe(props: { name: string }) {
  const { name } = props
  React.useLayoutEffect(() => {
    if (mounting === undefined) mounting = sample(name)
  }, [name])
  return null
}

/** The popup's content: a self-focusing input, or its name. */
function Content(props: { scene: Scene; name: string }) {
  return (
    <>
      <MountProbe name={props.name} />
      {props.scene.autoFocus ? (
        // biome-ignore lint/a11y/noAutofocus: the input focusing itself as it mounts is the case under test
        <input aria-label="search" autoFocus />
      ) : (
        'popup'
      )}
    </>
  )
}

function anchorOf(scene: Scene) {
  if (!scene.point) return undefined
  const virtual = virtualAt(scene.point)
  return scene.anchorFunction
    ? () => {
        scene.onAnchorCall?.()
        return virtual
      }
    : virtual
}

let container: React.RefObject<HTMLDivElement | null> = { current: null }

function virtualAt(point: { x: number; y: number }): VirtualAnchor {
  const rect = new DOMRect(point.x, point.y, 0, 0)
  return { getBoundingClientRect: () => rect }
}

const POPUP_STYLE = { width: 160, height: 80 }

function triggerStyle(scene: Scene): React.CSSProperties {
  const at = scene.triggerAt ?? { left: 120, top: 200 }
  return {
    position: 'fixed',
    ...at,
    width: scene.triggerWidth ?? 60,
    height: 24,
    padding: 0,
    border: 0,
  }
}

function BasePopover(props: { scene: Scene; name?: string }) {
  const { scene } = props
  const name = props.name ?? ''
  return (
    <Popover.Root>
      {!scene.noTrigger && (
        <Popover.Trigger
          data-testid={`${name}base-trigger`}
          style={triggerStyle(scene)}
        >
          {name}trigger
        </Popover.Trigger>
      )}
      {scene.secondTrigger && (
        <Popover.Trigger
          style={{
            position: 'fixed',
            left: 260,
            top: 300,
            width: 60,
            height: 24,
          }}
        >
          second
        </Popover.Trigger>
      )}
      <Popover.Portal
        keepMounted={scene.keepMounted}
        container={scene.container ? container : undefined}
      >
        <Popover.Positioner
          data-testid={`${name}base-positioner`}
          anchor={anchorOf(scene)}
          style={scene.positionerStyle}
          render={scene.renderFunction ? renderPositioner : undefined}
          {...scene.placement}
          align={
            scene.placement?.align === 'list-start'
              ? 'start'
              : scene.placement?.align
          }
        >
          <Popover.Popup
            data-testid={`${name}base-popup`}
            className={scene.className}
            style={POPUP_STYLE}
          >
            {scene.arrow && <Popover.Arrow data-testid="base-arrow" />}
            {scene.nested && !name ? (
              <BasePopover
                scene={{ triggerAt: { left: 0, top: 0 } }}
                name="nested-"
              />
            ) : (
              <Content scene={scene} name={name} />
            )}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}

/** A trigger on our root: its press opens it from there, as Base UI's. */
function Trigger(props: {
  style: React.CSSProperties
  testId?: string
  children: React.ReactNode
}) {
  const root = useOverlayRoot()
  return (
    <button
      type="button"
      // The popup's only trigger is its trigger, as Base UI's root takes it
      ref={(element) => {
        if (element && !root.state.triggerElement) {
          root.setTriggerElement(element)
        }
      }}
      data-testid={props.testId}
      style={props.style}
      onClick={(event) => {
        const self = event.currentTarget
        // Another trigger of an open popup takes it over
        if (root.state.open && root.state.triggerElement !== self) {
          root.setTriggerElement(self)
          return
        }
        root.setTriggerElement(self)
        root.requestOpenChange(
          !root.state.open,
          'trigger-press',
          event.nativeEvent,
          self,
        )
      }}
    >
      {props.children}
    </button>
  )
}

function Popup(props: { className?: string; children: React.ReactNode }) {
  const root = useOverlayRoot()
  const open = root.useState('open')
  const transitionStatus = root.useState('transitionStatus')
  const instant = root.useState('instant')
  usePopupOpenComplete(root)
  const attributes = presenceAttributes({ open, transitionStatus, instant })
  return (
    <div
      ref={root.setPopupElement}
      data-testid={`${React.useContext(NameContext)}layer-popup`}
      className={props.className}
      {...attributes}
      style={{ ...POPUP_STYLE, ...attributes.style }}
    >
      {props.children}
    </div>
  )
}

const NameContext = React.createContext('')

function Harness(props: { scene: Scene; name?: string }) {
  const { scene } = props
  const name = props.name ?? ''
  const point = anchorOf(scene)
  return (
    <NameContext.Provider value={name}>
      <OverlayRoot>
        {!scene.noTrigger && (
          <Trigger testId={`${name}layer-trigger`} style={triggerStyle(scene)}>
            {name}trigger
          </Trigger>
        )}
        {scene.secondTrigger && (
          <Trigger
            style={{
              position: 'fixed',
              left: 260,
              top: 300,
              width: 60,
              height: 24,
            }}
          >
            second
          </Trigger>
        )}
        <OverlayPortal
          keepMounted={scene.keepMounted}
          container={scene.container ? container : undefined}
        >
          <OverlayPositioner
            data-testid={`${name}layer-positioner`}
            anchor={point}
            style={scene.positionerStyle}
            render={scene.renderFunction ? renderPositioner : undefined}
            {...scene.placement}
          >
            <Popup className={scene.className}>
              {scene.arrow && <OverlayArrow data-testid="layer-arrow" />}
              {scene.nested && !name ? (
                <Harness
                  scene={{ triggerAt: { left: 0, top: 0 } }}
                  name="nested-"
                />
              ) : (
                <Content scene={scene} name={name} />
              )}
            </Popup>
          </OverlayPositioner>
        </OverlayPortal>
      </OverlayRoot>
    </NameContext.Provider>
  )
}

const round = (value: number) => Math.round(value * 2) / 2

/** Where an element's portal goes: the page's body, the container, a portal. */
function portalPlace(portal: Element | null): string {
  const parent = portal?.parentElement
  if (!portal || !parent) return 'none'
  if (parent === document.body) return 'body'
  if (parent.getAttribute('data-testid') === 'container') return 'container'
  if (
    parent.hasAttribute('data-base-ui-portal') ||
    parent.hasAttribute('data-layer-portal')
  ) {
    return 'portal'
  }
  return parent.tagName
}

function sample(name = '') {
  const positioner = document.querySelector<HTMLElement>(
    `[data-testid="${name}base-positioner"], [data-testid="${name}layer-positioner"]`,
  )
  if (!positioner) return 'unmounted'
  const style = positioner.style
  const rect = positioner.getBoundingClientRect()
  const portal = positioner.parentElement
  const arrow = positioner.querySelector<HTMLElement>('[data-testid$="-arrow"]')
  const attributes = (element: Element, names: string[]) =>
    Object.fromEntries(
      names
        .filter((attribute) => element.hasAttribute(attribute))
        .map((attribute) => [attribute, element.getAttribute(attribute)]),
    )
  return {
    attributes: attributes(positioner, [
      'role',
      'hidden',
      'data-open',
      'data-closed',
      'data-side',
      'data-align',
      'data-anchor-hidden',
      'data-instant',
    ]),
    style: {
      position: style.position,
      left: style.left,
      top: style.top,
      opacity: style.opacity,
      transformed: style.transform !== '',
      pointerEvents: style.pointerEvents,
      transition: style.transition,
      availableWidth: style.getPropertyValue('--available-width'),
      availableHeight: style.getPropertyValue('--available-height'),
      anchorWidth: style.getPropertyValue('--anchor-width'),
      anchorHeight: style.getPropertyValue('--anchor-height'),
      transformOrigin: style.getPropertyValue('--transform-origin'),
      positionerWidth: style.getPropertyValue('--positioner-width'),
      positionerHeight: style.getPropertyValue('--positioner-height'),
    },
    rect: positioner.hidden
      ? 'hidden'
      : { left: round(rect.left), top: round(rect.top) },
    portal: {
      marked:
        !!portal &&
        (portal.hasAttribute('data-base-ui-portal') ||
          portal.hasAttribute('data-layer-portal')),
      id: !!portal?.id,
      place: portalPlace(portal),
    },
    arrow: arrow
      ? {
          ...attributes(arrow, [
            'aria-hidden',
            'data-open',
            'data-closed',
            'data-side',
            'data-align',
            'data-uncentered',
          ]),
          position: arrow.style.position,
          top: arrow.style.top,
          left: arrow.style.left,
        }
      : null,
  }
}

const press = (name = '') =>
  act(() => {
    screen.getByText(`${name}trigger`).click()
  })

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

type Step = [string, () => PromiseLike<unknown>, 'at once'?]

interface Script {
  name: string
  scene: Scene
  steps: Step[]
  /** What Base UI's samples must show, to test what the script says. */
  premise: (
    samples: Array<[string, ReturnType<typeof sample>]>,
    outcome: Outcome,
  ) => void
  /** Which popup's positioner it samples: `nested-` for the inner one. */
  of?: string
}

/** The positioner's style as a `render` function got it last, its parts. */
function renderedStyle() {
  if (!rendered) return null
  const style = rendered as Record<string, unknown>
  return {
    position: style.position,
    left: style.left,
    top: style.top,
    opacity: style.opacity,
    transformed: typeof style.transform === 'string',
    availableWidth: style['--available-width'],
  }
}

interface Outcome {
  samples: Array<[string, ReturnType<typeof sample>]>
  /** The positioner in the commit the popup mounted in, before any effect of its own. */
  mounting: unknown
  /** What a `render` function got last. */
  rendered: ReturnType<typeof renderedStyle>
  scrollY: number
}

async function outcome(
  script: Script,
  popover: React.ReactNode,
): Promise<Outcome> {
  container = { current: null }
  mounting = undefined
  rendered = undefined
  window.scrollTo(0, 0)
  const view = render(
    <>
      <style>{STYLES}</style>
      <div ref={container} data-testid="container" />
      {popover}
      {script.scene.tallPage && <div style={{ height: 4000 }}>page</div>}
    </>,
  )
  const samples: Array<[string, ReturnType<typeof sample>]> = [
    ['rendered', sample(script.of)],
  ]
  for (const [name, step, when] of script.steps) {
    const done = step()
    if (when === 'at once') samples.push([name, sample(script.of)])
    await done
    if (when !== 'at once') samples.push([name, sample(script.of)])
  }
  const result = {
    samples,
    mounting,
    rendered: renderedStyle(),
    scrollY: window.scrollY,
  }
  view.unmount()
  window.scrollTo(0, 0)
  return result
}

const opened: Step[] = [
  ['pressed', () => press(), 'at once'],
  ['placed', () => frames(3)],
]

const attributesAt = (
  samples: Array<[string, ReturnType<typeof sample>]>,
  step: string,
) => {
  const found = samples.find(([name]) => name === step)?.[1]
  return typeof found === 'object' ? found.attributes : found
}

const scripts: Script[] = [
  {
    name: 'below its trigger, centred: its transitions off as it enters, its CSS variables, its portal in the body',
    scene: {},
    steps: opened,
    premise: (samples) => {
      // Opened from the keyboard (`click()`): its transitions skipped
      expect(attributesAt(samples, 'placed')).toEqual({
        role: 'presentation',
        'data-open': '',
        'data-side': 'bottom',
        'data-align': 'center',
        'data-instant': 'click',
      })
    },
  },
  {
    name: 'above it, at its start, offset',
    scene: {
      placement: { side: 'top', align: 'start', sideOffset: 8, alignOffset: 4 },
    },
    steps: opened,
    premise: (samples) => {
      expect(attributesAt(samples, 'placed')).toMatchObject({
        'data-side': 'top',
        'data-align': 'start',
      })
    },
  },
  {
    name: 'placed `fixed`, on its inline-end side',
    scene: { placement: { positionMethod: 'fixed', side: 'inline-end' } },
    steps: opened,
    premise: (samples) => {
      expect(attributesAt(samples, 'placed')).toMatchObject({
        'data-side': 'inline-end',
      })
    },
  },
  {
    name: 'against a point, not its trigger',
    scene: { point: { x: 40, y: 320 } },
    steps: opened,
    premise: (samples) => {
      expect(attributesAt(samples, 'placed')).toMatchObject({
        'data-side': 'bottom',
      })
    },
  },
  {
    name: 'an input focusing itself as it mounts: the page doesn’t scroll (it’s unplaced from its first render)',
    scene: {
      autoFocus: true,
      tallPage: true,
      triggerAt: { left: 120, top: 20 },
    },
    steps: opened,
    premise: (samples, base) => {
      expect(attributesAt(samples, 'placed')).toMatchObject({
        'data-open': '',
      })
      expect(base.scrollY).toBe(0)
      expect(base.mounting).toMatchObject({
        style: { position: 'fixed', opacity: '0', availableWidth: '100vw' },
      })
    },
  },
  {
    name: 'the consumer’s style wins over its position, and a `render` function gets both',
    scene: {
      positionerStyle: { opacity: 0.5, position: 'relative', left: 12 },
      renderFunction: true,
    },
    steps: opened,
    premise: (samples, base) => {
      const placed = samples.at(-1)?.[1]
      expect(typeof placed === 'object' && placed.style).toMatchObject({
        position: 'relative',
        left: '12px',
        opacity: '0.5',
        transformed: true,
      })
      expect(base.rendered).toEqual({
        position: 'relative',
        left: 12,
        top: 0,
        opacity: 0.5,
        transformed: true,
        availableWidth: '100vw',
      })
    },
  },
  {
    name: 'kept mounted with nothing to place it against yet: hidden, unplaced',
    scene: { keepMounted: true, noTrigger: true },
    steps: [['a frame on', () => frames(2)]],
    premise: (samples, base) => {
      for (const kept of [samples[0]?.[1], base.mounting]) {
        expect(typeof kept === 'object' && kept?.style).toMatchObject({
          position: 'fixed',
          opacity: '0',
          availableWidth: '100vw',
        })
      }
    },
  },
  {
    name: 'against a function returning a virtual element',
    scene: { point: { x: 40, y: 320 }, anchorFunction: true },
    steps: opened,
    premise: (samples) => {
      expect(attributesAt(samples, 'placed')).toMatchObject({
        'data-side': 'bottom',
      })
    },
  },
  {
    name: 'its trigger out of view: the anchor hidden',
    scene: { triggerAt: { left: 120, top: -200 } },
    steps: opened,
    premise: (samples) => {
      expect(attributesAt(samples, 'placed')).toMatchObject({
        'data-anchor-hidden': '',
      })
    },
  },
  {
    name: 'with an arrow, centred on its trigger',
    scene: { arrow: true },
    steps: opened,
    premise: (samples) => {
      const placed = samples.at(-1)?.[1]
      expect(typeof placed === 'object' && placed.arrow).toMatchObject({
        'data-side': 'bottom',
        position: 'absolute',
      })
    },
  },
  {
    name: 'with an arrow it can’t centre: its trigger at the page’s edge',
    scene: { arrow: true, triggerAt: { left: 0, top: 200 }, triggerWidth: 4 },
    steps: opened,
    premise: (samples) => {
      const placed = samples.at(-1)?.[1]
      expect(typeof placed === 'object' && placed.arrow).toMatchObject({
        'data-uncentered': '',
      })
    },
  },
  {
    name: 'exiting: closed, with no pointer events, until it unmounts',
    scene: { className: 'exits' },
    steps: [
      ...opened,
      ['pressed again', () => press(), 'at once'],
      ['exiting', () => frames(2)],
      ['exited', () => wait(450)],
    ],
    premise: (samples) => {
      expect(attributesAt(samples, 'exiting')).toMatchObject({
        'data-closed': '',
      })
      expect(samples.at(-1)?.[1]).toBe('unmounted')
    },
  },
  {
    name: 'kept mounted: hidden while closed, before it opens and after it closes',
    scene: { keepMounted: true },
    steps: [
      ...opened,
      ['pressed again', () => press(), 'at once'],
      ['closed', () => frames(3)],
    ],
    premise: (samples) => {
      expect(attributesAt(samples, 'rendered')).toMatchObject({ hidden: '' })
      expect(attributesAt(samples, 'closed')).toMatchObject({ hidden: '' })
    },
  },
  {
    name: 'portaled into the container given',
    scene: { container: true },
    steps: opened,
    premise: (samples) => {
      const placed = samples.at(-1)?.[1]
      expect(typeof placed === 'object' && placed.portal.place).toBe(
        'container',
      )
    },
  },
  {
    name: 'a popover inside its popup portals inside its portal',
    scene: { nested: true },
    of: 'nested-',
    steps: [
      ...opened,
      ['nested pressed', () => press('nested-'), 'at once'],
      ['nested placed', () => frames(3)],
    ],
    premise: (samples) => {
      const placed = samples.at(-1)?.[1]
      expect(typeof placed === 'object' && placed.portal.place).toBe('portal')
    },
  },
  {
    name: 'taken over by another trigger while open: placed against it, then `trigger-change`',
    scene: { secondTrigger: true },
    steps: [
      ...opened,
      [
        'second pressed',
        () => act(() => screen.getByText('second').click()),
        'at once',
      ],
      ['moved', () => frames(3)],
    ],
    premise: (samples) => {
      expect(attributesAt(samples, 'moved')).toMatchObject({
        'data-instant': 'trigger-change',
      })
    },
  },
]

describe('our portal, positioner and arrow against Base UI’s Popover', () => {
  for (const script of scripts) {
    it(script.name, async () => {
      const base = await outcome(script, <BasePopover scene={script.scene} />)
      script.premise(base.samples, base)
      expect(await outcome(script, <Harness scene={script.scene} />)).toEqual(
        base,
      )
    })
  }
})

describe('our positioner’s own: `list-start`', () => {
  it('aligns at its start, moved by its list’s offset, and says so', async () => {
    const place = async (scene: Scene) => {
      container = { current: null }
      const view = render(<Harness scene={scene} />)
      await press()
      await frames(3)
      const result = sample()
      view.unmount()
      return result
    }
    const start = await place({ placement: { side: 'right', align: 'start' } })
    const listStart = await place({
      placement: { side: 'right', align: 'list-start', listStartOffset: -12 },
    })

    expect(typeof listStart === 'object' && listStart.attributes).toMatchObject(
      {
        'data-side': 'right',
        'data-align': 'list-start',
      },
    )
    expect(
      typeof listStart === 'object' &&
        typeof start === 'object' &&
        listStart.rect !== 'hidden' &&
        start.rect !== 'hidden' &&
        listStart.rect.top - start.rect.top,
    ).toBe(-12)
  })
})

describe('our positioner’s own: its options', () => {
  it('re-rendered with inline objects and a new offset function, it doesn’t place again; the next pass uses the new function', async () => {
    let passes = 0
    let latestOffset = 0
    function Page(props: { offset: number }) {
      return (
        <OverlayRoot>
          <Trigger testId="layer-trigger" style={triggerStyle({})}>
            trigger
          </Trigger>
          <OverlayPortal>
            <OverlayPositioner
              data-testid="layer-positioner"
              collisionAvoidance={{ side: 'flip', align: 'shift' }}
              collisionPadding={{ top: 4, bottom: 4 }}
              sideOffset={() => {
                passes += 1
                latestOffset = props.offset
                return props.offset
              }}
            >
              <Popup>popup</Popup>
            </OverlayPositioner>
          </OverlayPortal>
        </OverlayRoot>
      )
    }
    const view = render(<Page offset={4} />)
    await press()
    await frames(3)
    const placed = passes
    expect(placed).toBeGreaterThan(0)

    view.rerender(<Page offset={4} />)
    view.rerender(<Page offset={8} />)
    await frames(3)
    expect(passes).toBe(placed)

    // A pass for another reason (the page resized) reads the latest one
    await act(async () => {
      window.dispatchEvent(new Event('resize'))
    })
    await frames(2)
    expect(passes).toBeGreaterThan(placed)
    expect(latestOffset).toBe(8)
    view.unmount()
  })

  it('places again when its padding goes from the default to `{}`', async () => {
    function Page(props: { padding?: { top?: number } }) {
      return (
        <OverlayRoot>
          {/* At the page's left edge: the popup, centred, shifts in */}
          <Trigger
            testId="layer-trigger"
            style={triggerStyle({ triggerAt: { left: 0, top: 200 } })}
          >
            trigger
          </Trigger>
          <OverlayPortal>
            <OverlayPositioner
              data-testid="layer-positioner"
              collisionPadding={props.padding}
            >
              <Popup>popup</Popup>
            </OverlayPositioner>
          </OverlayPortal>
        </OverlayRoot>
      )
    }
    const left = () =>
      round(screen.getByTestId('layer-positioner').getBoundingClientRect().left)
    const view = render(<Page />)
    await press()
    await frames(3)
    // Base UI's default padding, 5
    expect(left()).toBe(5)

    view.rerender(<Page padding={{}} />)
    await frames(3)
    expect(left()).toBe(0)
    view.unmount()
  })
})

describe('a function `anchor` on a positioner kept mounted', () => {
  it('is called only while it’s mounted, as Base UI’s', async () => {
    const calls = async (popover: (scene: Scene) => React.ReactNode) => {
      let count = 0
      const scene: Scene = {
        keepMounted: true,
        point: { x: 40, y: 320 },
        anchorFunction: true,
        onAnchorCall: () => {
          count += 1
        },
      }
      container = { current: null }
      const view = render(popover(scene))
      await frames(2)
      const closed = count
      await press()
      await frames(3)
      const opened = count
      await press()
      await frames(3)
      const reclosed = count
      view.unmount()
      return { closed, opened, reclosed }
    }
    const base = await calls((scene) => <BasePopover scene={scene} />)
    // Not while closed, before it opens or after it closes
    expect(base.closed).toBe(0)
    expect(base.opened).toBeGreaterThan(0)
    expect(base.reclosed).toBe(base.opened)

    expect(await calls((scene) => <Harness scene={scene} />)).toEqual(base)
  })
})

describe('our arrow', () => {
  it('doesn’t render again for a pass that only moves the popup', async () => {
    let arrowRenders = 0
    const renderArrow = (props: React.HTMLAttributes<HTMLElement>) => {
      arrowRenders += 1
      return <div {...props} />
    }
    container = { current: null }
    window.scrollTo(0, 0)
    const view = render(
      <>
        <OverlayRoot>
          <Trigger testId="layer-trigger" style={triggerStyle({})}>
            trigger
          </Trigger>
          <OverlayPortal>
            <OverlayPositioner data-testid="layer-positioner">
              <Popup>
                <OverlayArrow render={renderArrow} />
                popup
              </Popup>
            </OverlayPositioner>
          </OverlayPortal>
        </OverlayRoot>
        <div style={{ height: 4000 }}>page</div>
      </>,
    )
    await press()
    await frames(3)
    const positioner = screen.getByTestId('layer-positioner')
    const placedAt = positioner.style.transform
    const rendersPlaced = arrowRenders

    // The trigger is `fixed`: scrolled, the (absolute) popup moves with it
    await act(async () => {
      window.scrollTo(0, 100)
    })
    await frames(3)
    expect(positioner.style.transform).not.toBe(placedAt)
    expect(arrowRenders).toBe(rendersPlaced)
    view.unmount()
    window.scrollTo(0, 0)
  })
})
