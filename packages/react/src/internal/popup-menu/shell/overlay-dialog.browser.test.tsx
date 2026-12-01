import { Dialog } from '@base-ui/react/dialog'
import { Popover } from '@base-ui/react/popover'
import { act, render, screen } from '@testing-library/react'
import * as React from 'react'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import {
  backdrop,
  hiddenElements,
  markedElements,
  scrollLocked,
} from '../layer/test-helpers.js'
import {
  OverlayDialogBackdrop,
  OverlayDialogPopup,
  OverlayDialogPortal,
  OverlayDialogRoot,
  OverlayDialogTrigger,
} from './overlay-dialog.js'
import { OverlayPopup } from './overlay-popup.js'
import { OverlayPortal } from './overlay-portal.js'
import { OverlayPositioner } from './overlay-positioner.js'
import { OverlayRoot } from './overlay-root.js'
import { OverlayTrigger } from './overlay-trigger.js'

// ============================================================================
// Our own dialog, end to end (UI-700): `OverlayDialogRoot` with its layer,
// `OverlayDialogTrigger`, `OverlayDialogPortal`, `OverlayDialogBackdrop` and
// `OverlayDialogPopup`, against Base UI's `Dialog` for the same page and the
// same script: what's open, where focus is, the trigger's and the popup's
// attributes, the backdrops, the scroll lock, the marks and what's hidden,
// the keys that reach the page, and the open changes asked for. Base UI's
// premise is asserted first (what the script is about), then ours must
// match it whole.
// ============================================================================

const STYLES = `
  .exits { transition: opacity 1000ms }
  .exits[data-ending-style] { opacity: 0 }
`

interface Scene {
  modal?: boolean | 'trap-focus'
  /** Its `open` is the page's (`setOpen`), which each change it asks for sets. */
  controlled?: boolean
  defaultOpen?: boolean
  noTrigger?: boolean
  disabled?: boolean
  initialFocus?: 'second' | false | 'record'
  finalFocus?: 'after' | false | 'record'
  /** `onOpenChange` cancels every change. */
  cancel?: boolean
  /** The popup's class: `exits` animates its exit, 1s. */
  className?: string
  keepMounted?: boolean
  /** The consumer's backdrop part. */
  backdropPart?: boolean
  /**
   * A dialog inside the popup: opened by its own trigger, or open as it
   * mounts; modal or not; with a backdrop part, rendered when nested or not.
   */
  nested?: {
    open?: boolean
    modal?: boolean | 'trap-focus'
    backdropPart?: 'default' | 'forceRender'
    /** A dialog in it in turn, open as it mounts. */
    deeper?: boolean
    /**
     * A second dialog nested beside it: closed, with a trigger of its own,
     * or open as it mounts.
     */
    sibling?: 'closed' | 'open'
    /** It and its sibling controlled by the page (`setOpenOf`). */
    controlled?: boolean
  }
  /**
   * Another dialog on the page, not nested in it, open as it mounts after
   * it (so on top of it): modal or not, with a backdrop part or not.
   */
  other?: { modal?: boolean | 'trap-focus'; backdropPart?: boolean }
  /** A popover inside the popup, opened by its own trigger. */
  popover?: boolean
  /** The keys that reach the page's document are noted. */
  keyLog?: boolean
  /** Each open change notes the type of the event that made it. */
  eventTypes?: boolean
  /** A button in the popup that takes itself off the page as it's pressed. */
  removable?: boolean
}

const changes: string[] = []
let second: React.RefObject<HTMLButtonElement | null> = { current: null }
let after: React.RefObject<HTMLButtonElement | null> = { current: null }
let setOpen: (open: boolean) => void = () => {}
/** Each controlled dialog's page `open`, by its name. */
const setOpenOf: Record<string, (open: boolean) => void> = {}

const POPUP_STYLE = {
  position: 'fixed',
  top: 120,
  left: 220,
  width: 220,
} as const

const focusTargets = (scene: Scene) => ({
  initialFocus:
    scene.initialFocus === 'second'
      ? second
      : scene.initialFocus === 'record'
        ? (openType: string) => {
            changes.push(`initial focus ${openType}`)
            return true
          }
        : scene.initialFocus,
  finalFocus:
    scene.finalFocus === 'after'
      ? after
      : scene.finalFocus === 'record'
        ? (closeType: string) => {
            changes.push(`final focus ${closeType}`)
            return true
          }
        : scene.finalFocus,
})

function useRootProps(scene: Scene, name: string) {
  const [open, setOwnOpen] = React.useState(false)
  if (!name) setOpen = setOwnOpen
  setOpenOf[name] = setOwnOpen
  return {
    modal: scene.modal,
    defaultOpen: scene.defaultOpen,
    open: scene.controlled ? open : undefined,
    onOpenChange: (
      next: boolean,
      details: {
        reason: string
        event?: Event | undefined
        cancel: () => void
        isCanceled: boolean
      },
    ) => {
      const type = scene.eventTypes ? ` ${details.event?.type}` : ''
      changes.push(`${name}${next} ${details.reason}${type}`)
      if (scene.cancel) details.cancel()
      if (scene.controlled && !details.isCanceled) setOwnOpen(next)
    },
  }
}

/** The other dialog on the page: open as it mounts, with no trigger. */
function otherScene(other: NonNullable<Scene['other']>): Scene {
  return {
    defaultOpen: true,
    noTrigger: true,
    modal: other.modal,
    backdropPart: other.backdropPart,
  }
}

function nestedScene(scene: Scene): Scene | null {
  if (!scene.nested) return null
  return {
    modal: scene.nested.modal,
    defaultOpen: scene.nested.open,
    noTrigger: scene.nested.open,
    backdropPart: scene.nested.backdropPart !== undefined,
    nested: scene.nested.deeper ? { open: true } : undefined,
    controlled: scene.nested.controlled,
  }
}

