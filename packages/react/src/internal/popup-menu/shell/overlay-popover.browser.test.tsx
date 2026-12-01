import { Collapsible } from '@base-ui/react/collapsible'
import { Dialog } from '@base-ui/react/dialog'
import { Menu } from '@base-ui/react/menu'
import { Popover } from '@base-ui/react/popover'
import { Tooltip } from '@base-ui/react/tooltip'
import { modalSettings } from '@bazza-ui/menu-core'
import { act, render, screen } from '@testing-library/react'
import * as React from 'react'
import { createPortal } from 'react-dom'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'
import { useTriggerPressClose } from '../hooks/use-trigger-press-close.js'
import {
  backdrop,
  hiddenElements,
  markedElements,
  scrollLocked,
  tap,
} from '../layer/test-helpers.js'
import { LayerContext, useLayer } from '../layer/use-layer.js'
import { OverlayBackdrop } from './overlay-backdrop.js'
import { OverlayPopup } from './overlay-popup.js'
import { OverlayPortal } from './overlay-portal.js'
import { OverlayPositioner } from './overlay-positioner.js'
import {
  OverlayRoot,
  useOverlayAnchor,
  useOverlayRoot,
} from './overlay-root.js'
import { OverlayTrigger } from './overlay-trigger.js'

// ============================================================================
// Our own popover, end to end (UI-772): `OverlayRoot` with its layer,
// `OverlayTrigger`, `OverlayPortal`, `OverlayPositioner` and `OverlayPopup`,
// against Base UI's `Popover` for the same page and the same script: what's
// open, where focus is, the trigger's and the popup's attributes, the
// backdrop, the scroll lock, the marks and what's hidden, and the open
// changes asked for. Base UI's premise is asserted first (what the script
// is about), then ours must match it whole. The outer focus guards (Shift+Tab
// from the page into an open popup) are UI-780's; nothing here reaches them.
// ============================================================================

const STYLES = `
  .exits { transition: opacity 1000ms }
  .exits[data-ending-style] { opacity: 0 }
`

interface Scene {
  modal?: boolean | 'trap-focus'
  /** Its `open` is the page's (`setOpen`), which each change it asks for sets. */
  controlled?: boolean
  /** The trigger renders a `<span>` (`nativeButton: false`). */
  span?: boolean
  disabled?: boolean
  /**
   * Focus moves to the popup's second button as it opens, or nowhere, or
   * where it would (`record`), noting how it opened.
   */
  initialFocus?: 'second' | false | 'record'
  /**
   * Focus returns to the page's last button once it closes, or nowhere, or
   * where it would (`record`), noting how it closed.
   */
  finalFocus?: 'after' | false | 'record'
  /** `onOpenChange` cancels every change. */
  cancel?: boolean
  /**
   * The popup's class: `exits` animates its exit, 1s: far longer than the
   * frames a step waits, so a sample taken while it exits is one under load
   * too.
   */
  className?: string
  /** A second popover inside the popup, opened by its own trigger. */
  nested?: boolean
  /** A second trigger for the same popup. */
  secondTrigger?: boolean
  /** The trigger renders a link (`nativeButton: false`). */
  link?: boolean
  /** Open as it mounts. */
  defaultOpen?: boolean
  /**
   * A popover inside the popup with no trigger of its own, open as it
   * mounts (focus moves into it).
   */
  nestedOpen?: boolean
  /** No trigger. */
  noTrigger?: boolean
  /** `onOpenChange` cancels every close. */
  cancelClose?: boolean
  /** The consumer's backdrop, before the positioner. */
  backdropPart?: boolean
  /** Its portal keeps it on the page while closed. */
  keepMounted?: boolean
  /**
   * A key handler in the popup closes it on Tab's `keydown`, letting the
   * key move focus: through its actions (a close asked for), or the page's
   * `open` (controlled).
   */
  closeOnTab?: 'actions' | 'page' | 'every level'
  /**
   * The popover inside the popup (`nested`) closes on Tab's `keydown`:
   * itself alone, or every level.
   */
  nestedCloseOnTab?: 'inner' | 'every level'
  /** Nothing tabbable in the popup. */
  empty?: boolean
  /**
   * A field just before its portal that keeps focus, its popup open as it
   * mounts with no trigger (a suggestion menu's host): ours takes it as its
   * anchor.
   */
  host?: boolean
  /** Its portal's element is a `render` element with an `id` of its own. */
  portalId?: boolean
  /**
   * A consumer's Base UI popover: inside the popup, portaled into a
   * container inside it (today's DOM nesting), or elsewhere on the page.
   */
  consumerPopover?:
    | 'inside'
    | 'elsewhere'
    | 'kept closed, a collapsible open in it'
    | 'tooltip'
    | 'menu'
    | 'dialog'
    | 'wrapped by its render'
}

/** A consumer's own Base UI popover, portaled into `container`. */
function ConsumerPopover(props: {
  container?: React.RefObject<HTMLDivElement | null>
  /** Its popup wrapped by its `render` prop, so it isn't its positioner's child. */
  wrapped?: boolean
}) {
  return (
    <Popover.Root
      onOpenChange={(open, details) =>
        changes.push(`consumer-${open} ${details.reason}`)
      }
    >
      <Popover.Trigger data-testid="consumer-trigger">
        consumer trigger
      </Popover.Trigger>
      <Popover.Portal container={props.container}>
        <Popover.Positioner>
          <Popover.Popup
            data-testid="consumer-popup"
            render={
              props.wrapped
                ? (popupProps) => (
                    <div className="wrap">
                      <div {...popupProps} />
                    </div>
                  )
                : undefined
            }
          >
            <button type="button">consumer first</button>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}

/**
 * A consumer's Base UI popup inside the popup, in a container inside it:
 * a popover (its popup wrapped by its `render` or not), one kept mounted
 * and closed holding an open collapsible, a tooltip open as it mounts, a
 * menu or a dialog.
 */
function ConsumerInside(props: {
  kind: NonNullable<Scene['consumerPopover']>
}) {
  const container = React.useRef<HTMLDivElement>(null)
  const { kind } = props
  return (
    <>
      {/* First, so its ref is set as a portal kept mounted finds it */}
      <div ref={container} data-testid="consumer-container" />
      {kind === 'inside' && <ConsumerPopover container={container} />}
      {kind === 'wrapped by its render' && (
        <ConsumerPopover container={container} wrapped />
      )}
      {kind === 'kept closed, a collapsible open in it' && (
        <Popover.Root>
          <Popover.Trigger>consumer trigger</Popover.Trigger>
          <Popover.Portal container={container} keepMounted>
            <Popover.Positioner>
              <Popover.Popup data-testid="consumer-popup">
                <Collapsible.Root defaultOpen>
                  <Collapsible.Trigger>more</Collapsible.Trigger>
                  <Collapsible.Panel>panel</Collapsible.Panel>
                </Collapsible.Root>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      )}
      {kind === 'tooltip' && (
        <Tooltip.Root defaultOpen>
          <Tooltip.Trigger>tooltip trigger</Tooltip.Trigger>
          <Tooltip.Portal container={container}>
            <Tooltip.Positioner>
              <Tooltip.Popup data-testid="consumer-popup">tip</Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </Tooltip.Root>
      )}
      {kind === 'dialog' && (
        <Dialog.Root
          modal={false}
          onOpenChange={(open, details) =>
            changes.push(`consumer-${open} ${details.reason}`)
          }
        >
          <Dialog.Trigger>consumer trigger</Dialog.Trigger>
          <Dialog.Portal container={container}>
            <Dialog.Popup data-testid="consumer-popup">
              <button type="button">consumer first</button>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      )}
      {kind === 'menu' && (
        <Menu.Root
          onOpenChange={(open, details) =>
            changes.push(`consumer-${open} ${details.reason}`)
          }
        >
          <Menu.Trigger>consumer trigger</Menu.Trigger>
          <Menu.Portal container={container}>
            <Menu.Positioner>
              <Menu.Popup data-testid="consumer-popup">
                <Menu.Item>consumer first</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      )}
    </>
  )
}

/** Its root's actions, for a key handler to close it, and the nested one's. */
const actions: React.RefObject<{ close: () => void } | null> = {
  current: null,
}
const nestedActions: React.RefObject<{ close: () => void } | null> = {
  current: null,
}

/** The popup's buttons, in a key handler that closes it on Tab, or not. */
function Content(props: { scene: Scene; name: string }) {
  const { scene, name } = props
  if (scene.empty) return null
  const buttons = (
    <>
      <button type="button">{name}first</button>
      <button type="button" ref={name ? undefined : second}>
        {name}second
      </button>
      {scene.consumerPopover &&
        scene.consumerPopover !== 'elsewhere' &&
        !name && <ConsumerInside kind={scene.consumerPopover} />}
    </>
  )
  if (!scene.closeOnTab) return buttons
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: it hears its buttons' keys, as a menu's surface does
    <div
      onKeyDown={(event) => {
        if (event.key !== 'Tab') return
        if (name) nestedActions.current?.close()
        if (scene.closeOnTab === 'page') setOpen(false)
        else if (!name || scene.closeOnTab === 'every level') {
          actions.current?.close()
        }
      }}
    >
      {buttons}
    </div>
  )
}

/** Ours: the host, as the popup's anchor. */
function OurHost() {
  const anchor = useOverlayAnchor()
  return (
    <input
      aria-label="host"
      data-testid="layer-host"
      ref={anchor.ref}
      onKeyDown={anchor.onKeyDown}
    />
  )
}

/** Sets a controlled popover's `open`, as the page would. */
let setOpen: (open: boolean) => void = () => {}
/** Shows or hides its (first) trigger. */
let showTrigger: (shown: boolean) => void = () => {}

/**
 * Its root's `open` and `onOpenChange`: logged (and canceled), and for a
 * controlled one, the page's `open`, set by each change that goes through.
 */
function useRootProps(scene: Scene, name: string) {
  const [open, setOwnOpen] = React.useState(false)
  const [shown, setShown] = React.useState(true)
  if (!name) {
    setOpen = setOwnOpen
    showTrigger = setShown
  }
  const log = onOpenChange(scene, name)
  return {
    shown,
    root: {
      modal: scene.modal,
      defaultOpen: scene.defaultOpen,
      open: scene.controlled ? open : undefined,
      actionsRef: name ? nestedActions : actions,
      onOpenChange: (
        next: boolean,
        details: { reason: string; cancel: () => void; isCanceled: boolean },
      ) => {
        log(next, details)
        if (scene.controlled && !details.isCanceled) setOwnOpen(next)
      },
    },
  }
}

/** The trigger's element, for a scene that renders another than a `<button>`. */
const triggerRender = (scene: Scene) =>
  scene.link ? (
    // biome-ignore lint/a11y/useAnchorContent: its text is the trigger's children
    <a href="#pressed" />
  ) : scene.span ? (
    <span />
  ) : undefined

const changes: string[] = []
let second: React.RefObject<HTMLButtonElement | null> = { current: null }
let after: React.RefObject<HTMLButtonElement | null> = { current: null }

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

function onOpenChange(scene: Scene, name: string) {
  return (open: boolean, details: { reason: string; cancel: () => void }) => {
    changes.push(`${name}${open} ${details.reason}`)
    if (scene.cancel || (scene.cancelClose && !open)) details.cancel()
  }
}

/** A disabled trigger's consumer `onClick`, which Base UI's never calls. */
const consumerClick = (scene: Scene) =>
  scene.disabled ? () => changes.push('consumer click') : undefined

function BasePopover(props: { scene: Scene; name?: string }) {
  const { scene } = props
  const name = props.name ?? ''
  const { root, shown } = useRootProps(scene, name)
  return (
    <>
      {scene.consumerPopover === 'elsewhere' && !name && <ConsumerPopover />}
      <Popover.Root {...root}>
        {!scene.noTrigger && shown && (
          <Popover.Trigger
            data-testid={`${name}base-trigger`}
            onClick={consumerClick(scene)}
            disabled={scene.disabled}
            nativeButton={!scene.span && !scene.link}
            render={triggerRender(scene)}
          >
            {name}trigger
          </Popover.Trigger>
        )}
        {scene.secondTrigger && (
          <Popover.Trigger data-testid="second-base-trigger">
            second trigger
          </Popover.Trigger>
        )}
        {scene.host && <input aria-label="host" data-testid="base-host" />}
        <Popover.Portal
          keepMounted={scene.keepMounted}
          render={scene.portalId ? <div id="custom-portal" /> : undefined}
        >
          {scene.backdropPart && (
            <Popover.Backdrop
              data-testid="base-backdrop-part"
              className={scene.className}
              style={{ position: 'fixed', inset: 0 }}
            />
          )}
          <Popover.Positioner>
            <Popover.Popup
              data-testid={`${name}base-popup`}
              className={scene.className}
              {...(name ? {} : focusTargets(scene))}
            >
              <Content scene={scene} name={name} />
              {scene.nested && !name && (
                <BasePopover
                  scene={{
                    closeOnTab:
                      scene.nestedCloseOnTab === 'every level'
                        ? 'every level'
                        : scene.nestedCloseOnTab
                          ? 'actions'
                          : undefined,
                    className: scene.className,
                  }}
                  name="nested-"
                />
              )}
              {scene.nestedOpen && !name && (
                <BasePopover
                  scene={{ noTrigger: true, defaultOpen: true }}
                  name="nested-"
                />
              )}
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    </>
  )
}

function OurPopover(props: { scene: Scene; name?: string }) {
  const { scene } = props
  const name = props.name ?? ''
  const { root, shown } = useRootProps(scene, name)
  return (
    <>
      {scene.consumerPopover === 'elsewhere' && !name && <ConsumerPopover />}
      <OverlayRoot {...root}>
        {!scene.noTrigger && shown && (
          <OverlayTrigger
            data-testid={`${name}layer-trigger`}
            onClick={consumerClick(scene)}
            disabled={scene.disabled}
            nativeButton={!scene.span && !scene.link}
            render={triggerRender(scene)}
          >
            {name}trigger
          </OverlayTrigger>
        )}
        {scene.secondTrigger && (
          <OverlayTrigger data-testid="second-layer-trigger">
            second trigger
          </OverlayTrigger>
        )}
        {scene.host && <OurHost />}
        <OverlayPortal
          keepMounted={scene.keepMounted}
          render={scene.portalId ? <div id="custom-portal" /> : undefined}
        >
          {scene.backdropPart && (
            <OverlayBackdrop
              data-testid="layer-backdrop-part"
              className={scene.className}
              style={{ position: 'fixed', inset: 0 }}
            />
          )}
          <OverlayPositioner>
            <OverlayPopup
              data-testid={`${name}layer-popup`}
              className={scene.className}
              {...(name ? {} : focusTargets(scene))}
            >
              <Content scene={scene} name={name} />
              {scene.nested && !name && (
                <OurPopover
                  scene={{
                    closeOnTab:
                      scene.nestedCloseOnTab === 'every level'
                        ? 'every level'
                        : scene.nestedCloseOnTab
                          ? 'actions'
                          : undefined,
                    className: scene.className,
                  }}
                  name="nested-"
                />
              )}
              {scene.nestedOpen && !name && (
                <OurPopover
                  scene={{ noTrigger: true, defaultOpen: true }}
                  name="nested-"
                />
              )}
            </OverlayPopup>
          </OverlayPositioner>
        </OverlayPortal>
      </OverlayRoot>
    </>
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
 * The page around the popover, as its container has it: its buttons, the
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
        return owns === portal?.id
          ? `owns portal ${(child as HTMLElement).style.cssText}`
          : 'owns other'
      }
      const id = child.getAttribute('data-testid')
      return id ? id.replace(/(base|layer)-/, '') : (child.textContent ?? '')
    })
}

/** The consumer's backdrop, as Base UI's: its attributes and its styles. */
function backdropPart() {
  const element = document.querySelector<HTMLElement>(
    '[data-testid$="-backdrop-part"]',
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
    pointerEvents: element.style.pointerEvents,
    userSelect: element.style.userSelect,
    inPortal:
      element.parentElement?.matches(
        '[data-base-ui-portal], [data-layer-portal]',
      ) ?? false,
    beforePositioner:
      element.nextElementSibling?.getAttribute('role') === 'presentation',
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
  const page = layout(popup)
  const backdropOfConsumer = backdropPart()
  const secondTrigger = document.querySelector(
    '[data-testid="second-base-trigger"], [data-testid="second-layer-trigger"]',
  )
  return {
    page,
    backdropOfConsumer,
    consumerOpen:
      document.querySelector('[data-testid="consumer-popup"][data-open]') !==
      null,
    /** Its first button's `tabindex`: out of Tab's order while focus is outside. */
    firstInOrder:
      popup?.querySelector('button')?.getAttribute('tabindex') ?? null,
    secondTrigger: secondTrigger && {
      ...attributes(secondTrigger, ['aria-expanded', 'data-popup-open']),
      controls:
        secondTrigger.getAttribute('aria-controls') === popup?.id
          ? 'popup'
          : secondTrigger.getAttribute('aria-controls'),
    },
    focus: focused(),
    trigger: {
      ...attributes(trigger, [
        'type',
        'role',
        'tabindex',
        'disabled',
        'aria-disabled',
        'aria-haspopup',
        'aria-expanded',
        'data-popup-open',
        'data-pressed',
        'data-disabled',
      ]),
      id: !!trigger?.id,
      // The popup's, by its id (each library makes its own)
      controls: controls ? (controls === popup?.id ? 'popup' : 'other') : null,
    },
    popup: popup
      ? {
          ...attributes(popup, [
            'role',
            'tabindex',
            'data-open',
            'data-closed',
            'data-side',
            'data-align',
            'data-instant',
            'data-starting-style',
            'data-ending-style',
          ]),
          id: !!popup.id,
          transition: popup.style.transition,
        }
      : 'unmounted',
    backdrop: backdrop(trigger),
    hash: window.location.hash,
    scrollLocked: scrollLocked(),
    marked: markedElements(),
    hidden: hiddenElements(document, { guards: false }),
  }
}

type Sample = ReturnType<typeof sample>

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
  // A disabled button takes the press too, as a person's would reach it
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

/** A touch's events on `element`, as a phone's browser dispatches them. */
function touch(element: Element, type: 'start' | 'end') {
  const rect = element.getBoundingClientRect()
  const point = new Touch({
    identifier: 1,
    target: element,
    clientX: rect.left + 2,
    clientY: rect.top + 2,
  })
  const pointer = { pointerType: 'touch', bubbles: true, isPrimary: true }
  if (type === 'start') {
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
  // Its compatibility events
  element.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
  element.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }))
  element.dispatchEvent(
    new PointerEvent('click', { ...pointer, cancelable: true, detail: 1 }),
  )
}

const touchAfter = (type: 'start' | 'end') =>
  act(() => touch(screen.getByText('after'), type))

type Step = [string, () => PromiseLike<unknown>, 'at once'?]

interface Script {
  name: string
  scene?: Scene
  steps: Step[]
  /** What Base UI's outcome must show, to test what the script says. */
  premise: (outcome: Outcome) => void
  /** Which popover it samples: `nested-` for the inner one. */
  of?: string
  /**
   * What it leaves out of the comparison, and why (each script says): an
   * edge known apart from Base UI's, outside what the script tests.
   */
  apart?: Array<keyof Sample>
}

/** `outcome` without what the script leaves out (`apart`). */
function compared(script: Script, result: Outcome): Outcome {
  const apart = script.apart
  if (!apart) return result
  return {
    ...result,
    samples: result.samples.map(([step, sampled]) => {
      const kept = { ...sampled }
      for (const key of apart) delete kept[key]
      return [step, kept]
    }),
  }
}

interface Outcome {
  samples: Array<[string, Sample]>
  changes: string[]
}

async function outcome(
  script: Script,
  popover: React.ReactNode,
): Promise<Outcome> {
  changes.length = 0
  second = { current: null }
  after = { current: null }
  window.scrollTo(0, 0)
  history.replaceState(
    null,
    '',
    window.location.pathname + window.location.search,
  )
  const view = render(
    <div data-testid="app">
      <style>{STYLES}</style>
      <button type="button">before</button>
      {popover}
      <button type="button" ref={after}>
        after
      </button>
    </div>,
  )
  const samples: Array<[string, Sample]> = [['rendered', sample(script.of)]]
  for (const [name, step, when] of script.steps) {
    const done = step()
    if (when === 'at once') samples.push([name, sample(script.of)])
    await done
    if (when !== 'at once') samples.push([name, sample(script.of)])
  }
  view.unmount()
  // Its container too: the marks of the next run read the page's elements
  view.container.remove()
  await settle()
  return { samples, changes: [...changes] }
}

const at = (result: Outcome, step: string): Sample => {
  const found = result.samples.find(([name]) => name === step)?.[1]
  if (!found) throw new Error(`no step ${step}`)
  return found
}

const closingOnTab = (['actions', 'page'] as const).flatMap((closeOnTab) =>
  ([undefined, 'exits'] as const).flatMap((className) =>
    (['Tab', 'Shift+Tab'] as const).map(
      (key): Script => ({
        name: `a key handler closing it on ${key}'s keydown (${closeOnTab === 'page' ? 'the page’s controlled open' : 'its actions'}${className ? ', an exit animation' : ''}): focus moves on as the key would`,
        scene: { closeOnTab, className, controlled: closeOnTab === 'page' },
        steps: [
          ['clicked', () => click(trigger())],
          ...(key === 'Tab'
            ? ([
                ['second focused', () => focus(screen.getByText('second'))],
                ['Tab', () => keys('{Tab}')],
              ] as Step[])
            : ([['Shift+Tab', () => keys('{Shift>}{Tab}{/Shift}')]] as Step[])),
          ['exited', () => wait(1200)],
        ],
        premise: (base) => {
          const moved = at(base, key === 'Tab' ? 'Tab' : 'Shift+Tab')
          expect(moved.focus).toBe(key === 'Tab' ? 'after' : 'trigger')
          expect(at(base, 'exited')).toMatchObject({
            popup: 'unmounted',
            focus: key === 'Tab' ? 'after' : 'trigger',
          })
        },
      }),
    ),
  ),
)