function Buttons(props: { name: string; removable?: boolean | undefined }) {
  const { name } = props
  const [shown, setShown] = React.useState(true)
  return (
    <>
      <button type="button">{name}first</button>
      <button type="button" ref={name ? undefined : second}>
        {name}second
      </button>
      {props.removable && shown && (
        <button type="button" onClick={() => setShown(false)}>
          removed
        </button>
      )}
    </>
  )
}

function BaseDialog(props: { scene: Scene; name?: string; force?: boolean }) {
  const { scene } = props
  const name = props.name ?? ''
  if (!name && scene.other) {
    return (
      <>
        <BaseDialog scene={{ ...scene, other: undefined }} name=" " />
        <BaseDialog scene={otherScene(scene.other)} name="other-" />
      </>
    )
  }
  return <BaseDialogRoot {...props} />
}

function BaseDialogRoot(props: {
  scene: Scene
  name?: string
  force?: boolean
}) {
  const { scene } = props
  const name = (props.name ?? '').trim()
  const root = useRootProps(scene, name)
  const inner = nestedScene(scene)
  return (
    <Dialog.Root {...root}>
      {!scene.noTrigger && (
        <Dialog.Trigger
          data-testid={`${name}base-trigger`}
          disabled={scene.disabled}
        >
          {name}trigger
        </Dialog.Trigger>
      )}
      <Dialog.Portal keepMounted={scene.keepMounted}>
        {scene.backdropPart && (
          <Dialog.Backdrop
            data-testid={`${name}base-backdrop-part`}
            forceRender={props.force}
            className={scene.className}
            style={{ position: 'fixed', inset: 0 }}
          />
        )}
        <Dialog.Popup
          data-testid={`${name}base-popup`}
          className={scene.className}
          style={POPUP_STYLE}
          {...(name ? {} : focusTargets(scene))}
        >
          <Buttons name={name} removable={scene.removable} />
          {inner && (
            <BaseDialog
              scene={inner}
              name={`${name}nested-`}
              force={scene.nested?.backdropPart === 'forceRender'}
            />
          )}
          {inner && scene.nested?.sibling && (
            <BaseDialog
              scene={{
                modal: scene.nested.modal,
                defaultOpen: scene.nested.sibling === 'open',
                noTrigger: scene.nested.sibling === 'open',
                controlled: scene.nested.controlled,
              }}
              name={`${name}sibling-`}
            />
          )}
          {scene.popover && (
            <Popover.Root
              onOpenChange={(open, details) =>
                changes.push(`popover-${open} ${details.reason}`)
              }
            >
              <Popover.Trigger data-testid="popover-trigger">
                popover trigger
              </Popover.Trigger>
              <Popover.Portal>
                <Popover.Positioner>
                  <Popover.Popup data-testid="popover-popup">
                    <button type="button">popover first</button>
                  </Popover.Popup>
                </Popover.Positioner>
              </Popover.Portal>
            </Popover.Root>
          )}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

function OurDialog(props: { scene: Scene; name?: string; force?: boolean }) {
  const { scene } = props
  const name = props.name ?? ''
  if (!name && scene.other) {
    return (
      <>
        <OurDialog scene={{ ...scene, other: undefined }} name=" " />
        <OurDialog scene={otherScene(scene.other)} name="other-" />
      </>
    )
  }
  return <OurDialogRoot {...props} />
}

function OurDialogRoot(props: {
  scene: Scene
  name?: string
  force?: boolean
}) {
  const { scene } = props
  const name = (props.name ?? '').trim()
  const root = useRootProps(scene, name)
  const inner = nestedScene(scene)
  return (
    <OverlayDialogRoot {...root}>
      {!scene.noTrigger && (
        <OverlayDialogTrigger
          data-testid={`${name}layer-trigger`}
          disabled={scene.disabled}
        >
          {name}trigger
        </OverlayDialogTrigger>
      )}
      <OverlayDialogPortal keepMounted={scene.keepMounted}>
        {scene.backdropPart && (
          <OverlayDialogBackdrop
            data-testid={`${name}layer-backdrop-part`}
            forceRender={props.force}
            className={scene.className}
            style={{ position: 'fixed', inset: 0 }}
          />
        )}
        <OverlayDialogPopup
          data-testid={`${name}layer-popup`}
          className={scene.className}
          style={POPUP_STYLE}
          {...(name ? {} : focusTargets(scene))}
        >
          <Buttons name={name} removable={scene.removable} />
          {inner && (
            <OurDialog
              scene={inner}
              name={`${name}nested-`}
              force={scene.nested?.backdropPart === 'forceRender'}
            />
          )}
          {inner && scene.nested?.sibling && (
            <OurDialog
              scene={{
                modal: scene.nested.modal,
                defaultOpen: scene.nested.sibling === 'open',
                noTrigger: scene.nested.sibling === 'open',
                controlled: scene.nested.controlled,
              }}
              name={`${name}sibling-`}
            />
          )}
          {scene.popover && (
            <OverlayRoot
              onOpenChange={(open, details) =>
                changes.push(`popover-${open} ${details.reason}`)
              }
            >
              <OverlayTrigger data-testid="popover-trigger">
                popover trigger
              </OverlayTrigger>
              <OverlayPortal>
                <OverlayPositioner>
                  <OverlayPopup data-testid="popover-popup">
                    <button type="button">popover first</button>
                  </OverlayPopup>
                </OverlayPositioner>
              </OverlayPortal>
            </OverlayRoot>
          )}
        </OverlayDialogPopup>
      </OverlayDialogPortal>
    </OverlayDialogRoot>
  )
}

/** What the focused element is: its test id (its library's prefix aside), or its text. */
function focused(): string {
  const active = document.activeElement
  if (!active || active === document.body) return 'body'
  if (
    active.hasAttribute('data-base-ui-focus-guard') ||
    active.hasAttribute('data-layer-focus-guard')
  ) {
    return 'guard'
  }
  const id = active.getAttribute('data-testid')
  if (id) return id.replace(/(base|layer)-/, '')
  return active.textContent ?? active.tagName
}

const attributes = (element: Element | null, names: string[]) =>
  element
    ? Object.fromEntries(
        names
          .filter((name) => element.hasAttribute(name))
          .map((name) => [name, element.getAttribute(name)]),
      )
    : null

/**
 * The page around the dialog, as its container has it: its buttons, the
 * focus guards (`guard`) and the span owning the popup's portal for
 * assistive tech (`owns portal`).
 */
function layout(popup: Element | null): string[] {
  const app = document.querySelector('[data-testid="app"]')
  if (!app) return []
  const portal = popup?.closest('[data-base-ui-portal], [data-layer-portal]')
  return [...app.children]
    .filter((child) => child.tagName !== 'STYLE')
    .map((child) => {
      if (
        child.hasAttribute('data-base-ui-focus-guard') ||
        child.hasAttribute('data-layer-focus-guard')
      ) {
        return `guard ${child.getAttribute('tabindex')}`
      }
      const owns = child.getAttribute('aria-owns')
      if (owns !== null) {
        return owns === portal?.id ? 'owns portal' : 'owns other'
      }
      const id = child.getAttribute('data-testid')
      return id ? id.replace(/(base|layer)-/, '') : (child.textContent ?? '')
    })
}

/** The consumer's backdrop part, as Base UI's: its attributes and styles. */
function backdropPart(name: string) {
  const element = document.querySelector<HTMLElement>(
    `[data-testid="${name}base-backdrop-part"], [data-testid="${name}layer-backdrop-part"]`,
  )
  if (!element) return null
  return {
    ...attributes(element, [
      'role',
      'hidden',
      'data-open',
      'data-closed',
      'data-starting-style',
      'data-ending-style',
    ]),
    userSelect: element.style.userSelect,
    inPortal:
      element.parentElement?.matches(
        '[data-base-ui-portal], [data-layer-portal]',
      ) ?? false,
  }
}

/**
 * The modal backdrop the portal renders: first in its portal, as Base UI's
 * internal one, with its attributes.
 */
function modalBackdrop(popup: Element | null) {
  const portal = popup?.closest('[data-base-ui-portal], [data-layer-portal]')
  const first = portal?.firstElementChild as HTMLElement | null | undefined
  if (first?.getAttribute('role') !== 'presentation') return null
  if (first.hasAttribute('data-testid')) return null
  return {
    ...attributes(first, ['inert', 'data-base-ui-inert', 'aria-hidden']),
    position: getComputedStyle(first).position,
    inset: first.style.inset,
    clipPath: first.style.clipPath,
  }
}

function sample(name = '') {
  const trigger = document.querySelector<HTMLElement>(
    `[data-testid="${name}base-trigger"], [data-testid="${name}layer-trigger"]`,
  )
  const popup = document.querySelector<HTMLElement>(
    `[data-testid="${name}base-popup"], [data-testid="${name}layer-popup"]`,
  )
  const controls = trigger?.getAttribute('aria-controls')
  return {
    page: layout(popup),
    focus: focused(),
    trigger: trigger && {
      ...attributes(trigger, [
        'type',
        'tabindex',
        'disabled',
        'aria-haspopup',
        'aria-expanded',
        'data-popup-open',
        'data-pressed',
        'data-disabled',
      ]),
      id: !!trigger.id,
      controls: controls ? (controls === popup?.id ? 'popup' : 'other') : null,
    },
    popup: popup
      ? {
          ...attributes(popup, [
            'role',
            'tabindex',
            'hidden',
            'data-open',
            'data-closed',
            'data-nested',
            'data-nested-dialog-open',
            'data-instant',
            'data-starting-style',
            'data-ending-style',
          ]),
          id: !!popup.id,
          nestedDialogs: popup.style.getPropertyValue('--nested-dialogs'),
          transition: popup.style.transition,
          inPortal:
            popup.parentElement?.matches(
              '[data-base-ui-portal], [data-layer-portal]',
            ) ?? false,
        }
      : 'unmounted',
    modalBackdrop: modalBackdrop(popup),
    backdropPart: backdropPart(name),
    backdrops: backdrop(null),
    scrollLocked: scrollLocked(),
    marked: markedElements().map(withoutLibrary),
    hidden: hiddenElements(document, { guards: false }).map(withoutLibrary),
  }
}

/** An element's name without its library's prefix (`nested-base-popup`). */
const withoutLibrary = (name: string) => name.replace(/(base|layer)-/, '')

type Sample = ReturnType<typeof sample>

interface Outcome {
  samples: Array<[string, Sample]>
  changes: string[]
}

const trigger = (name = '') =>
  document.querySelector<HTMLElement>(
    `[data-testid="${name}base-trigger"], [data-testid="${name}layer-trigger"]`,
  ) as HTMLElement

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

const settle = () => frames(3)
const click = async (element: Element) => {
  // Where the element is, whatever covers it (a modal backdrop)
  await userEvent.click(element, { force: true })
  await settle()
}
const keys = async (text: string) => {
  await userEvent.keyboard(text)
  await settle()
}
const focus = (element: HTMLElement) =>
  act(() => {
    element.focus()
  })
/** A press on an empty spot of the page, under a modal backdrop or not. */
const pressCorner = async () => {
  await userEvent.click(document.body, { position: { x: 20, y: 400 } })
  await settle()
}

/** A mouse's primary press going down on `element`, and its release. */
function mouse(element: Element, phase: 'down' | 'up') {
  const init = { bubbles: true, cancelable: true, button: 0, composed: true }
  if (phase === 'down') {
    element.dispatchEvent(
      new PointerEvent('pointerdown', {
        ...init,
        pointerType: 'mouse',
        isPrimary: true,
        buttons: 1,
      }),
    )
    element.dispatchEvent(new MouseEvent('mousedown', { ...init, buttons: 1 }))
    return
  }
  element.dispatchEvent(
    new PointerEvent('pointerup', {
      ...init,
      pointerType: 'mouse',
      isPrimary: true,
    }),
  )
  element.dispatchEvent(new MouseEvent('mouseup', init))
  element.dispatchEvent(
    new PointerEvent('click', { ...init, pointerType: 'mouse', detail: 1 }),
  )
}

/** The element on the page at the empty spot `pressCorner` presses. */
const atCorner = () => document.elementFromPoint(20, 400) as Element

/** A touch's tap on `element`, as a phone's browser dispatches it. */
function tap(element: Element, phase: 'start' | 'end') {
  const rect = element.getBoundingClientRect()
  const point = new Touch({
    identifier: 1,
    target: element,
    clientX: rect.left + 2,
    clientY: rect.top + 2,
  })
  const pointer = { pointerType: 'touch', bubbles: true, isPrimary: true }
  if (phase === 'start') {
    element.dispatchEvent(
      new PointerEvent('pointerdown', { ...pointer, button: 0 }),
    )
    element.dispatchEvent(
      new TouchEvent('touchstart', {
        bubbles: true,
        touches: [point],
        targetTouches: [point],
        changedTouches: [point],
      }),
    )
    return
  }
  element.dispatchEvent(new PointerEvent('pointerup', pointer))
  element.dispatchEvent(
    new TouchEvent('touchend', {
      bubbles: true,
      touches: [],
      targetTouches: [],
      changedTouches: [point],
    }),
  )
  element.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
  element.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }))
  element.dispatchEvent(
    new PointerEvent('click', { ...pointer, cancelable: true, detail: 1 }),
  )
}