const nestedClosingOnTab = (
  [
    ['every level', undefined],
    ['every level', 'exits'],
    ['inner', undefined],
  ] as const
).map(
  ([level, className]): Script => ({
    name: `Tab out of a nested popover’s end, a key handler closing ${level === 'inner' ? 'it alone' : 'every level'} on Tab’s keydown${className ? ' (an exit animation)' : ''}: out past the outer trigger`,
    scene: { nested: true, nestedCloseOnTab: level, className },
    steps: [
      ['clicked', () => click(trigger())],
      ['inner clicked', () => click(trigger('nested-'))],
      ['inner second focused', () => focus(screen.getByText('nested-second'))],
      ['Tab', () => keys('{Tab}')],
      ['exited', () => wait(1200)],
    ],
    premise: (base) => {
      expect(at(base, 'Tab').focus).toBe('after')
      expect(at(base, 'exited')).toMatchObject({
        focus: 'after',
        popup: 'unmounted',
      })
    },
  }),
)

const reopening: Script[] = [
  {
    name: 'kept mounted, closed by a press outside, opened again: focus on its first element',
    scene: { keepMounted: true },
    steps: [
      ['clicked', () => click(trigger())],
      ['pressed outside', () => click(screen.getByText('after'))],
      ['a while on', () => wait(300)],
      ['clicked again', () => click(trigger())],
    ],
    premise: (base) => {
      // Closed, kept mounted: its content stays out of Tab's order, as
      // Base UI's portal keeps it until focus enters or it opens again
      expect(at(base, 'a while on')).toMatchObject({
        firstInOrder: '-1',
        popup: { 'data-closed': '' },
      })
      expect(at(base, 'clicked again')).toMatchObject({
        focus: 'first',
        popup: { 'data-open': '' },
      })
    },
  },
  {
    name: 'kept mounted, opened again with no initial focus: focus stays on the trigger, its content back in Tab’s order',
    scene: { keepMounted: true, initialFocus: false },
    steps: [
      ['clicked', () => click(trigger())],
      ['pressed outside', () => click(screen.getByText('after'))],
      ['a while on', () => wait(300)],
      ['clicked again', () => click(trigger())],
      ['Tab', () => keys('{Tab}')],
    ],
    premise: (base) => {
      expect(at(base, 'clicked again').focus).toBe('trigger')
      expect(at(base, 'Tab').focus).toBe('first')
    },
  },
  {
    name: 'opened again 40ms into its exit: focus on its first element',
    scene: { className: 'exits' },
    steps: [
      ['clicked', () => click(trigger())],
      ['pressed outside', () => click(screen.getByText('after'))],
      ['40ms on', () => wait(40)],
      ['clicked again', () => click(trigger())],
    ],
    premise: (base) => {
      expect(at(base, 'clicked again')).toMatchObject({
        focus: 'first',
        popup: { 'data-open': '' },
      })
    },
  },
  {
    name: 'a key handler closing it on Shift+Tab’s keydown, an exit animation and a final focus: focus ends on that, not the trigger',
    scene: { closeOnTab: 'actions', className: 'exits', finalFocus: 'after' },
    steps: [
      ['clicked', () => click(trigger())],
      ['Shift+Tab', () => keys('{Shift>}{Tab}{/Shift}')],
      ['exited', () => wait(1200)],
    ],
    premise: (base) => {
      expect(at(base, 'Shift+Tab').focus).toBe('trigger')
      expect(at(base, 'exited')).toMatchObject({
        focus: 'after',
        popup: 'unmounted',
      })
    },
  },
  {
    name: 'a key handler closing it on Tab’s keydown, an exit animation and a final focus: focus ends past it, as Base UI’s end guard keeps it',
    scene: { closeOnTab: 'actions', className: 'exits', finalFocus: 'after' },
    steps: [
      ['clicked', () => click(trigger())],
      ['second focused', () => focus(screen.getByText('second'))],
      ['Tab', () => keys('{Tab}')],
      ['exited', () => wait(1200)],
    ],
    premise: (base) => {
      expect(at(base, 'exited')).toMatchObject({
        focus: 'after',
        popup: 'unmounted',
      })
    },
  },
]

/** Our popup itself (its element), focused. */
const focusPopupItself = () =>
  focus(
    document.querySelector(
      '[data-testid="base-popup"], [data-testid="layer-popup"]',
    ) as HTMLElement,
  )

const consumerPopovers: Script[] = [
  {
    name: 'a consumer’s Base UI popover inside it kept mounted and closed, an open collapsible in it: Escape closes ours at once',
    scene: { consumerPopover: 'kept closed, a collapsible open in it' },
    steps: [
      ['clicked', () => click(trigger())],
      ['popup focused', focusPopupItself],
      ['Escape', () => keys('{Escape}')],
    ],
    premise: (base) => {
      expect(at(base, 'popup focused').consumerOpen).toBe(false)
      expect(at(base, 'Escape').popup).toBe('unmounted')
      expect(base.changes).toEqual(['true trigger-press', 'false escape-key'])
    },
  },
  {
    name: 'a consumer’s Base UI tooltip open inside it: Escape closes ours at once (a tooltip takes no Escape of the tree)',
    scene: { consumerPopover: 'tooltip' },
    steps: [
      ['clicked', () => click(trigger())],
      ['popup focused', focusPopupItself],
      ['Escape', () => keys('{Escape}')],
    ],
    premise: (base) => {
      expect(at(base, 'popup focused').consumerOpen).toBe(true)
      expect(at(base, 'Escape').popup).toBe('unmounted')
      expect(base.changes).toEqual(['true trigger-press', 'false escape-key'])
    },
  },
  {
    name: 'a consumer’s Base UI menu open inside it, focus on the popup itself: Escape closes ours, the menu with it (Base UI’s tree gives it to the popover)',
    scene: { consumerPopover: 'menu' },
    // Base UI's mark count and ours are apart as a consumer's Base UI
    // popup closes (the known edge, UI-701)
    apart: ['marked'],
    steps: [
      ['clicked', () => click(trigger())],
      ['menu opened', () => click(screen.getByText('consumer trigger'))],
      ['popup focused', focusPopupItself],
      ['Escape', () => keys('{Escape}')],
    ],
    premise: (base) => {
      expect(at(base, 'popup focused').consumerOpen).toBe(true)
      expect(at(base, 'Escape')).toMatchObject({
        consumerOpen: false,
        popup: 'unmounted',
      })
      // The menu asks nothing: it goes with the popover
      expect(base.changes).toEqual([
        'true trigger-press',
        'consumer-true trigger-press',
        'false escape-key',
      ])
    },
  },
  {
    name: 'a consumer’s Base UI dialog (not modal) open inside it, focus on the popup itself: Escape closes ours, the dialog with it',
    scene: { consumerPopover: 'dialog' },
    // Base UI's mark count and ours are apart as a consumer's Base UI
    // popup closes (the known edge, UI-701)
    apart: ['marked'],
    steps: [
      ['clicked', () => click(trigger())],
      ['dialog opened', () => click(screen.getByText('consumer trigger'))],
      ['popup focused', focusPopupItself],
      ['Escape', () => keys('{Escape}')],
    ],
    premise: (base) => {
      expect(at(base, 'popup focused').consumerOpen).toBe(true)
      expect(at(base, 'Escape')).toMatchObject({
        consumerOpen: false,
        popup: 'unmounted',
      })
      // The dialog asks nothing: it goes with the popover
      expect(base.changes).toEqual([
        'true trigger-press',
        'consumer-true trigger-press',
        'false escape-key',
      ])
    },
  },
  {
    name: 'a consumer’s Base UI popover open inside it, focus on the popup itself: Escape closes only that one, then the next closes it',
    scene: { consumerPopover: 'inside' },
    // Base UI's mark count and ours are apart as a consumer's Base UI
    // popup closes (the known edge, UI-701)
    apart: ['marked'],
    steps: [
      ['clicked', () => click(trigger())],
      ['consumer opened', () => click(screen.getByText('consumer trigger'))],
      ['popup focused', focusPopupItself],
      ['Escape', () => keys('{Escape}')],
      ['Escape again', () => keys('{Escape}')],
    ],
    premise: (base) => {
      expect(at(base, 'consumer opened')).toMatchObject({
        consumerOpen: true,
        popup: { 'data-open': '' },
      })
      expect(at(base, 'Escape')).toMatchObject({
        consumerOpen: false,
        popup: { 'data-open': '' },
      })
      expect(at(base, 'Escape again').popup).toBe('unmounted')
      expect(base.changes).toEqual([
        'true trigger-press',
        'consumer-true trigger-press',
        'consumer-false escape-key',
        'false escape-key',
      ])
    },
  },
  {
    name: 'a consumer’s Base UI popover open inside it, its popup wrapped by its render prop: Escape closes only that one, then the next closes it',
    scene: { consumerPopover: 'wrapped by its render' },
    // Base UI's mark count and ours are apart as a consumer's Base UI
    // popup closes (the known edge, UI-701)
    apart: ['marked'],
    steps: [
      ['clicked', () => click(trigger())],
      ['consumer opened', () => click(screen.getByText('consumer trigger'))],
      ['popup focused', focusPopupItself],
      ['Escape', () => keys('{Escape}')],
      ['Escape again', () => keys('{Escape}')],
    ],
    premise: (base) => {
      expect(at(base, 'consumer opened')).toMatchObject({
        consumerOpen: true,
        popup: { 'data-open': '' },
      })
      expect(at(base, 'Escape')).toMatchObject({
        consumerOpen: false,
        popup: { 'data-open': '' },
      })
      expect(at(base, 'Escape again').popup).toBe('unmounted')
      expect(base.changes).toEqual([
        'true trigger-press',
        'consumer-true trigger-press',
        'consumer-false escape-key',
        'false escape-key',
      ])
    },
  },
  {
    name: 'a consumer’s Base UI popover open inside it, focus in that one: Escape closes only that one',
    scene: { consumerPopover: 'inside' },
    // The mark count (UI-701), and where the consumer's popover returns
    // focus: in Base UI's popup tree, to its parent popup; on its own, as
    // in ours, to its trigger (its focus manager's, not our layer's)
    apart: ['marked', 'focus'],
    steps: [
      ['clicked', () => click(trigger())],
      ['consumer opened', () => click(screen.getByText('consumer trigger'))],
      ['Escape', () => keys('{Escape}')],
    ],
    premise: (base) => {
      expect(at(base, 'consumer opened').focus).toBe('consumer first')
      expect(at(base, 'Escape')).toMatchObject({
        consumerOpen: false,
        popup: { 'data-open': '' },
      })
    },
  },
  {
    name: 'a consumer’s Base UI popover open elsewhere on the page, focus on the popup itself: Escape closes it, as it closes the other too',
    scene: { consumerPopover: 'elsewhere' },
    steps: [
      ['consumer opened', () => click(screen.getByText('consumer trigger'))],
      ['clicked', () => click(trigger())],
      ['popup focused', focusPopupItself],
      ['Escape', () => keys('{Escape}')],
    ],
    premise: (base) => {
      expect(at(base, 'clicked')).toMatchObject({ popup: { 'data-open': '' } })
      expect(at(base, 'Escape').popup).toBe('unmounted')
    },
  },
]

const scripts: Script[] = [
  ...consumerPopovers,
  ...closingOnTab,
  ...nestedClosingOnTab,
  ...reopening,
  {
    name: 'Tab from a field just before its portal (no trigger) enters the popup, open',
    scene: { host: true, noTrigger: true, defaultOpen: true },
    steps: [
      ['a frame on', settle],
      ['host focused', () => focus(screen.getByTestId(/-host$/))],
      ['Tab', () => keys('{Tab}')],
    ],
    premise: (base) => {
      expect(at(base, 'Tab')).toMatchObject({
        focus: 'first',
        popup: { 'data-open': '' },
      })
      expect(base.changes).toEqual([])
    },
  },
  {
    name: 'Tab from the trigger into a popup with nothing tabbable: it closes, focus after the trigger',
    scene: { empty: true },
    steps: [
      ['clicked', () => click(trigger())],
      ['trigger focused', () => focus(trigger())],
      ['Tab', () => keys('{Tab}')],
    ],
    premise: (base) => {
      expect(at(base, 'Tab')).toMatchObject({
        focus: 'after',
        popup: 'unmounted',
      })
      expect(base.changes).toEqual(['true trigger-press', 'false focus-out'])
    },
  },
  {
    name: 'Tab out of a nested popover whose trigger is the popup’s last: out of both, inner then outer',
    scene: { nested: true },
    steps: [
      ['clicked', () => click(trigger())],
      ['inner clicked', () => click(trigger('nested-'))],
      ['Tab', () => keys('{Tab}')],
      ['Tab out', () => keys('{Tab}')],
    ],
    premise: (base) => {
      expect(at(base, 'Tab').focus).toBe('nested-second')
      expect(at(base, 'Tab out')).toMatchObject({
        focus: 'after',
        popup: 'unmounted',
      })
      expect(base.changes).toEqual([
        'true trigger-press',
        'nested-true trigger-press',
        'nested-false focus-out',
        'false focus-out',
      ])
    },
  },
  {
    name: 'Shift+Tab out of a nested popover’s start: back to its trigger, both open',
    scene: { nested: true },
    steps: [
      ['clicked', () => click(trigger())],
      ['inner clicked', () => click(trigger('nested-'))],
      ['Shift+Tab', () => keys('{Shift>}{Tab}{/Shift}')],
    ],
    premise: (base) => {
      expect(at(base, 'Shift+Tab')).toMatchObject({
        focus: 'nested-trigger',
        popup: { 'data-open': '' },
      })
      expect(base.changes).toEqual([
        'true trigger-press',
        'nested-true trigger-press',
      ])
    },
  },
  {
    name: 'its portal a `render` element with its own id: the span owns that one',
    scene: { portalId: true },
    steps: [['clicked', () => click(trigger())]],
    premise: (base) => {
      expect(at(base, 'clicked').page).toContainEqual(
        expect.stringMatching(/^owns portal/),
      )
    },
  },
  {
    name: 'Tab from the page onto the trigger’s guard, its close canceled: the popup stays out of Tab’s order',
    scene: { cancelClose: true },
    steps: [
      ['clicked', () => click(trigger())],
      ['before focused', () => focus(screen.getByText('before'))],
      ['Tab', () => keys('{Tab}')],
    ],
    premise: (base) => {
      expect(at(base, 'before focused').firstInOrder).toBe('-1')
      expect(at(base, 'Tab')).toMatchObject({
        focus: 'before',
        firstInOrder: '-1',
        popup: { 'data-open': '' },
      })
    },
  },
  {
    name: 'a click opens it, focus moving in; another closes it, focus staying on the trigger',
    steps: [
      ['clicked', () => click(trigger())],
      ['clicked again', () => click(trigger())],
    ],
    premise: (base) => {
      expect(at(base, 'clicked')).toMatchObject({
        focus: 'first',
        trigger: {
          'aria-expanded': 'true',
          'data-popup-open': '',
          'data-pressed': '',
          controls: 'popup',
        },
        popup: { role: 'dialog', 'data-open': '', 'data-side': 'bottom' },
      })
      expect(at(base, 'clicked again')).toMatchObject({
        focus: 'trigger',
        popup: 'unmounted',
        trigger: { 'aria-expanded': 'false', controls: null },
      })
      expect(base.changes).toEqual([
        'true trigger-press',
        'false trigger-press',
      ])
    },
  },
  {
    name: 'as it mounts: its starting style, its transitions off, the keyboard’s instant',
    steps: [
      [
        'pressed',
        () =>
          act(() => {
            trigger().focus()
            trigger().click()
          }),
        'at once',
      ],
      ['opened', settle],
    ],
    premise: (base) => {
      expect(at(base, 'pressed').popup).toMatchObject({
        'data-starting-style': '',
        'data-instant': 'click',
        transition: 'none',
      })
      expect(at(base, 'opened').popup).toMatchObject({ transition: '' })
    },
  },
  {
    name: 'Enter opens it from the trigger; Escape closes it, focus back on the trigger',
    steps: [
      ['focused', () => focus(trigger())],
      ['Enter', () => keys('{Enter}')],
      ['Escape', () => keys('{Escape}')],
    ],
    premise: (base) => {
      expect(at(base, 'Enter')).toMatchObject({ focus: 'first' })
      expect(at(base, 'Escape')).toMatchObject({
        focus: 'trigger',
        popup: 'unmounted',
      })
      expect(base.changes).toEqual(['true trigger-press', 'false escape-key'])
    },
  },
  {
    name: 'an outside press closes it, focus where the press put it',
    steps: [
      ['clicked', () => click(trigger())],
      ['pressed outside', () => click(screen.getByText('after'))],
    ],
    premise: (base) => {
      expect(at(base, 'pressed outside')).toMatchObject({
        focus: 'after',
        popup: 'unmounted',
      })
      // Closed once (the press's focus move tells it first)
      expect(base.changes).toHaveLength(2)
    },
  },
  {
    name: 'Tab past its last element leaves it to the page after the trigger, closing it',
    steps: [
      ['clicked', () => click(trigger())],
      ['Tab', () => keys('{Tab}')],
      ['Tab again', () => keys('{Tab}')],
    ],
    premise: (base) => {
      expect(at(base, 'Tab')).toMatchObject({ focus: 'second' })
      expect(at(base, 'Tab again')).toMatchObject({
        focus: 'after',
        popup: 'unmounted',
      })
    },
  },
  {
    name: 'Tab past its last element with a controlled `open`: one close asked for, as Base UI’s',
    scene: { controlled: true },
    steps: [
      ['clicked', () => click(trigger())],
      ['Tab', () => keys('{Tab}')],
      ['Tab again', () => keys('{Tab}')],
    ],
    premise: (base) => {
      expect(at(base, 'Tab again')).toMatchObject({
        focus: 'after',
        popup: 'unmounted',
      })
      expect(base.changes).toEqual(['true trigger-press', 'false focus-out'])
    },
  },
  {
    name: 'a controlled `open` set false with no close asked for: its final focus told of no way it closed',
    scene: { controlled: true, finalFocus: 'record' },
    steps: [
      ['focused', () => focus(trigger())],
      ['Enter', () => keys('{Enter}')],
      [
        'closed by the page',
        async () => {
          await act(() => setOpen(false))
          await settle()
        },
      ],
    ],
    premise: (base) => {
      expect(at(base, 'closed by the page').popup).toBe('unmounted')
      expect(base.changes).toEqual(['true trigger-press', 'final focus '])
    },
  },
  {
    name: 'a controlled `open` set true by the page: its initial focus told of no way it opened',
    scene: { controlled: true, initialFocus: 'record' },
    steps: [
      [
        'opened by the page',
        async () => {
          await act(() => setOpen(true))
          await settle()
        },
      ],
    ],
    premise: (base) => {
      expect(at(base, 'opened by the page').popup).not.toBe('unmounted')
      expect(base.changes).toEqual(['initial focus '])
    },
  },
  {
    name: 'opened with Enter: its initial focus told of the keyboard',
    scene: { initialFocus: 'record' },
    steps: [
      ['focused', () => focus(trigger())],
      ['Enter', () => keys('{Enter}')],
    ],
    premise: (base) => {
      expect(base.changes).toEqual([
        'true trigger-press',
        'initial focus keyboard',
      ])
    },
  },
  {
    name: 'Shift+Tab from its first element',
    steps: [
      ['clicked', () => click(trigger())],
      ['Shift+Tab', () => keys('{Shift>}{Tab}{/Shift}')],
    ],
    premise: (base) => {
      expect(at(base, 'Shift+Tab').focus).toBe('trigger')
    },
  },
  {
    name: 'Tab from the trigger of the open popup goes into it',
    scene: { initialFocus: false },
    steps: [
      ['clicked', () => click(trigger())],
      ['Tab', () => keys('{Tab}')],
    ],
    premise: (base) => {
      expect(at(base, 'clicked').focus).toBe('trigger')
      expect(at(base, 'Tab')).toMatchObject({
        focus: 'first',
        popup: { 'data-open': '' },
      })
    },
  },
  {
    name: 'its initial and final focus: the second element as it opens, the page’s last button once it closes',
    scene: { initialFocus: 'second', finalFocus: 'after' },
    steps: [
      ['clicked', () => click(trigger())],
      ['Escape', () => keys('{Escape}')],
    ],
    premise: (base) => {
      expect(at(base, 'clicked').focus).toBe('second')
      expect(at(base, 'Escape').focus).toBe('after')
    },
  },
  {
    name: 'its final focus told how it closed: a press on its trigger, then Escape',
    scene: { finalFocus: 'record' },
    steps: [
      ['clicked', () => click(trigger())],
      ['clicked again', () => click(trigger())],
      ['Enter', () => keys('{Enter}')],
      ['Escape', () => keys('{Escape}')],
    ],
    premise: (base) => {
      expect(at(base, 'Escape')).toMatchObject({
        focus: 'trigger',
        popup: 'unmounted',
      })
      expect(
        base.changes.filter((change) => change.startsWith('final')),
      ).toHaveLength(2)
    },
  },
  {
    name: 'no final focus: focus stays where it was',
    scene: { finalFocus: false },
    steps: [
      ['clicked', () => click(trigger())],
      ['Escape', () => keys('{Escape}')],
    ],
    premise: (base) => {
      expect(at(base, 'Escape')).toMatchObject({
        focus: 'body',
        popup: 'unmounted',
      })
    },
  },
  {
    name: 'a touch’s open focuses the popup itself',
    steps: [
      [
        'tapped',
        async () => {
          await act(() => tap(trigger()))
          await settle()
        },
      ],
    ],
    premise: (base) => {
      expect(at(base, 'tapped')).toMatchObject({ focus: 'popup' })
    },
  },
  {
    name: 'modal: the page’s scroll locked, a backdrop cut out around the trigger, the page marked; a press on the backdrop closes it',
    scene: { modal: true },
    steps: [
      ['clicked', () => click(trigger())],
      [
        'backdrop pressed',
        () =>
          click(
            [
              ...document.querySelectorAll<HTMLElement>(
                '[role="presentation"]',
              ),
            ].find((element) => element.hasAttribute('data-base-ui-inert')) ??
              document.body,
          ),
      ],
    ],
    premise: (base) => {
      expect(at(base, 'clicked')).toMatchObject({
        backdrop: 'cutout',
        scrollLocked: true,
      })
      expect(at(base, 'clicked').marked.length).toBeGreaterThan(0)
      expect(at(base, 'backdrop pressed')).toMatchObject({
        backdrop: 'none',
        scrollLocked: false,
        popup: 'unmounted',
      })
    },
  },
  {
    name: 'a change canceled: it stays closed',
    scene: { cancel: true },
    steps: [['clicked', () => click(trigger())]],
    premise: (base) => {
      expect(at(base, 'clicked')).toMatchObject({
        popup: 'unmounted',
        trigger: { 'aria-expanded': 'false' },
      })
      expect(base.changes).toEqual(['true trigger-press'])
    },
  },
  {
    name: 'a trigger that isn’t a `<button>`: a button’s role, pressed by Enter and Space',
    scene: { span: true },
    steps: [
      ['focused', () => focus(trigger())],
      ['Enter', () => keys('{Enter}')],
      ['Escape', () => keys('{Escape}')],
      ['Space', () => keys(' ')],
    ],
    premise: (base) => {
      expect(at(base, 'focused').trigger).toMatchObject({
        role: 'button',
        tabindex: '0',
      })
      expect(at(base, 'Enter').popup).toMatchObject({ 'data-open': '' })
      expect(at(base, 'Space').popup).toMatchObject({ 'data-open': '' })
    },
  },
  {
    name: 'disabled: a press doesn’t open it',
    scene: { disabled: true },
    steps: [['clicked', () => click(trigger())]],
    premise: (base) => {
      expect(at(base, 'clicked')).toMatchObject({
        popup: 'unmounted',
        trigger: { disabled: '', 'data-disabled': '' },
      })
      expect(base.changes).toEqual([])
    },
  },
  {
    name: 'disabled, not a `<button>`: out of Tab’s order, and neither a press nor a key opens it',
    scene: { disabled: true, span: true },
    steps: [
      ['clicked', () => click(trigger())],
      ['focused', () => focus(trigger())],
      ['Enter', () => keys('{Enter}')],
    ],
    premise: (base) => {
      expect(at(base, 'clicked').trigger).toMatchObject({
        'aria-disabled': 'true',
        tabindex: '-1',
      })
      expect(at(base, 'Enter').popup).toBe('unmounted')
      expect(base.changes).toEqual([])
    },
  },
  {
    name: 'disabled, a link: a press doesn’t follow it',
    scene: { disabled: true, link: true },
    steps: [['clicked', () => click(trigger())]],
    premise: (base) => {
      expect(at(base, 'clicked')).toMatchObject({
        hash: '',
        popup: 'unmounted',
        trigger: { role: 'button', 'aria-disabled': 'true' },
      })
    },
  },
  {
    name: 'open as it mounts: the popup opened from its only trigger',
    scene: { defaultOpen: true },
    steps: [['a frame on', settle]],
    premise: (base) => {
      expect(at(base, 'a frame on')).toMatchObject({
        popup: { 'data-open': '' },
        trigger: { 'aria-expanded': 'true', controls: 'popup' },
      })
    },
  },
  {
    name: 'a popover inside it with no trigger of its own, open as it mounts: focus moving into it leaves ours open',
    scene: { nestedOpen: true },
    steps: [
      ['clicked', () => click(trigger())],
      ['a frame on', settle],
    ],
    premise: (base) => {
      expect(at(base, 'a frame on')).toMatchObject({
        focus: 'nested-first',
        popup: { 'data-open': '' },
      })
      expect(base.changes).toEqual(['true trigger-press'])
    },
  },
  {
    name: 'its exit: ending, mounted until its animation ends, focus back on the trigger as it closes',
    scene: { className: 'exits' },
    steps: [
      ['clicked', () => click(trigger())],
      ['Escape', () => userEvent.keyboard('{Escape}')],
      ['a frame on', () => frames(2)],
      ['exited', () => wait(1200)],
    ],
    premise: (base) => {
      expect(at(base, 'a frame on').popup).toMatchObject({
        'data-ending-style': '',
      })
      expect(at(base, 'exited').popup).toBe('unmounted')
      expect(at(base, 'exited').focus).toBe('trigger')
    },
  },
  {
    name: 'a click on its other trigger while it’s open opens it there',
    scene: { secondTrigger: true },
    steps: [
      ['clicked', () => click(trigger())],
      ['other clicked', () => click(screen.getByText('second trigger'))],
      ['other clicked again', () => click(screen.getByText('second trigger'))],
    ],
    premise: (base) => {
      expect(at(base, 'other clicked')).toMatchObject({
        trigger: { 'aria-expanded': 'false' },
        secondTrigger: { 'aria-expanded': 'true', 'data-popup-open': '' },
        popup: { 'data-open': '' },
      })
      expect(at(base, 'other clicked again').popup).toBe('unmounted')
      expect(base.changes).toEqual([
        'true trigger-press',
        'true trigger-press',
        'false trigger-press',
      ])
    },
  },
  {
    name: 'opened from its other trigger, closed, then opened by the page: from no trigger, as Base UI’s',
    scene: { secondTrigger: true, controlled: true },
    steps: [
      ['other clicked', () => click(screen.getByText('second trigger'))],
      ['Escape', () => keys('{Escape}')],
      [
        'opened by the page',
        async () => {
          await act(() => setOpen(true))
          await settle()
        },
      ],
    ],
    premise: (base) => {
      expect(at(base, 'other clicked').secondTrigger).toMatchObject({
        'aria-expanded': 'true',
      })
      expect(at(base, 'opened by the page')).toMatchObject({
        popup: { 'data-open': '' },
        trigger: { 'aria-expanded': 'false' },
        secondTrigger: { 'aria-expanded': 'false' },
      })
    },
  },
  {
    name: 'two triggers, opened by the page: from neither, as Base UI’s',
    scene: { secondTrigger: true, controlled: true },
    steps: [
      [
        'opened by the page',
        async () => {
          await act(() => setOpen(true))
          await settle()
        },
      ],
    ],
    premise: (base) => {
      expect(at(base, 'opened by the page')).toMatchObject({
        popup: { 'data-open': '' },
        trigger: { 'aria-expanded': 'false' },
        secondTrigger: { 'aria-expanded': 'false' },
      })
    },
  },
  {
    name: 'opened by a script’s click, focus on the page: Escape takes focus to the trigger once it’s gone',
    steps: [
      [
        'clicked by a script',
        () =>
          act(() => {
            trigger().click()
          }),
        'at once',
      ],
      ['a frame on', settle],
      ['Escape', () => keys('{Escape}')],
    ],
    premise: (base) => {
      expect(at(base, 'a frame on').focus).toBe('first')
      expect(at(base, 'Escape')).toMatchObject({
        popup: 'unmounted',
        focus: 'trigger',
      })
    },
  },
  {
    name: 'its trigger unmounting while it’s open: the other trigger doesn’t take it over',
    scene: { secondTrigger: true },
    steps: [
      ['clicked', () => click(trigger())],
      [
        'trigger gone',
        async () => {
          await act(() => showTrigger(false))
          await settle()
        },
      ],
    ],
    premise: (base) => {
      expect(at(base, 'trigger gone')).toMatchObject({
        popup: { 'data-open': '' },
        secondTrigger: { 'aria-expanded': 'false' },
      })
      expect(base.changes).toEqual(['true trigger-press'])
    },
  },
  {
    name: 'modal `trap-focus`: a touch outside doesn’t dismiss as it starts, but as it taps',
    scene: { modal: 'trap-focus' },
    steps: [
      ['clicked', () => click(trigger())],
      ['touch started outside', () => touchAfter('start'), 'at once'],
      ['a frame on', settle],
      [
        'tapped',
        async () => {
          await touchAfter('end')
          await settle()
        },
      ],
    ],
    premise: (base) => {
      expect(at(base, 'a frame on').popup).toMatchObject({ 'data-open': '' })
      expect(at(base, 'tapped').popup).toBe('unmounted')
      expect(base.changes).toEqual([
        'true trigger-press',
        'false outside-press',
      ])
    },
  },
  ...([false, 'trap-focus'] as const).map(
    (modal): Script => ({
      name: `a touch outside held over a second, then released, dismisses as it’s released (\`modal\` ${modal})`,
      scene: { modal },
      steps: [
        ['clicked', () => click(trigger())],
        ['touch started outside', () => touchAfter('start')],
        ['held', () => wait(1100)],
        [
          'released',
          async () => {
            await touchAfter('end')
            await settle()
          },
        ],
      ],
      premise: (base) => {
        expect(at(base, 'held').popup).toMatchObject({ 'data-open': '' })
        expect(at(base, 'released').popup).toBe('unmounted')
        expect(base.changes).toEqual([
          'true trigger-press',
          'false outside-press',
        ])
      },
    }),
  ),
  {
    name: 'its guards: around the trigger while mounted from it, and where its portal renders while open, with the span that owns the portal',
    steps: [
      ['clicked', () => click(trigger())],
      ['Escape', () => keys('{Escape}')],
    ],
    premise: (base) => {
      expect(at(base, 'rendered').page).toEqual(['before', 'trigger', 'after'])
      expect(at(base, 'clicked').page).toEqual([
        'before',
        'guard 0',
        'trigger',
        'guard 0',
        'guard 0',
        expect.stringMatching(/^owns portal/),
        'guard 0',
        'after',
      ])
      expect(at(base, 'Escape').page).toEqual(['before', 'trigger', 'after'])
    },
  },
  {
    name: 'Shift+Tab from the element after the open trigger enters the popup at its last element',
    steps: [
      ['clicked', () => click(trigger())],
      ['after focused', () => focus(screen.getByText('after'))],
      ['Shift+Tab', () => keys('{Shift>}{Tab}{/Shift}')],
    ],
    premise: (base) => {
      expect(at(base, 'Shift+Tab')).toMatchObject({
        focus: 'second',
        popup: { 'data-open': '' },
      })
      expect(base.changes).toEqual(['true trigger-press'])
    },
  },
  {
    name: 'Tab from the page before the open trigger closes it, focus staying there; then on to the trigger and past it',
    steps: [
      ['clicked', () => click(trigger())],
      ['before focused', () => focus(screen.getByText('before'))],
      ['Tab', () => keys('{Tab}')],
      ['Tab again', () => keys('{Tab}')],
      ['Tab a third time', () => keys('{Tab}')],
    ],
    premise: (base) => {
      expect(at(base, 'Tab')).toMatchObject({
        focus: 'before',
        popup: 'unmounted',
      })
      expect(at(base, 'Tab again').focus).toBe('trigger')
      expect(at(base, 'Tab a third time').focus).toBe('after')
      expect(base.changes).toEqual(['true trigger-press', 'false focus-out'])
    },
  },
  {
    name: 'Shift+Tab off the trigger of the open popup closes it, focus before it: Base UI asks twice',
    steps: [
      ['clicked', () => click(trigger())],
      ['trigger focused', () => focus(trigger())],
      ['Shift+Tab', () => keys('{Shift>}{Tab}{/Shift}')],
    ],
    premise: (base) => {
      expect(at(base, 'Shift+Tab')).toMatchObject({
        focus: 'before',
        popup: 'unmounted',
      })
      // The trigger's guard asks, and so does focus leaving the trigger
      expect(base.changes).toEqual([
        'true trigger-press',
        'false focus-out',
        'false focus-out',
      ])
    },
  },
  {
    name: 'Shift+Tab off the trigger, its close canceled: open, focus before it',
    scene: { cancelClose: true },
    steps: [
      ['clicked', () => click(trigger())],
      ['trigger focused', () => focus(trigger())],
      ['Shift+Tab', () => keys('{Shift>}{Tab}{/Shift}')],
    ],
    premise: (base) => {
      expect(at(base, 'Shift+Tab')).toMatchObject({
        focus: 'before',
        popup: { 'data-open': '' },
      })
      expect(base.changes).toEqual([
        'true trigger-press',
        'false focus-out',
        'false focus-out',
      ])
    },
  },
  {
    name: 'Tab out of its end, its close canceled: focus wraps to its first element',
    scene: { cancelClose: true },
    steps: [
      ['clicked', () => click(trigger())],
      ['Tab', () => keys('{Tab}')],
      ['Tab out', () => keys('{Tab}')],
      ['Tab again', () => keys('{Tab}')],
    ],
    premise: (base) => {
      expect(at(base, 'Tab out')).toMatchObject({
        focus: 'first',
        popup: { 'data-open': '' },
      })
      expect(at(base, 'Tab again').focus).toBe('second')
      expect(base.changes).toEqual(['true trigger-press', 'false focus-out'])
    },
  },
  {
    name: 'Tab past the page’s end passes the open popup by: to the page, then its start',
    steps: [
      ['clicked', () => click(trigger())],
      ['after focused', () => focus(screen.getByText('after'))],
      ['Tab', () => keys('{Tab}')],
      ['Tab again', () => keys('{Tab}')],
    ],
    premise: (base) => {
      expect(at(base, 'Tab')).toMatchObject({
        focus: 'body',
        popup: { 'data-open': '' },
      })
      expect(at(base, 'Tab again').focus).toBe('before')
      expect(base.changes).toEqual(['true trigger-press'])
    },
  },
  {
    name: 'modal: the same guards, and Tab out of its end closes it',
    scene: { modal: true },
    steps: [
      ['clicked', () => click(trigger())],
      ['Tab', () => keys('{Tab}')],
      ['Tab out', () => keys('{Tab}')],
    ],
    premise: (base) => {
      expect(at(base, 'clicked').page).toContain('guard 0')
      expect(at(base, 'Tab out')).toMatchObject({
        focus: 'after',
        popup: 'unmounted',
      })
    },
  },
  {
    name: 'the consumer’s backdrop: in the portal before the positioner, its presence’s attributes as it opens and closes',
    scene: { backdropPart: true, className: 'exits' },
    steps: [
      [
        'pressed',
        () =>
          act(() => {
            trigger().click()
          }),
        'at once',
      ],
      ['opened', settle],
      ['Escape', () => userEvent.keyboard('{Escape}'), 'at once'],
      ['a frame on', () => frames(2)],
      ['exited', () => wait(1200)],
    ],
    premise: (base) => {
      expect(at(base, 'pressed').backdropOfConsumer).toMatchObject({
        role: 'presentation',
        'data-open': '',
        'data-starting-style': '',
        userSelect: 'none',
        inPortal: true,
        beforePositioner: true,
      })
      expect(at(base, 'a frame on').backdropOfConsumer).toMatchObject({
        'data-closed': '',
        'data-ending-style': '',
      })
      expect(at(base, 'exited').backdropOfConsumer).toBeNull()
    },
  },
  {
    name: 'the consumer’s backdrop, kept mounted: hidden while closed; a press on it closes the popup',
    scene: { backdropPart: true, keepMounted: true },
    steps: [
      ['clicked', () => click(trigger())],
      [
        'backdrop pressed',
        () =>
          click(
            document.querySelector('[data-testid$="-backdrop-part"]') ??
              document.body,
          ),
      ],
    ],
    premise: (base) => {
      expect(at(base, 'rendered').backdropOfConsumer).toMatchObject({
        hidden: '',
        'data-closed': '',
      })
      expect(at(base, 'clicked').backdropOfConsumer).not.toHaveProperty(
        'hidden',
      )
      expect(at(base, 'backdrop pressed').backdropOfConsumer).toMatchObject({
        hidden: '',
      })
      expect(base.changes.at(-1)).toMatch(/^false /)
    },
  },
  {
    name: 'a popover inside it: Escape closes only the inner one',
    scene: { nested: true },
    of: 'nested-',
    steps: [
      ['clicked', () => click(trigger())],
      ['inner clicked', () => click(trigger('nested-'))],
      ['Escape', () => keys('{Escape}')],
    ],
    premise: (base) => {
      expect(at(base, 'inner clicked').popup).toMatchObject({ 'data-open': '' })
      expect(at(base, 'Escape')).toMatchObject({
        popup: 'unmounted',
        focus: 'nested-trigger',
      })
      expect(base.changes).toEqual([
        'true trigger-press',
        'nested-true trigger-press',
        'nested-false escape-key',
      ])
    },
  },
]