/** The keys that reach the page's document, while a scene notes them. */
function noteKeys(event: KeyboardEvent) {
  changes.push(`page ${event.key}`)
}

type Step = [string, () => unknown]

interface Script {
  name: string
  scene?: Scene
  steps: Step[]
  /** What Base UI's outcome must show, to test what the script says. */
  premise: (outcome: Outcome) => void
  /** Which dialog it samples: `nested-` for the inner one. */
  of?: string
  /**
   * Our open changes where only their order is known apart from Base UI's:
   * the same changes, ours in this order (each says why).
   */
  oursInOrder?: string[]
  /**
   * What ours samples apart from Base UI's at a step, as it follows from
   * `oursInOrder` (each says why): the popup's fields patched (`undefined`
   * leaves one out).
   */
  oursFlips?: Array<[step: string, popup: Record<string, string | undefined>]>
}

/** Base UI's samples with what ours shows apart at each step (`oursFlips`). */
function flipped(script: Script, base: Outcome): Outcome['samples'] {
  return base.samples.map(([step, sampled]) => {
    const flip = script.oursFlips?.find(([at]) => at === step)
    if (!flip || typeof sampled.popup !== 'object') return [step, sampled]
    const popup: Record<string, unknown> = { ...sampled.popup, ...flip[1] }
    for (const [key, value] of Object.entries(flip[1])) {
      if (value === undefined) delete popup[key]
    }
    return [step, { ...sampled, popup: popup as Sample['popup'] }]
  })
}