describe('our popover against Base UI’s, end to end', () => {
  for (const script of scripts) {
    it(script.name, async () => {
      const scene = script.scene ?? {}
      const base = await outcome(script, <BasePopover scene={scene} />)
      script.premise(base)
      expect(
        compared(script, await outcome(script, <OurPopover scene={scene} />)),
      ).toEqual(compared(script, base))
    })
  }
})

// ============================================================================
// Ours alone: what our trigger and root do that Base UI's don't have
// ============================================================================

/** A member's trigger that closes its open menu on `pointerdown`. */
function PressClosingTrigger(props: {
  onClick?: React.MouseEventHandler<HTMLButtonElement>
}) {
  const store = useOverlayRoot()
  const open = store.useState('open')
  const handlers = useTriggerPressClose({
    isOpen: open,
    closeAll: (reason, event) =>
      store.requestOpenChange(false, reason ?? 'trigger-press', event),
    closeOnOutsidePress: 'pointerdown',
    onPointerDown: undefined,
    onClick: props.onClick,
  })
  return (
    <OverlayTrigger data-testid="layer-trigger" {...handlers}>
      trigger
    </OverlayTrigger>
  )
}

function Popup(props: { skipKeys?: boolean }) {
  return (
    <OverlayPortal>
      <OverlayPositioner>
        <OverlayPopup
          data-testid="layer-popup"
          onKeyDown={
            props.skipKeys
              ? (event) =>
                  (
                    event as unknown as { preventBaseUIHandler: () => void }
                  ).preventBaseUIHandler()
              : undefined
          }
        >
          <button type="button">first</button>
        </OverlayPopup>
      </OverlayPositioner>
    </OverlayPortal>
  )
}

const popupOpen = () =>
  document.querySelector('[data-testid="layer-popup"][data-open]') !== null

describe('our trigger', () => {
  it('with a member’s press-close: its press closes the open popup on `pointerdown`, and the click doesn’t reopen it', async () => {
    changes.length = 0
    render(
      <OverlayRoot onOpenChange={onOpenChange({}, '')}>
        <PressClosingTrigger />
        <Popup />
      </OverlayRoot>,
    )
    await click(trigger())
    expect(popupOpen()).toBe(true)
    await click(trigger())
    expect(popupOpen()).toBe(false)
    // Closed on the press, and nothing after
    expect(changes).toEqual(['true trigger-press', 'false trigger-press'])
  })

  it('a consumer’s `preventBaseUIHandler()` on its click skips its toggle; on a key, its layer still hears it', async () => {
    changes.length = 0
    const warn = vi.spyOn(console, 'warn')
    let skip = false
    render(
      <OverlayRoot onOpenChange={onOpenChange({}, '')}>
        <OverlayTrigger
          data-testid="layer-trigger"
          onClick={(event) => {
            if (skip) {
              ;(
                event as unknown as { preventBaseUIHandler: () => void }
              ).preventBaseUIHandler()
            }
          }}
          onKeyDown={(event) => {
            ;(
              event as unknown as { preventBaseUIHandler: () => void }
            ).preventBaseUIHandler()
          }}
        >
          trigger
        </OverlayTrigger>
        <Popup />
      </OverlayRoot>,
    )
    await click(trigger())
    expect(popupOpen()).toBe(true)
    // Focus back on the trigger: Escape there reaches the layer
    await focus(trigger())
    await keys('{Escape}')
    expect(popupOpen()).toBe(false)
    skip = true
    await click(trigger())
    expect(popupOpen()).toBe(false)
    expect(changes).toEqual(['true trigger-press', 'false escape-key'])
    // The layer took the key before the page did
    expect(warn).not.toHaveBeenCalled()
    warn.mockRestore()
  })
})

describe('our popup', () => {
  it('nests a popover inside it with no trigger of its own: focus moving into it leaves ours in Tab’s order', async () => {
    render(
      <OverlayRoot>
        <OverlayTrigger data-testid="layer-trigger">trigger</OverlayTrigger>
        <OverlayPortal>
          <OverlayPositioner>
            <OverlayPopup data-testid="layer-popup">
              <button type="button">outer button</button>
              <OverlayRoot defaultOpen>
                <OverlayPortal>
                  <OverlayPositioner>
                    <OverlayPopup>
                      <button type="button">inner button</button>
                    </OverlayPopup>
                  </OverlayPositioner>
                </OverlayPortal>
              </OverlayRoot>
            </OverlayPopup>
          </OverlayPositioner>
        </OverlayPortal>
      </OverlayRoot>,
    )
    await click(trigger())
    const outer = screen.getByText('outer button')
    await focus(outer)
    await focus(screen.getByText('inner button'))
    await settle()
    // Focus hasn't left ours: its content stays tabbable
    expect(outer.hasAttribute('tabindex')).toBe(false)
    expect(popupOpen()).toBe(true)
  })

  it('a consumer’s `preventBaseUIHandler()` on its keys: its layer still hears them', async () => {
    changes.length = 0
    const warn = vi.spyOn(console, 'warn')
    render(
      <OverlayRoot onOpenChange={onOpenChange({}, '')}>
        <OverlayTrigger data-testid="layer-trigger">trigger</OverlayTrigger>
        <Popup skipKeys />
      </OverlayRoot>,
    )
    await click(trigger())
    expect(focused()).toBe('first')
    await keys('{Escape}')
    expect(popupOpen()).toBe(false)
    expect(changes).toEqual(['true trigger-press', 'false escape-key'])
    expect(warn).not.toHaveBeenCalled()
    warn.mockRestore()
  })
})