async function outcome(script: Script, dialog: React.ReactNode) {
  changes.length = 0
  second = { current: null }
  after = { current: null }
  window.scrollTo(0, 0)
  const scene = script.scene ?? {}
  if (scene.keyLog) document.addEventListener('keydown', noteKeys)
  const view = render(
    <div data-testid="app">
      <style>{STYLES}</style>
      <button type="button">before</button>
      {dialog}
      <button type="button" ref={after}>
        after
      </button>
    </div>,
  )
  await settle()
  const samples: Array<[string, Sample]> = [['rendered', sample(script.of)]]
  for (const [name, step] of script.steps) {
    await step()
    samples.push([name, sample(script.of)])
  }
  view.unmount()
  // Its container too: the marks of the next run read the page's elements
  view.container.remove()
  document.removeEventListener('keydown', noteKeys)
  await settle()
  return { samples, changes: [...changes] }
}

const at = (result: Outcome, step: string): Sample => {
  const found = result.samples.find(([name]) => name === step)?.[1]
  if (!found) throw new Error(`no step ${step}`)
  return found
}

const opened: Step = ['clicked', () => click(trigger())]

const scripts: Script[] = [
  {
    name: 'opened by a click, modal: focus on its first element, the page under an uncut backdrop, hidden, marked, its scroll locked',
    steps: [opened],
    premise: (base) => {
      expect(at(base, 'clicked')).toMatchObject({
        focus: 'first',
        trigger: { 'aria-expanded': 'true', 'data-popup-open': '' },
        popup: { role: 'dialog', 'data-open': '', inPortal: true },
        modalBackdrop: { position: 'fixed' },
        scrollLocked: true,
      })
      expect(at(base, 'clicked').hidden).not.toEqual([])
      expect(base.changes).toEqual(['true trigger-press'])
    },
  },
  {
    name: 'opened with Enter on its trigger: focus on its first element',
    steps: [
      ['focused', () => focus(trigger())],
      ['Enter', () => keys('{Enter}')],
    ],
    premise: (base) => {
      expect(at(base, 'Enter').focus).toBe('first')
    },
  },
  {
    name: 'Escape: closed, focus back on its trigger, the page as it was',
    steps: [opened, ['Escape', () => keys('{Escape}')]],
    premise: (base) => {
      expect(at(base, 'Escape')).toMatchObject({
        focus: 'trigger',
        popup: 'unmounted',
        scrollLocked: false,
        marked: [],
        hidden: [],
      })
      expect(base.changes).toEqual(['true trigger-press', 'false escape-key'])
    },
  },
  {
    name: 'a press on the page under the modal backdrop: closed (an outside press)',
    steps: [opened, ['pressed outside', pressCorner]],
    premise: (base) => {
      expect(at(base, 'pressed outside').popup).toBe('unmounted')
      expect(base.changes).toEqual([
        'true trigger-press',
        'false outside-press',
      ])
    },
  },
  {
    name: 'modal, Tab from its last element: round to its first (the trap)',
    steps: [
      opened,
      ['second focused', () => focus(screen.getByText('second'))],
      ['Tab', () => keys('{Tab}')],
      ['Shift+Tab', () => keys('{Shift>}{Tab}{/Shift}')],
    ],
    premise: (base) => {
      expect(at(base, 'Tab').focus).toBe('first')
      expect(at(base, 'Shift+Tab').focus).toBe('second')
      expect(base.changes).toEqual(['true trigger-press'])
    },
  },
  {
    name: 'not modal: no backdrop, no lock, nothing hidden; a press outside closes it (its focus move first: focus-out) and leaves focus there',
    scene: { modal: false },
    steps: [opened, ['pressed after', () => click(screen.getByText('after'))]],
    premise: (base) => {
      expect(at(base, 'clicked')).toMatchObject({
        backdrops: 'none',
        scrollLocked: false,
        hidden: [],
      })
      expect(at(base, 'pressed after')).toMatchObject({
        popup: 'unmounted',
        focus: 'after',
      })
      expect(base.changes).toEqual(['true trigger-press', 'false focus-out'])
    },
  },
  {
    name: 'not modal, Tab out of its end: closed, focus on past its trigger',
    scene: { modal: false },
    steps: [
      opened,
      ['second focused', () => focus(screen.getByText('second'))],
      ['Tab', () => keys('{Tab}')],
    ],
    premise: (base) => {
      expect(at(base, 'Tab').popup).toBe('unmounted')
      expect(base.changes).toEqual(['true trigger-press', 'false focus-out'])
    },
  },
  {
    name: 'not modal, Shift+Tab out of its start: open, focus back on its trigger',
    scene: { modal: false },
    steps: [opened, ['Shift+Tab', () => keys('{Shift>}{Tab}{/Shift}')]],
    premise: (base) => {
      expect(at(base, 'Shift+Tab')).toMatchObject({
        focus: 'trigger',
        popup: { 'data-open': '' },
      })
    },
  },
  {
    name: 'not modal, a script focusing the page: open',
    scene: { modal: false },
    steps: [
      opened,
      ['after focused', () => focus(screen.getByText('after'))],
      ['settled', settle],
    ],
    premise: (base) => {
      expect(at(base, 'settled')).toMatchObject({
        focus: 'after',
        popup: { 'data-open': '' },
      })
      expect(base.changes).toEqual(['true trigger-press'])
    },
  },
  {
    name: 'not modal, a right-button press outside: closed by its focus move (focus-out)',
    scene: { modal: false },
    steps: [
      opened,
      [
        'right-pressed after',
        async () => {
          await userEvent.click(screen.getByText('after'), {
            button: 'right',
          })
          await settle()
        },
      ],
    ],
    premise: (base) => {
      expect(at(base, 'right-pressed after').popup).toBe('unmounted')
      expect(base.changes).toEqual(['true trigger-press', 'false focus-out'])
    },
  },
  {
    name: 'not modal, a touch outside: closed by its tap',
    scene: { modal: false },
    steps: [
      opened,
      [
        'touched after',
        () => act(() => tap(screen.getByText('after'), 'start')),
      ],
      ['settled', settle],
      ['lifted', () => act(() => tap(screen.getByText('after'), 'end'))],
      ['settled again', settle],
    ],
    premise: (base) => {
      expect(at(base, 'settled again').popup).toBe('unmounted')
    },
  },
  {
    name: "'trap-focus': focus trapped and the page hidden, no backdrop, no lock; a press outside closes it as it goes down",
    scene: { modal: 'trap-focus', eventTypes: true },
    steps: [
      opened,
      ['second focused', () => focus(screen.getByText('second'))],
      ['Tab', () => keys('{Tab}')],
      ['pressed after', () => click(screen.getByText('after'))],
    ],
    premise: (base) => {
      expect(at(base, 'clicked')).toMatchObject({
        backdrops: 'none',
        scrollLocked: false,
      })
      expect(at(base, 'clicked').hidden).not.toEqual([])
      expect(at(base, 'Tab').focus).toBe('first')
      // Base UI's mouse press 'sloppy' for 'trap-focus' with no backdrop
      expect(base.changes).toEqual([
        'true trigger-press click',
        'false outside-press pointerdown',
      ])
    },
  },
  {
    name: "'trap-focus' with a backdrop part: a press on it closes it on its click",
    scene: { modal: 'trap-focus', backdropPart: true, eventTypes: true },
    steps: [
      opened,
      [
        'pressed down on the backdrop',
        async () => {
          act(() => mouse(atCorner(), 'down'))
          await settle()
        },
      ],
      [
        'released',
        async () => {
          act(() => mouse(atCorner(), 'up'))
          await settle()
        },
      ],
    ],
    premise: (base) => {
      expect(at(base, 'pressed down on the backdrop').popup).not.toBe(
        'unmounted',
      )
      expect(at(base, 'released').popup).toBe('unmounted')
      expect(base.changes).toEqual([
        'true trigger-press click',
        'false outside-press click',
      ])
    },
  },
  {
    name: 'a backdrop part: in the portal, open, and a press on it closes the dialog',
    scene: { backdropPart: true },
    steps: [opened, ['pressed outside', pressCorner]],
    premise: (base) => {
      expect(at(base, 'clicked').backdropPart).toMatchObject({
        role: 'presentation',
        'data-open': '',
        inPortal: true,
      })
      expect(at(base, 'pressed outside').popup).toBe('unmounted')
    },
  },
  {
    name: 'its exit animated: open attributes off, ending styles on its popup and backdrop part, the backdrop inert, then unmounted',
    scene: { className: 'exits', backdropPart: true },
    steps: [
      opened,
      ['Escape', () => keys('{Escape}')],
      ['exited', () => wait(1200)],
    ],
    premise: (base) => {
      expect(at(base, 'Escape').popup).toMatchObject({
        'data-closed': '',
        'data-ending-style': '',
      })
      expect(at(base, 'exited').popup).toBe('unmounted')
    },
  },
  {
    name: 'kept mounted: hidden while closed, shown again as it opens',
    scene: { keepMounted: true },
    steps: [
      opened,
      ['Escape', () => keys('{Escape}')],
      ['a while on', () => wait(200)],
      ['clicked again', () => click(trigger())],
    ],
    premise: (base) => {
      expect(at(base, 'rendered').popup).toMatchObject({ hidden: '' })
      expect(at(base, 'a while on').popup).toMatchObject({
        hidden: '',
        'data-closed': '',
      })
      expect(at(base, 'clicked again')).toMatchObject({
        focus: 'first',
        popup: { 'data-open': '' },
      })
    },
  },
  {
    name: 'focus moved to its second element as it opens, and to the page after it closes',
    scene: { initialFocus: 'second', finalFocus: 'after' },
    steps: [opened, ['Escape', () => keys('{Escape}')]],
    premise: (base) => {
      expect(at(base, 'clicked').focus).toBe('second')
      expect(at(base, 'Escape').focus).toBe('after')
    },
  },
  {
    name: 'no initial focus, no final focus: focus stays on its trigger, then on the body',
    scene: { initialFocus: false, finalFocus: false },
    steps: [opened, ['Escape', () => keys('{Escape}')]],
    premise: (base) => {
      expect(at(base, 'clicked').focus).toBe('trigger')
    },
  },
  {
    name: 'its focus callbacks told how it opened and closed: Enter, then Escape',
    scene: { initialFocus: 'record', finalFocus: 'record' },
    steps: [
      ['focused', () => focus(trigger())],
      ['Enter', () => keys('{Enter}')],
      ['Escape', () => keys('{Escape}')],
    ],
    premise: (base) => {
      expect(base.changes).toEqual([
        'true trigger-press',
        'initial focus keyboard',
        'false escape-key',
        'final focus keyboard',
      ])
    },
  },
  {
    name: 'a controlled `open` set true by the page, then false: its focus callbacks told of no way',
    scene: { controlled: true, initialFocus: 'record', finalFocus: 'record' },
    steps: [
      [
        'opened by the page',
        async () => {
          await act(() => setOpen(true))
          await settle()
        },
      ],
      [
        'closed by the page',
        async () => {
          await act(() => setOpen(false))
          await settle()
        },
      ],
    ],
    premise: (base) => {
      expect(at(base, 'opened by the page').popup).not.toBe('unmounted')
      expect(base.changes).toEqual(['initial focus ', 'final focus '])
    },
  },
  {
    name: 'open as it mounts, with no trigger: focus in it; Escape closes it, focus on the body',
    scene: { defaultOpen: true, noTrigger: true },
    steps: [['Escape', () => keys('{Escape}')]],
    premise: (base) => {
      expect(at(base, 'rendered').focus).toBe('first')
      expect(at(base, 'Escape')).toMatchObject({
        focus: 'body',
        popup: 'unmounted',
      })
    },
  },
  {
    name: '`onOpenChange` canceling every change: a click opens nothing',
    scene: { cancel: true },
    steps: [opened],
    premise: (base) => {
      expect(at(base, 'clicked').popup).toBe('unmounted')
      expect(base.changes).toEqual(['true trigger-press'])
    },
  },
  {
    name: 'a disabled trigger: a click opens nothing',
    scene: { disabled: true },
    steps: [opened],
    premise: (base) => {
      expect(at(base, 'clicked').popup).toBe('unmounted')
      expect(base.changes).toEqual([])
    },
  },
  {
    name: 'the arrow keys, Home and End in it stay off the page; others reach it',
    scene: { keyLog: true },
    steps: [
      opened,
      [
        'keys',
        () => keys('{ArrowDown}{ArrowUp}{ArrowLeft}{ArrowRight}{Home}{End}a'),
      ],
    ],
    premise: (base) => {
      expect(base.changes).toEqual(['true trigger-press', 'page a'])
    },
  },
  {
    name: 'a dialog nested in it, opened by its own trigger: nested, the outer one counting it, its backdrop part not rendered',
    of: 'nested-',
    scene: { nested: { backdropPart: 'default' } },
    steps: [opened, ['inner clicked', () => click(trigger('nested-'))]],
    premise: (base) => {
      expect(at(base, 'inner clicked')).toMatchObject({
        focus: 'nested-first',
        popup: { 'data-open': '', 'data-nested': '', nestedDialogs: '0' },
        backdropPart: null,
      })
      expect(base.changes).toEqual([
        'true trigger-press',
        'nested-true trigger-press',
      ])
    },
  },
  {
    name: 'the outer dialog while one nested in it is open: data-nested-dialog-open, --nested-dialogs 1, then back',
    scene: { nested: {} },
    steps: [
      opened,
      ['inner clicked', () => click(trigger('nested-'))],
      ['Escape', () => keys('{Escape}')],
    ],
    premise: (base) => {
      expect(at(base, 'inner clicked').popup).toMatchObject({
        'data-nested-dialog-open': '',
        nestedDialogs: '1',
      })
      expect(at(base, 'Escape').popup).toMatchObject({ nestedDialogs: '0' })
      expect(base.changes).toEqual([
        'true trigger-press',
        'nested-true trigger-press',
        'nested-false escape-key',
      ])
    },
  },
  {
    name: 'two dialogs nested in it, one in the other: --nested-dialogs counts both, the middle one 1',
    scene: { nested: { deeper: true } },
    steps: [opened, ['inner clicked', () => click(trigger('nested-'))]],
    premise: (base) => {
      expect(at(base, 'inner clicked').popup).toMatchObject({
        'data-nested-dialog-open': '',
        nestedDialogs: '2',
      })
      expect(at(base, 'inner clicked').focus).toBe('nested-nested-first')
    },
  },
  {
    name: 'the middle one of three nested dialogs: --nested-dialogs 1',
    of: 'nested-',
    scene: { nested: { deeper: true } },
    steps: [opened, ['inner clicked', () => click(trigger('nested-'))]],
    premise: (base) => {
      expect(at(base, 'inner clicked').popup).toMatchObject({
        'data-nested': '',
        'data-nested-dialog-open': '',
        nestedDialogs: '1',
      })
    },
  },
  {
    name: 'a nested dialog’s backdrop part with `forceRender`: rendered',
    of: 'nested-',
    scene: { nested: { backdropPart: 'forceRender' } },
    steps: [opened, ['inner clicked', () => click(trigger('nested-'))]],
    premise: (base) => {
      expect(at(base, 'inner clicked').backdropPart).toMatchObject({
        'data-open': '',
      })
    },
  },
  {
    name: 'both modal, a press on the page: the nested one closes alone, then the next press closes the outer one',
    scene: { nested: {} },
    steps: [
      opened,
      ['inner clicked', () => click(trigger('nested-'))],
      ['pressed outside', pressCorner],
      ['pressed outside again', pressCorner],
    ],
    premise: (base) => {
      expect(base.changes).toEqual([
        'true trigger-press',
        'nested-true trigger-press',
        'nested-false outside-press',
        'false outside-press',
      ])
    },
  },
  {
    name: 'neither modal, a press outside both: the nested one closes by the press’s focus move, then the outer one on its click',
    scene: { modal: false, nested: { modal: false } },
    steps: [
      opened,
      ['inner clicked', () => click(trigger('nested-'))],
      ['pressed after', () => click(screen.getByText('after'))],
    ],
    premise: (base) => {
      expect(base.changes).toEqual([
        'true trigger-press',
        'nested-true trigger-press',
        'nested-false focus-out',
        'false outside-press',
      ])
      expect(at(base, 'pressed after').popup).toBe('unmounted')
    },
  },
  {
    name: 'modal, a dialog nested in it not modal, a press on its backdrop: the nested one closes alone, the next press closes it',
    scene: { nested: { modal: false } },
    steps: [
      opened,
      ['inner clicked', () => click(trigger('nested-'))],
      ['pressed outside', pressCorner],
      ['pressed outside again', pressCorner],
    ],
    premise: (base) => {
      expect(base.changes).toEqual([
        'true trigger-press',
        'nested-true trigger-press',
        'nested-false outside-press',
        'false outside-press',
      ])
    },
  },
  {
    name: 'a nested dialog opened by its trigger, its sibling closed: the outer one counts the open one',
    scene: { nested: { modal: false, sibling: 'closed' } },
    steps: [opened, ['inner clicked', () => click(trigger('nested-'))]],
    premise: (base) => {
      expect(at(base, 'inner clicked').popup).toMatchObject({
        'data-nested-dialog-open': '',
        nestedDialogs: '1',
      })
    },
  },
  {
    name: 'a nested dialog open as it mounts, its sibling closed: the outer one counts the open one',
    scene: { nested: { open: true, modal: false, sibling: 'closed' } },
    steps: [opened],
    premise: (base) => {
      expect(at(base, 'clicked').popup).toMatchObject({
        'data-nested-dialog-open': '',
        nestedDialogs: '1',
      })
    },
  },
  {
    name: 'a nested dialog open as it mounts, not modal, its sibling closed, a press outside: the nested one closes alone',
    scene: { nested: { open: true, modal: false, sibling: 'closed' } },
    steps: [opened, ['pressed outside', pressCorner]],
    premise: (base) => {
      expect(base.changes).toEqual([
        'true trigger-press',
        'nested-false outside-press',
      ])
    },
  },
  {
    name: 'two sibling dialogs nested in it opened and closed by the page: the outer one shows the last report, as Base UI’s (a close clears it, a sibling open or not)',
    scene: { nested: { modal: false, sibling: 'closed', controlled: true } },
    steps: [
      opened,
      ...(
        [
          ['a opens', 'nested-', true],
          ['b opens', 'sibling-', true],
          ['a closes', 'nested-', false],
          ['a opens again', 'nested-', true],
          ['b closes', 'sibling-', false],
          ['a closes again', 'nested-', false],
        ] as const
      ).map(
        ([step, name, open]): Step => [
          step,
          async () => {
            await act(() => setOpenOf[name]?.(open))
            await settle()
          },
        ],
      ),
    ],
    premise: (base) => {
      const shown = base.samples.slice(2).map(([, sampled]) => {
        const popup = sampled.popup as Record<string, unknown>
        return [
          'data-nested-dialog-open' in popup ? 'open' : 'off',
          popup.nestedDialogs,
        ]
      })
      expect(shown).toEqual([
        ['open', '1'],
        ['open', '1'],
        ['off', '0'],
        ['open', '1'],
        ['off', '0'],
        ['off', '0'],
      ])
    },
  },
  {
    name: 'two sibling dialogs nested in it, both open as they mount: the outer one counts the last report (1), and 0 once one closes, as Base UI’s',
    scene: { nested: { open: true, modal: false, sibling: 'open' } },
    steps: [opened, ['Escape', () => keys('{Escape}')]],
    premise: (base) => {
      // Each open one reports its own chain; the last report stands
      expect(at(base, 'clicked').popup).toMatchObject({
        'data-nested-dialog-open': '',
        nestedDialogs: '1',
      })
      expect(at(base, 'Escape').popup).toMatchObject({ nestedDialogs: '0' })
      expect(base.changes).toEqual([
        'true trigger-press',
        'sibling-false escape-key',
      ])
    },
  },
  {
    name: 'the trigger of a sibling nested dialog pressed while one is open, not modal: the open one closes (an outside press), the sibling opens',
    scene: { nested: { modal: false, sibling: 'closed' } },
    steps: [
      opened,
      ['inner clicked', () => click(trigger('nested-'))],
      ['sibling clicked', () => click(trigger('sibling-'))],
    ],
    premise: (base) => {
      expect(base.changes).toEqual([
        'true trigger-press',
        'nested-true trigger-press',
        'nested-false outside-press',
        'sibling-true trigger-press',
      ])
    },
    // Our layer decides an outside click once it has reached its target,
    // so the sibling's trigger opens it first (UI-777 decision 6, the
    // cross-root order); the outer one counts the sibling all the same
    oursInOrder: [
      'true trigger-press',
      'nested-true trigger-press',
      'sibling-true trigger-press',
      'nested-false outside-press',
    ],
    // So the closing one reports last, and its `0` stands, as Base UI's
    // last report does (where the sibling's `1` comes last)
    oursFlips: [
      [
        'sibling clicked',
        { 'data-nested-dialog-open': undefined, nestedDialogs: '0' },
      ],
    ],
  },
  {
    name: 'two dialogs on the page, both modal, a press outside: only the one whose backdrop it hit closes',
    scene: { defaultOpen: true, other: {} },
    steps: [
      ['pressed outside', pressCorner],
      ['pressed outside again', pressCorner],
    ],
    premise: (base) => {
      expect(base.changes).toEqual([
        'other-false outside-press',
        'false outside-press',
      ])
    },
  },
  {
    name: 'two dialogs on the page, the one on top with a backdrop part, a press on it: that one closes alone',
    scene: { defaultOpen: true, other: { backdropPart: true } },
    steps: [['pressed outside', pressCorner]],
    premise: (base) => {
      expect(base.changes).toEqual(['other-false outside-press'])
    },
  },
  {
    name: 'two dialogs on the page, the one on top not modal, a press outside: both close',
    scene: { defaultOpen: true, other: { modal: false } },
    steps: [['pressed outside', pressCorner]],
    premise: () => {},
  },
  {
    name: 'a nested dialog open as it mounts: focus in it, Escape closes it alone, then the outer one',
    scene: { nested: { open: true } },
    steps: [
      opened,
      ['Escape', () => keys('{Escape}')],
      ['Escape again', () => keys('{Escape}')],
    ],
    premise: (base) => {
      expect(at(base, 'clicked').focus).toBe('nested-first')
      expect(base.changes).toEqual([
        'true trigger-press',
        'nested-false escape-key',
        'false escape-key',
      ])
    },
  },
  {
    name: 'a popover open in it, a press on the page: the popover closes by the press’s focus move, the dialog on its click (a popover doesn’t hold it)',
    scene: { modal: false, popover: true },
    steps: [
      opened,
      ['popover clicked', () => click(screen.getByTestId('popover-trigger'))],
      ['pressed after', () => click(screen.getByText('after'))],
    ],
    premise: (base) => {
      expect(base.changes).toEqual([
        'true trigger-press',
        'popover-true trigger-press',
        'popover-false focus-out',
        'false outside-press',
      ])
      expect(at(base, 'pressed after').popup).toBe('unmounted')
    },
  },
  {
    name: 'focus lost to the page from inside it (the focused element gone): back on the popup',
    scene: { removable: true },
    steps: [
      opened,
      ['removed pressed', () => click(screen.getByText('removed'))],
    ],
    premise: (base) => {
      expect(at(base, 'removed pressed')).toMatchObject({
        focus: 'popup',
        popup: { 'data-open': '' },
      })
    },
  },
  {
    name: 'not modal, focus moved to the page by a script, then Escape: closed',
    scene: { modal: false },
    steps: [
      opened,
      ['after focused', () => focus(screen.getByText('after'))],
      ['Escape', () => keys('{Escape}')],
    ],
    premise: (base) => {
      expect(at(base, 'Escape').popup).toBe('unmounted')
      expect(base.changes).toEqual(['true trigger-press', 'false escape-key'])
    },
  },
  {
    name: 'modal, its exit animated: its modal backdrop inert and unmarked while it exits',
    scene: { className: 'exits' },
    steps: [
      opened,
      ['Escape', () => keys('{Escape}')],
      ['exited', () => wait(1200)],
    ],
    premise: (base) => {
      expect(at(base, 'Escape').modalBackdrop).toMatchObject({ inert: '' })
      expect(at(base, 'exited').modalBackdrop).toBeNull()
    },
  },
  {
    name: 'a popover open in it, Escape: the popover closes alone',
    scene: { popover: true },
    steps: [
      opened,
      ['popover clicked', () => click(screen.getByTestId('popover-trigger'))],
      ['Escape', () => keys('{Escape}')],
    ],
    premise: (base) => {
      expect(base.changes).toEqual([
        'true trigger-press',
        'popover-true trigger-press',
        'popover-false escape-key',
      ])
    },
  },
]

describe('our dialog against Base UI’s, end to end', () => {
  for (const script of scripts) {
    it(script.name, async () => {
      const scene = script.scene ?? {}
      const base = await outcome(script, <BaseDialog scene={scene} />)
      script.premise(base)
      const ours = await outcome(script, <OurDialog scene={scene} />)
      if (script.oursInOrder) {
        expect(ours.changes).toEqual(script.oursInOrder)
        expect([...ours.changes].sort()).toEqual([...base.changes].sort())
        expect(ours.samples).toEqual(flipped(script, base))
        return
      }
      expect(ours).toEqual(base)
    })
  }
})