describe('a key a handler on the popup before the layer’s already took', () => {
  /** What the handler does with the key: `skip`, `prevent`, `stop`. */
  type Mode = string
  const handle = (mode: Mode) => (event: React.KeyboardEvent) => {
    if (event.key !== 'Escape') return
    if (mode.includes('prevent')) event.nativeEvent.preventDefault()
    if (mode.includes('stop')) event.stopPropagation()
    if (mode.includes('skip')) {
      ;(
        event as unknown as { preventBaseUIHandler: () => void }
      ).preventBaseUIHandler()
    }
  }

  interface Outcome {
    /** The popup is still open. */
    open: boolean
    /** The Positioner around the popup saw the key. */
    seenAbove: boolean
    /** The Base UI Dialog around it, if any, is still open. */
    dialogOpen: boolean | null
    /** The key reached the window, and whether its default was prevented. */
    atWindow: 'unreached' | 'prevented' | 'not prevented'
    /** The same, for a document listener added once the popup is open. */
    atDocument: 'unreached' | 'prevented' | 'not prevented'
  }

  let seenAbove = false
  const onAbove = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape') seenAbove = true
  }

  async function escapeIn(
    Version: React.ComponentType<{ mode: Mode }>,
    mode: Mode,
    inDialog = false,
  ): Promise<Outcome> {
    seenAbove = false
    let atWindow: Outcome['atWindow'] = 'unreached'
    const onWindow = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      atWindow = event.defaultPrevented ? 'prevented' : 'not prevented'
    }
    window.addEventListener('keydown', onWindow)
    const view = render(
      inDialog ? (
        <Dialog.Root defaultOpen modal={false}>
          <Dialog.Portal>
            <Dialog.Popup data-testid="dialog">
              <Version mode={mode} />
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ) : (
        <Version mode={mode} />
      ),
    )
    await settle()
    await click(screen.getByTestId('open'))
    await settle()
    let atDocument: Outcome['atDocument'] = 'unreached'
    const onDocument = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      atDocument = event.defaultPrevented ? 'prevented' : 'not prevented'
    }
    // Registered after the popup's dismissal (Base UI's, from its open)
    document.addEventListener('keydown', onDocument)
    await focus(screen.getByTestId('popup'))
    await keys('{Escape}')
    await settle()
    document.removeEventListener('keydown', onDocument)
    const outcome = {
      open: screen.queryByTestId('popup')?.hasAttribute('data-open') ?? false,
      seenAbove,
      dialogOpen: inDialog ? screen.queryByTestId('dialog') !== null : null,
      atWindow,
      atDocument,
    }
    window.removeEventListener('keydown', onWindow)
    view.unmount()
    return outcome
  }

  function BaseUI(props: { mode: Mode }) {
    return (
      <Popover.Root>
        <Popover.Trigger data-testid="open">trigger</Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner onKeyDown={onAbove}>
            <Popover.Popup data-testid="popup" onKeyDown={handle(props.mode)}>
              <button type="button">first</button>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    )
  }

  function Ours(props: { mode: Mode }) {
    return (
      <OverlayRoot>
        <OverlayTrigger data-testid="open">trigger</OverlayTrigger>
        <OverlayPortal>
          <OverlayPositioner onKeyDown={onAbove}>
            <OverlayPopup data-testid="popup" onKeyDown={handle(props.mode)}>
              <button type="button">first</button>
            </OverlayPopup>
          </OverlayPositioner>
        </OverlayPortal>
      </OverlayRoot>
    )
  }

  // Base UI's popup leaves a key whose handler before it both skipped its
  // handler and stopped it, as a gesture's Escape the engine ended
  // (`endHandledEvent`): it stays open. Anything less closes it, a prevented
  // default included (§6.3 rule 3). It stops a key it closes on itself, but
  // one whose handler it skipped goes on up (its dismissal closes it at the
  // document), an enclosing dialog's too
  // Base UI's outcome first: whether the popup stays open, whether the
  // Positioner around it sees the key, whether a Base UI Dialog around it
  // stays open, and what a document listener added once it's open sees
  it.each([
    [
      'its `preventBaseUIHandler()` alone',
      'skip',
      false,
      [false, true, null, 'prevented'],
    ],
    [
      'its `preventBaseUIHandler()` alone, in a Base UI Dialog: the Dialog closes too',
      'skip',
      true,
      [false, true, false, 'prevented'],
    ],
    [
      'its `preventDefault()` alone',
      'prevent',
      false,
      [false, false, null, 'unreached'],
    ],
    [
      'its `stopPropagation()` alone',
      'stop',
      false,
      [false, false, null, 'unreached'],
    ],
    [
      '`preventDefault()` and `preventBaseUIHandler()`',
      'prevent+skip',
      false,
      [false, true, null, 'prevented'],
    ],
    [
      '`stopPropagation()` and `preventDefault()`',
      'stop+prevent',
      false,
      [false, false, null, 'unreached'],
    ],
    [
      '`stopPropagation()` and `preventBaseUIHandler()`',
      'stop+skip',
      false,
      [true, false, null, 'unreached'],
    ],
    ['all three', 'stop+prevent+skip', false, [true, false, null, 'unreached']],
    [
      'nothing, in a Base UI Dialog: the Dialog stays open',
      '',
      true,
      [false, false, true, 'unreached'],
    ],
  ] as const)('%s: as Base UI’s popup', async (_, mode, inDialog, expected) => {
    const today = await escapeIn(BaseUI, mode, inDialog)
    expect([
      today.open,
      today.seenAbove,
      today.dialogOpen,
      today.atDocument,
    ]).toEqual(expected)
    const ours = await escapeIn(Ours, mode, inDialog)
    if (mode === 'skip' && inDialog) {
      // Known difference: Base UI's Dialog leaves the key to its open child
      // popover (its floating tree) and closes at the document, after it;
      // ours isn't in that tree, so the Dialog's own key handler closes it
      // as the key bubbles through it, and stops it there
      expect(ours).toEqual({ ...today, atDocument: 'unreached' })
      return
    }
    expect(ours).toEqual(today)
  })
})

describe("focus lost to the page from inside the popup (Base UI’s `restoreFocus: 'popup'`)", () => {
  /** A button that removes itself on `on`, with focus. */
  function Removable(props: { on: 'click' | 'pointerdown' }) {
    const [shown, setShown] = React.useState(true)
    if (!shown) return null
    return (
      <button
        type="button"
        data-testid="removable"
        onClick={props.on === 'click' ? () => setShown(false) : undefined}
        onPointerDown={
          props.on === 'pointerdown' ? () => setShown(false) : undefined
        }
      >
        remove
      </button>
    )
  }

  async function removeIn(
    version: 'base-ui' | 'ours',
    on: 'click' | 'pointerdown',
  ) {
    const content = <Removable on={on} />
    const view = render(
      version === 'base-ui' ? (
        <Popover.Root>
          <Popover.Trigger data-testid="open">trigger</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup data-testid="popup">{content}</Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ) : (
        <OverlayRoot>
          <OverlayTrigger data-testid="open">trigger</OverlayTrigger>
          <OverlayPortal>
            <OverlayPositioner>
              <OverlayPopup data-testid="popup">{content}</OverlayPopup>
            </OverlayPositioner>
          </OverlayPortal>
        </OverlayRoot>
      ),
    )
    await click(screen.getByTestId('open'))
    await settle()
    const removable = screen.getByTestId('removable')
    await focus(removable)
    if (on === 'click') await keys('{Enter}')
    else await click(removable)
    await settle()
    const outcome = [
      screen.queryByTestId('popup')?.hasAttribute('data-open') ?? false,
      focused(),
    ]
    view.unmount()
    return outcome
  }

  it.each([
    ['removed by its click (Enter)', 'click'],
    ['removed as it’s pressed', 'pointerdown'],
  ] as const)('the focused element %s: focus goes to the popup', async (_, on) => {
    const today = await removeIn('base-ui', on)
    expect(today).toEqual([true, 'popup'])
    expect(await removeIn('ours', on)).toEqual(today)
  })
})

describe('focus lost to the page from inside the popup, as Base UI’s focus manager has it', () => {
  type Version = 'base-ui' | 'ours'
  /**
   * A popover, controlled, with a button that's removed when `hide` is
   * called (or pressed, when `onPress` says what else the press does).
   */
  function Scene(props: {
    version: Version
    hover?: boolean
    keepMounted?: boolean
    onPress?: 'remove' | 'remove and close'
    shadow?: boolean
    controls: { hide: () => void; close: () => void }
  }) {
    const [open, setOpen] = React.useState(false)
    const [shown, setShown] = React.useState(true)
    props.controls.hide = () => setShown(false)
    props.controls.close = () => setOpen(false)
    const content = props.shadow ? (
      <ShadowButton />
    ) : (
      shown && (
        <button
          type="button"
          data-testid="removable"
          onClick={() => {
            if (!props.onPress) return
            setShown(false)
            if (props.onPress === 'remove and close') setOpen(false)
          }}
        >
          remove
        </button>
      )
    )
    return props.version === 'base-ui' ? (
      <Popover.Root open={open} onOpenChange={setOpen}>
        <Popover.Trigger data-testid="open" openOnHover={props.hover} delay={0}>
          trigger
        </Popover.Trigger>
        <Popover.Portal keepMounted={props.keepMounted}>
          <Popover.Positioner>
            <Popover.Popup data-testid="popup" className="exiting">
              {content}
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ) : (
      <OverlayRoot open={open} onOpenChange={(next) => setOpen(next)}>
        <OverlayTrigger data-testid="open" openOnHover={props.hover} delay={0}>
          trigger
        </OverlayTrigger>
        <OverlayPortal keepMounted={props.keepMounted}>
          <OverlayPositioner>
            <OverlayPopup data-testid="popup" className="exiting">
              {content}
            </OverlayPopup>
          </OverlayPositioner>
        </OverlayPortal>
      </OverlayRoot>
    )
  }

  /** A button in a shadow root, which `remove-shadow` takes out. */
  function ShadowButton() {
    const host = React.useRef<HTMLDivElement>(null)
    React.useLayoutEffect(() => {
      const root = host.current?.attachShadow({ mode: 'open' })
      if (root) root.innerHTML = '<button type="button">in shadow</button>'
    }, [])
    return <div data-testid="shadow-host" ref={host} />
  }

  const wait = (ms: number) =>
    act(() => new Promise<void>((resolve) => setTimeout(resolve, ms)))
  const where = () => [
    screen.queryByTestId('popup')?.hasAttribute('data-open') ?? 'unmounted',
    focused(),
  ]

  async function openIt(hover = false) {
    if (hover) {
      await userEvent.hover(screen.getByTestId('open'))
      await wait(100)
    } else {
      await click(screen.getByTestId('open'))
    }
    await settle()
  }

  it.each([
    ['as it exits (an exit animation running): to the popup', 'exit'],
    ['opened by a hover: left on the body', 'hover'],
    [
      'removed by the press that closes it, kept mounted: to the popup as it exits, then back to the trigger, where it stays',
      'closed',
    ],
    ['in a shadow root inside the popup: to the popup', 'shadow'],
    [
      'inside a closed popup kept mounted, shown by the page’s CSS: left on the body',
      'closed and shown',
    ],
  ] as const)('%s', async (_, scene) => {
    const style = document.head.appendChild(document.createElement('style'))
    style.textContent =
      '.exiting{transition:opacity 300ms}.exiting[data-ending-style]{opacity:0}' +
      // A consumer's CSS showing what's hidden, the closed popup too
      (scene === 'closed and shown' ? '[hidden]{display:block !important}' : '')
    const outcomes: unknown[][] = []
    for (const version of ['base-ui', 'ours'] as const) {
      const controls = { hide: () => {}, close: () => {} }
      const view = render(
        <Scene
          version={version}
          controls={controls}
          hover={scene === 'hover'}
          keepMounted={scene === 'closed' || scene === 'closed and shown'}
          onPress={scene === 'closed' ? 'remove and close' : undefined}
          shadow={scene === 'shadow'}
        />,
      )
      await openIt(scene === 'hover')
      if (scene === 'closed and shown') {
        act(() => controls.close())
        await wait(400)
        const removable = screen.getByTestId('removable')
        await focus(removable)
        expect(document.activeElement).toBe(removable)
        act(() => controls.hide())
      } else if (scene === 'shadow') {
        const host = screen.getByTestId('shadow-host')
        const button = host.shadowRoot?.querySelector('button') as HTMLElement
        await focus(button)
        act(() => button.remove())
      } else {
        await focus(screen.getByTestId('removable'))
        if (scene === 'closed') {
          await keys('{Enter}')
        } else if (scene === 'exit') {
          act(() => controls.close())
          await wait(50)
          act(() => controls.hide())
        } else {
          act(() => controls.hide())
        }
      }
      await wait(50)
      const soon = where()
      await wait(400)
      outcomes.push([...soon, ...where()])
      view.unmount()
      await userEvent.unhover(document.body)
    }
    style.remove()
    const [today, ours] = outcomes
    expect(today).toEqual(
      {
        exit: [false, 'popup', 'unmounted', 'open'],
        hover: [true, 'body', true, 'body'],
        closed: [false, 'popup', false, 'open'],
        shadow: [true, 'popup', true, 'popup'],
        'closed and shown': [false, 'body', false, 'body'],
      }[scene],
    )
    expect(ours).toEqual(today)
  })
})

/** A button in the popup that closes it on Enter, as a menu's row does. */
function ClosingRow() {
  const store = useOverlayRoot()
  return (
    <button
      type="button"
      onKeyDown={(event) => {
        if (event.key === 'Enter') {
          store.requestOpenChange(false, 'item-press', event.nativeEvent)
        }
      }}
    >
      row
    </button>
  )
}

/** Reads its root's store, for a test to ask it for a change. */
let rootStore: ReturnType<typeof useOverlayRoot> | null = null
function ReadRoot() {
  rootStore = useOverlayRoot()
  return null
}

/** A host that keeps focus, standing for the popup's trigger (an anchor). */
function AnchorHost() {
  const anchor = useOverlayAnchor()
  return (
    <input
      aria-label="host"
      data-testid="host"
      ref={anchor.ref}
      onKeyDown={anchor.onKeyDown}
    />
  )
}

describe('an anchored popup (no trigger, its anchor standing for one)', () => {
  function Anchored() {
    return (
      <div data-testid="app">
        <button type="button">before</button>
        <OverlayRoot kind="anchored" defaultOpen>
          <AnchorHost />
          <OverlayPortal>
            <OverlayPositioner>
              <OverlayPopup data-testid="layer-popup" initialFocus={false}>
                <button type="button">first</button>
                <button type="button">second</button>
              </OverlayPopup>
            </OverlayPositioner>
          </OverlayPortal>
        </OverlayRoot>
        <button type="button">after</button>
      </div>
    )
  }

  it('takes a press on its anchor as inside it', async () => {
    render(<Anchored />)
    await settle()
    await click(screen.getByTestId('host'))
    expect(focused()).toBe('host')
    expect(popupOpen()).toBe(true)
  })

  it('takes Shift+Tab out of the popup back to its anchor, open', async () => {
    render(<Anchored />)
    await settle()
    await focus(screen.getByText('first'))
    await keys('{Shift>}{Tab}{/Shift}')
    expect(focused()).toBe('host')
    expect(popupOpen()).toBe(true)
  })

  it('takes Tab out of the popup past its anchor, closing it', async () => {
    render(<Anchored />)
    await settle()
    await focus(screen.getByText('second'))
    await keys('{Tab}')
    expect(focused()).toBe('after')
    expect(popupOpen()).toBe(false)
  })
})

// ============================================================================
// A popover inside a dialog that traps focus: Tab past the popover's end
// closes it, and goes round to the dialog's first element, as Base UI's
// ============================================================================

/** Above its backdrop, as a dialog sits. */
const DIALOG_STYLE: React.CSSProperties = {
  position: 'fixed',
  top: 120,
  left: 40,
  width: 200,
}

function BaseDialogWithPopover() {
  return (
    <Dialog.Root>
      <Dialog.Trigger data-testid="dialog-trigger">dialog</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Popup data-testid="dialog" style={DIALOG_STYLE}>
          <button type="button">dialog first</button>
          <BasePopover scene={{}} />
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

/** A modal dialog on our layer (the Dialog kind's settings), our popover inside. */
function OurDialogWithPopover() {
  const [open, setOpenDialog] = React.useState(false)
  const triggerRef = React.useRef<HTMLButtonElement>(null)
  const popupRef = React.useRef<HTMLDivElement>(null)
  const { layer, popupProps, triggerProps, focusGuards } = useLayer({
    ...modalSettings('dialog', true),
    open,
    contains: (target) =>
      !!(
        triggerRef.current?.contains(target) ||
        popupRef.current?.contains(target)
      ),
    getPopup: () => popupRef.current,
    getTrigger: () => triggerRef.current,
    onDismiss: () => {
      setOpenDialog(false)
      return 'applied'
    },
  })
  return (
    <>
      <button
        type="button"
        ref={triggerRef}
        data-testid="dialog-trigger"
        {...triggerProps}
        onClick={() => setOpenDialog(true)}
      >
        dialog
      </button>
      {open &&
        createPortal(
          <div data-layer-portal="">
            {focusGuards && <span {...focusGuards.start} />}
            <div
              ref={popupRef}
              role="dialog"
              tabIndex={-1}
              data-testid="dialog"
              style={DIALOG_STYLE}
              {...popupProps}
            >
              <LayerContext.Provider value={layer}>
                <button type="button">dialog first</button>
                <OurPopover scene={{}} />
              </LayerContext.Provider>
            </div>
            {focusGuards && <span {...focusGuards.end} />}
          </div>,
          document.body,
        )}
    </>
  )
}

describe('our popover inside a dialog that traps focus, against Base UI’s', () => {
  it('takes Tab past the popover’s end round to the dialog’s first element, the dialog open', async () => {
    const run = async (page: React.ReactNode) => {
      changes.length = 0
      const view = render(<div data-testid="app">{page}</div>)
      await click(screen.getByTestId('dialog-trigger'))
      await click(trigger())
      await keys('{Tab}')
      const inPopover = focused()
      await keys('{Tab}')
      const result = {
        inPopover,
        focus: focused(),
        dialogOpen: document.querySelector('[data-testid="dialog"]') !== null,
        popoverOpen: popupOpen(),
        changes: [...changes],
      }
      view.unmount()
      view.container.remove()
      await settle()
      return result
    }
    const base = await run(<BaseDialogWithPopover />)
    expect(base).toMatchObject({
      inPopover: 'second',
      focus: 'dialog first',
      dialogOpen: true,
    })
    expect(await run(<OurDialogWithPopover />)).toEqual(base)
  })
})

describe('our guards, tabbable as under VoiceOver on WebKit', () => {
  it('takes Tab out of the popup’s end past its outer guards, to the element after them', async () => {
    render(
      <div data-testid="app">
        <OurPopover scene={{}} />
        <button type="button">after</button>
      </div>,
    )
    await click(trigger())
    // A `role="button"` guard isn't `aria-hidden`: Tab could land on it
    for (const guard of document.querySelectorAll(
      '[data-testid="app"] [data-layer-focus-guard]',
    )) {
      guard.removeAttribute('aria-hidden')
    }
    await focus(screen.getByText('second'))
    await keys('{Tab}')
    expect(focused()).toBe('after')
    expect(popupOpen()).toBe(false)
  })
})

describe('our root’s layer', () => {
  it('reads what closed it from the change asked for: a hover’s leaving doesn’t take focus back', async () => {
    render(
      <OverlayRoot>
        <ReadRoot />
        <OverlayTrigger data-testid="layer-trigger">trigger</OverlayTrigger>
        <Popup />
      </OverlayRoot>,
    )
    await click(trigger())
    expect(focused()).toBe('first')
    await act(() => {
      rootStore?.requestOpenChange(
        false,
        'trigger-hover',
        new MouseEvent('mouseleave'),
      )
    })
    await settle()
    expect(popupOpen()).toBe(false)
    // As Base UI's: its popup gone, focus with it, not back on the trigger
    expect(focused()).toBe('body')
  })

  it('a close a key made returns focus once the key is over: Enter on a row doesn’t press the trigger', async () => {
    changes.length = 0
    render(
      <OverlayRoot onOpenChange={onOpenChange({}, '')}>
        <OverlayTrigger data-testid="layer-trigger">trigger</OverlayTrigger>
        <OverlayPortal>
          <OverlayPositioner>
            <OverlayPopup data-testid="layer-popup">
              <ClosingRow />
            </OverlayPopup>
          </OverlayPositioner>
        </OverlayPortal>
      </OverlayRoot>,
    )
    await focus(trigger())
    await keys('{Enter}')
    expect(focused()).toBe('row')
    await keys('{Enter}')
    expect(popupOpen()).toBe(false)
    expect(focused()).toBe('trigger')
    expect(changes).toEqual(['true trigger-press', 'false item-press'])
  })

  it('opens only once its popup is on the page', async () => {
    changes.length = 0
    function Page(props: { popup: boolean }) {
      return (
        <OverlayRoot defaultOpen onOpenChange={onOpenChange({}, '')}>
          <OverlayTrigger data-testid="layer-trigger">trigger</OverlayTrigger>
          {props.popup && <Popup />}
        </OverlayRoot>
      )
    }
    const view = render(<Page popup={false} />)
    await settle()
    await keys('{Escape}')
    // No layer to hear it
    expect(changes).toEqual([])

    view.rerender(<Page popup />)
    await settle()
    expect(popupOpen()).toBe(true)
    await keys('{Escape}')
    expect(changes).toEqual(['false escape-key'])
  })
})
