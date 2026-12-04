import { describe, expect, it, vi } from 'vitest'
import type { OpenRequestResult } from '../controllers/open-change.js'
import { createFakeClock } from '../platform/clock.js'
import { createLayer, type LayerDismissal, type LayerOptions } from './layer.js'
import { ARIA_HIDDEN, BASE_UI_MARKER, markOutside } from './mark-outside.js'
import {
  type LayerKind,
  type LayerModal,
  modalSettings,
  NO_MODAL_EFFECTS,
} from './modal.js'
import { createFakePage, type FakeEvent, FakeNode } from './test-helpers.js'

type Page = ReturnType<typeof createFakePage>

/**
 * A layer with a trigger and a popup on `page`, which records the
 * dismissals it asks for and answers `result`.
 */
function setup(
  page: Page = createFakePage(),
  options: Partial<LayerOptions<FakeNode, FakeEvent>> & {
    result?: OpenRequestResult
    trigger?: FakeNode
  } = {},
) {
  const clock = createFakeClock()
  const trigger = options.trigger ?? page.node(page.body, 'trigger')
  const popup = page.node(page.body, 'popup')
  const item = page.node(popup, 'item')
  // On the page before the layer opens
  const outside = page.node(page.body, 'outside')
  const dismissals: Array<LayerDismissal<FakeEvent>> = []
  const layer = createLayer<FakeNode, FakeEvent>({
    environment: () => page.environment,
    clock,
    contains: (target) => trigger.contains(target) || popup.contains(target),
    getPopup: () => popup,
    getTrigger: () => trigger,
    ...options,
    onDismiss: (dismissal) => {
      dismissals.push(dismissal)
      return options.onDismiss?.(dismissal) ?? options.result ?? 'applied'
    },
  })
  return { page, clock, layer, trigger, popup, item, outside, dismissals }
}

const reasons = (dismissals: Array<LayerDismissal<FakeEvent>>) =>
  dismissals.map((dismissal) => dismissal.reason)

describe('the stack', () => {
  it('makes the last layer opened topmost, and the one before it once that closes', () => {
    const page = createFakePage()
    const first = setup(page)
    const second = setup(page)
    const told = vi.fn()
    first.layer.subscribe(told)

    first.layer.open()
    expect(first.layer.getSnapshot()).toMatchObject({
      open: true,
      topmost: true,
    })
    second.layer.open()
    expect(first.layer.getSnapshot().topmost).toBe(false)
    expect(second.layer.getSnapshot().topmost).toBe(true)

    second.layer.close()
    expect(first.layer.getSnapshot().topmost).toBe(true)
    expect(second.layer.getSnapshot()).toMatchObject({
      open: false,
      topmost: false,
    })
    expect(told).toHaveBeenCalledTimes(3)
  })

  it('nests a layer in the innermost open layer holding its trigger, which holds what it holds', () => {
    const page = createFakePage()
    const outer = setup(page)
    // A select in the menu's popup
    const inner = setup(page, { trigger: page.node(outer.item) })
    outer.layer.open()
    inner.layer.open()

    expect(inner.layer.parent).toBe(outer.layer)
    expect(outer.layer.contains(inner.item)).toBe(true)

    page.pointerdown(inner.item)
    expect(outer.dismissals).toEqual([])
    expect(inner.dismissals).toEqual([])

    // Outside both: each layer hears it
    page.pointerdown(page.node())
    expect(reasons(outer.dismissals)).toEqual(['outside-press'])
    expect(reasons(inner.dismissals)).toEqual(['outside-press'])

    inner.layer.close()
    expect(outer.layer.contains(inner.item)).toBe(false)
    expect(inner.layer.parent).toBeNull()
  })

  it('takes the parent it is given over the one its trigger is in', () => {
    const page = createFakePage()
    const root = setup(page)
    const other = setup(page)
    // A submenu, its trigger in the root's popup, nested in `other`
    const submenu = setup(page, {
      trigger: page.node(root.item),
      parent: other.layer,
    })
    root.layer.open()
    other.layer.open()
    submenu.layer.open()

    expect(submenu.layer.parent).toBe(other.layer)
    expect(other.layer.contains(submenu.item)).toBe(true)
    expect(root.layer.contains(submenu.item)).toBe(false)

    // Or none
    const independent = setup(page, {
      trigger: page.node(root.item),
      parent: null,
    })
    independent.layer.open()
    expect(independent.layer.parent).toBeNull()
  })

  it('keeps a layer under a layer nested in it that opened first', () => {
    const page = createFakePage()
    const parent = setup(page)
    const child = setup(page, { parent: parent.layer })
    // A UI framework's effects open a child before its parent
    child.layer.open()
    parent.layer.open()

    expect(child.layer.getSnapshot().topmost).toBe(true)
    expect(parent.layer.getSnapshot().topmost).toBe(false)
  })

  it('reads its page as it opens, not as it is made', () => {
    const page = createFakePage()
    const environment = vi.fn(() => page.environment)
    const { layer } = setup(page, { environment })
    expect(environment).not.toHaveBeenCalled()

    layer.open()
    expect(environment).toHaveBeenCalledTimes(1)
    expect(page.listening()).toBe(1)
  })

  it('keeps a page of its own per scope', () => {
    const first = setup()
    const second = setup()
    first.layer.open()
    second.layer.open()

    expect(first.layer.getSnapshot().topmost).toBe(true)
    expect(second.layer.getSnapshot().topmost).toBe(true)
  })

  it('listens only while open, and stops for good once disposed', () => {
    const { page, layer, dismissals } = setup()
    page.pointerdown(page.node())
    expect(page.listening()).toBe(0)

    layer.open()
    expect(page.listening()).toBe(1)
    layer.dispose()
    expect(page.listening()).toBe(0)
    expect(
      layer.handle({
        type: 'focusout',
        target: null,
        relatedTarget: null,
        event: { type: 'focusout', defaultPrevented: false },
      }),
    ).toBe(false)
    expect(dismissals).toEqual([])
  })

  it('asks to be dismissed, and stays open until it is closed', () => {
    const { page, layer, dismissals } = setup()
    layer.open()
    page.pointerdown(page.node())

    expect(reasons(dismissals)).toEqual(['outside-press'])
    expect(layer.getSnapshot().open).toBe(true)
  })
})

describe('an outside press (pointerdown)', () => {
  // UI-803: its cover keeps taking the press that dismissed it until the
  // press is over, so the press's click lands on it, not on what's under
  it('holds its cover through the press that dismissed it, while its page follows the press, told as it starts and ends', () => {
    const { page, layer } = setup()
    const told = vi.fn()
    layer.subscribe(told)
    layer.open()
    told.mockClear()
    const press = page.pointerdown(page.node())

    expect(page.held.map(({ event }) => event)).toEqual([press])
    expect(layer.holdsPress()).toBe(true)
    expect(told).toHaveBeenCalled()

    told.mockClear()
    page.held[0]?.end()
    expect(layer.holdsPress()).toBe(false)
    expect(told).toHaveBeenCalledTimes(1)
  })

  it('stops holding a press as it opens again', () => {
    const { page, layer } = setup()
    layer.open()
    page.pointerdown(page.node())
    layer.close()
    layer.open()

    expect(layer.holdsPress()).toBe(false)
    expect(page.held[0]?.stopped).toBe(true)
    // Its end, late, changes nothing
    page.held[0]?.end()
    expect(layer.holdsPress()).toBe(false)
  })

  it('holds nothing when its page doesn’t follow the press, on Escape, or for a dismissal that didn’t go through', () => {
    const unfollowed = setup()
    unfollowed.page.setHolding(false)
    unfollowed.layer.open()
    unfollowed.page.pointerdown(unfollowed.page.node())
    expect(unfollowed.layer.holdsPress()).toBe(false)

    const escaped = setup()
    escaped.layer.open()
    escaped.page.escape()
    expect(reasons(escaped.dismissals)).toEqual(['escape-key'])
    expect(escaped.page.held).toEqual([])

    const refused = setup(createFakePage(), { result: 'refused' })
    refused.layer.open()
    refused.page.pointerdown(refused.page.node())
    expect(reasons(refused.dismissals)).toEqual(['outside-press'])
    expect(refused.page.held).toEqual([])
    expect(refused.layer.holdsPress()).toBe(false)
  })

  it('dismisses with the press, once it reaches its target', () => {
    const { page, layer, dismissals } = setup()
    layer.open()
    const outside = page.node()

    const event = page.pointerdown(outside, {
      onTheWay: () => expect(dismissals).toEqual([]),
    })

    expect(dismissals).toEqual([{ reason: 'outside-press', event }])
  })

  it('dismisses on a pen as it starts, and on a touch only as it taps or moves away, as Base UI’s “sloppy” press', () => {
    const { page, layer, outside, dismissals } = setup()
    layer.open()
    page.pointerdown(page.node(), { pointerType: 'pen' })
    expect(reasons(dismissals)).toEqual(['outside-press'])

    // A touch starting outside (a scroll, a long press) doesn't at once
    page.pointerdown(outside, { pointerType: 'touch' })
    page.dispatch({
      type: 'touchstart',
      target: outside,
      point: { x: 0, y: 0 },
    })
    expect(dismissals).toHaveLength(1)
    // It dismisses once it moves away
    const move = page.dispatch({
      type: 'touchmove',
      target: outside,
      point: { x: 0, y: 11 },
    })
    expect(dismissals.at(-1)).toEqual({ reason: 'outside-press', event: move })

    // Or as it taps, on its compatibility mousedown
    const mousedown = page.tap(outside)
    expect(dismissals.at(-1)).toEqual({
      reason: 'outside-press',
      event: mousedown,
    })
    expect(dismissals).toHaveLength(3)
  })

  it("doesn't dismiss for a press inside it, on its trigger, or on an exempt element", () => {
    const page = createFakePage()
    const exempt = page.node()
    const { layer, trigger, item, dismissals } = setup(page, {
      isExempt: (target) => exempt.contains(target),
    })
    layer.open()

    page.pointerdown(item)
    page.pointerdown(trigger)
    page.pointerdown(page.node(exempt))

    expect(dismissals).toEqual([])
  })

  it("doesn't dismiss for a press a part claimed, nor for the focus-out it causes", () => {
    const claimed = new WeakSet<FakeEvent>()
    const { page, layer, item, dismissals } = setup(undefined, {
      claimed: (event) => claimed.has(event),
    })
    layer.open()
    // A consumer's popover, portaled out of the popup
    const portaled = page.node()

    page.pointerdown(portaled, { onTheWay: (event) => claimed.add(event) })
    page.focusout(item, portaled)

    expect(dismissals).toEqual([])
  })

  it('a press claimed from outside the layer (`pressClaimed`) is no outside press; the focus-out it causes dismisses it', () => {
    const claimed = new WeakSet<FakeEvent>()
    const { page, layer, item, dismissals } = setup(undefined, {
      pressClaimed: (event) => claimed.has(event),
    })
    layer.open()
    // An element of the menu tree, outside the popup
    const tree = page.node()

    page.pointerdown(tree, { onTheWay: (event) => claimed.add(event) })
    expect(dismissals).toEqual([])
    page.focusout(item, tree)

    expect(reasons(dismissals)).toEqual(['focus-out'])
  })

  it('reports a press once: a focus-out it causes first reports it', () => {
    const { page, layer, item, dismissals } = setup()
    layer.open()
    const outside = page.node()

    // An ancestor stops the press on its way: it's decided after the
    // dispatch, after the focus move it causes
    const press = page.pointerdown(outside, { stopped: true })
    const focusout = page.focusout(item, outside)
    page.finish(press)

    expect(dismissals).toEqual([
      { reason: 'focus-out', event: focusout, outsidePress: press },
    ])
  })

  it('reports a focus-out after a press it already reported as a focus-out', () => {
    const { page, layer, item, dismissals } = setup(undefined, {
      result: 'canceled',
    })
    layer.open()
    const outside = page.node()

    const press = page.pointerdown(outside)
    const focusout = page.focusout(item, outside)

    expect(dismissals).toEqual([
      { reason: 'outside-press', event: press },
      { reason: 'focus-out', event: focusout },
    ])
  })

  it('dismisses on a click no press made (a virtual one: a script’s, a key’s), as Base UI’s popover’s click; not inside it, on its trigger or on an exempt element', () => {
    const page = createFakePage()
    const exempt = page.node()
    const { layer, trigger, item, outside, dismissals } = setup(page, {
      isExempt: (target) => exempt.contains(target),
    })
    layer.open()

    page.dispatch({ type: 'click', target: item, virtual: true })
    page.dispatch({ type: 'click', target: trigger, virtual: true })
    page.dispatch({ type: 'click', target: page.node(exempt), virtual: true })
    expect(dismissals).toEqual([])

    const click = page.dispatch({
      type: 'click',
      target: outside,
      virtual: true,
    })
    expect(dismissals).toEqual([{ reason: 'outside-press', event: click }])
  })

  it('asks once for a mouse’s press and its click, its dismissal canceled too', () => {
    const { page, layer, outside, dismissals } = setup(undefined, {
      result: 'canceled',
    })
    layer.open()

    const press = page.dispatch({
      type: 'pointerdown',
      target: outside,
      pointerType: 'mouse',
      button: 0,
    })
    page.dispatch({ type: 'mousedown', target: outside })
    page.dispatch({ type: 'pointerup', target: outside })
    page.dispatch({ type: 'click', target: outside, virtual: false })

    expect(dismissals).toEqual([{ reason: 'outside-press', event: press }])
  })

  // UI-801: a dialog's backdrop part, as Base UI's dialog decides a press
  // on it; the part's own handler takes its `pointerdown`
  it('pointerdown mode: a press on an element decided by its click asks nothing as it goes down, and asks with its click', () => {
    const page = createFakePage()
    const part = page.node(page.body, 'backdrop part')
    const { layer, outside, dismissals } = setup(page, {
      outsidePress: 'pointerdown',
      decidedByClick: (target) => part.contains(target),
    })
    layer.open()

    page.dispatch({
      type: 'pointerdown',
      target: part,
      pointerType: 'mouse',
      button: 0,
    })
    page.dispatch({ type: 'mousedown', target: part })
    expect(dismissals).toEqual([])
    page.dispatch({ type: 'pointerup', target: part })
    const click = page.dispatch({ type: 'click', target: part, virtual: false })
    expect(dismissals).toEqual([{ reason: 'outside-press', event: click }])

    // Elsewhere, still as it goes down
    const press = page.pointerdown(outside)
    expect(dismissals.at(-1)).toEqual({ reason: 'outside-press', event: press })
  })

  it('asks once for a touch’s tap: its click is no other', () => {
    const { page, layer, outside, dismissals } = setup(undefined, {
      result: 'canceled',
    })
    layer.open()

    const mousedown = page.tap(outside)

    expect(dismissals).toEqual([{ reason: 'outside-press', event: mousedown }])
  })

  it('takes no click of a press inside it released outside', () => {
    const { page, layer, item, outside, dismissals } = setup()
    layer.open()

    page.dispatch({
      type: 'pointerdown',
      target: item,
      pointerType: 'mouse',
      button: 0,
    })
    page.dispatch({ type: 'pointerup', target: outside })
    page.dispatch({ type: 'click', target: outside, virtual: false })

    expect(dismissals).toEqual([])
  })

  for (const mode of ['pointerdown', 'click'] as const) {
    it(`${mode} mode: an outside click after a press inside released inside dismisses (a label in it clicking a control outside), once; not after a press released outside, nor a touch’s`, () => {
      const { page, layer, item, outside, dismissals } = setup(undefined, {
        outsidePress: mode,
      })
      layer.open()
      const pressInside = (pointerType: string, releasedOn: typeof item) => {
        page.dispatch({
          type: 'pointerdown',
          target: item,
          pointerType,
          button: 0,
        })
        page.dispatch({ type: 'pointerup', target: releasedOn })
      }

      // Dragged out: its click isn't an outside one
      pressInside('mouse', outside)
      page.dispatch({ type: 'click', target: outside, virtual: false })
      // A touch's click never dismisses (Base UI's "sloppy" touch)
      pressInside('touch', item)
      page.dispatch({ type: 'click', target: item, virtual: false })
      page.dispatch({ type: 'click', target: outside, virtual: false })
      expect(dismissals).toEqual([])

      // Released inside: the label's own click, then the one it forwards
      pressInside('mouse', item)
      page.dispatch({ type: 'click', target: item, virtual: false })
      const forwarded = page.dispatch({
        type: 'click',
        target: outside,
        virtual: false,
      })
      expect(dismissals).toEqual([
        { reason: 'outside-press', event: forwarded },
      ])
    })
  }

  it('sloppy mode: dismisses a mouse’s press as it starts, never a click (a virtual one, or after a press inside released inside), and a touch as it taps', () => {
    const { page, layer, item, outside, dismissals } = setup(undefined, {
      outsidePress: 'sloppy',
    })
    layer.open()

    page.dispatch({ type: 'click', target: outside, virtual: true })
    page.dispatch({
      type: 'pointerdown',
      target: item,
      pointerType: 'mouse',
      button: 0,
    })
    page.dispatch({ type: 'pointerup', target: item })
    page.dispatch({ type: 'click', target: outside, virtual: false })
    expect(dismissals).toEqual([])

    const press = page.pointerdown(outside)
    expect(dismissals).toEqual([{ reason: 'outside-press', event: press }])
    const mousedown = page.tap(outside)
    expect(dismissals.at(-1)).toEqual({
      reason: 'outside-press',
      event: mousedown,
    })
  })

  it('takes no press with outsidePress false, or once it closed', () => {
    const { page, layer, dismissals } = setup(undefined, {
      outsidePress: false,
    })
    layer.open()
    page.pointerdown(page.node())

    layer.configure({ outsidePress: 'pointerdown' })
    const press = page.pointerdown(page.node(), { stopped: true })
    layer.close()
    page.finish(press)

    expect(dismissals).toEqual([])
  })
})

describe('an outside press (click)', () => {
  function clickSetup(options: Parameters<typeof setup>[1] = {}) {
    const context = setup(undefined, { outsidePress: 'click', ...options })
    context.layer.open()
    return context
  }

  it("dismisses a mouse's press with its click, not as it starts", () => {
    const { page, outside, dismissals } = clickSetup()

    page.pointerdown(outside)
    page.dispatch({ type: 'mousedown', target: outside })
    page.dispatch({ type: 'pointerup', target: outside })
    expect(dismissals).toEqual([])

    const click = page.dispatch({
      type: 'click',
      target: outside,
      virtual: false,
    })
    expect(dismissals).toEqual([{ reason: 'outside-press', event: click }])
  })

  it('ignores a click no press made while open (the release of the press that opened it), but not a virtual one', () => {
    const { page, outside, dismissals } = clickSetup()

    page.dispatch({ type: 'click', target: outside, virtual: false })
    expect(dismissals).toEqual([])

    page.dispatch({ type: 'click', target: outside, virtual: true })
    expect(reasons(dismissals)).toEqual(['outside-press'])
  })

  it('ignores the click of a cancelled press', () => {
    const { page, outside, dismissals } = clickSetup()

    page.pointerdown(outside)
    page.dispatch({ type: 'pointercancel', target: outside })
    page.dispatch({ type: 'click', target: outside, virtual: false })

    expect(dismissals).toEqual([])
  })

  it('ignores the click of a press that started inside, then dismisses on the next', () => {
    const { page, item, outside, dismissals } = clickSetup()

    page.pointerdown(item)
    page.dispatch({ type: 'pointerup', target: outside })
    page.dispatch({ type: 'click', target: outside, virtual: false })
    expect(dismissals).toEqual([])

    page.click(outside)
    expect(reasons(dismissals)).toEqual(['outside-press'])
  })

  it('ignores a click right after a prevented press from inside, but not a later one', () => {
    const { page, clock, item, outside, dismissals } = clickSetup()
    const prevent = (event: FakeEvent) => {
      event.defaultPrevented = true
    }

    page.pointerdown(item, { onTheWay: prevent })
    page.dispatch({ type: 'pointerup', target: outside })
    page.dispatch({ type: 'click', target: outside, virtual: false })
    expect(dismissals).toEqual([])

    page.pointerdown(item, { onTheWay: prevent })
    page.dispatch({ type: 'pointerup', target: outside })
    clock.advance(0)
    page.dispatch({ type: 'click', target: outside, virtual: false })
    expect(reasons(dismissals)).toEqual(['outside-press'])
  })

  it('ignores a press on a scrollbar, on an element put on the page while open, and one a part claimed', () => {
    const claimed = new WeakSet<FakeEvent>()
    const { page, outside, dismissals } = clickSetup({
      claimed: (event) => claimed.has(event),
    })
    // A toast that appeared while the layer was open
    const injected = page.node(page.node())

    page.click(outside, { scrollbar: true })
    page.click(injected)
    page.click(outside, { onTheWay: (event) => claimed.add(event) })
    expect(dismissals).toEqual([])

    page.click(outside)
    expect(reasons(dismissals)).toEqual(['outside-press'])
  })

  it('dismisses a tap with its mousedown, never its click', () => {
    const { page, outside, dismissals } = clickSetup()

    // A touch's click alone (no compatibility mousedown) doesn't dismiss
    page.pointerdown(outside, { pointerType: 'touch' })
    page.dispatch({ type: 'click', target: outside, virtual: false })
    expect(dismissals).toEqual([])

    const mousedown = page.tap(outside)

    expect(dismissals).toEqual([{ reason: 'outside-press', event: mousedown }])
  })

  it('dismisses for a touch held a second, released as browsers do (touchend before its mousedown), on its mousedown, as Base UI’s', () => {
    const { page, clock, outside, dismissals } = clickSetup()

    const mousedown = page.tap(outside, { held: () => clock.advance(1000) })
    expect(dismissals).toEqual([{ reason: 'outside-press', event: mousedown }])
  })

  it("doesn't dismiss for a touch held a second, on a mousedown while it's still held, nor as it ends", () => {
    const { page, clock, outside, dismissals } = clickSetup()

    page.pointerdown(outside, { pointerType: 'touch' })
    page.dispatch({
      type: 'touchstart',
      target: outside,
      point: { x: 0, y: 0 },
    })
    page.dispatch({ type: 'touchmove', target: outside, point: { x: 0, y: 6 } })
    clock.advance(1000)
    page.dispatch({ type: 'mousedown', target: outside })
    page.dispatch({ type: 'touchend', target: outside, point: null })
    expect(dismissals).toEqual([])
  })

  it('dismisses on a virtual click after a touch', () => {
    const { page, item, outside, dismissals } = clickSetup()

    page.tap(item)
    const click = page.dispatch({
      type: 'click',
      target: outside,
      virtual: true,
    })

    expect(dismissals).toEqual([{ reason: 'outside-press', event: click }])
  })

  it('counts a press from the trigger released outside as outside: only the popup starts one inside', () => {
    const { page, trigger, outside, dismissals } = clickSetup()

    page.pointerdown(trigger)
    page.dispatch({ type: 'pointerup', target: outside })
    const click = page.dispatch({
      type: 'click',
      target: outside,
      virtual: false,
    })

    expect(dismissals).toEqual([{ reason: 'outside-press', event: click }])
  })

  it('drops a click still waiting on its dispatch when the layer closes, and once disposed', () => {
    const { page, layer, outside, dismissals } = clickSetup()
    const virtualClick = () =>
      page.dispatch(
        { type: 'click', target: outside, virtual: true },
        { stopped: true },
      )

    const first = virtualClick()
    layer.close()
    layer.open()
    page.finish(first)

    const second = virtualClick()
    layer.dispose()
    page.finish(second)

    expect(dismissals).toEqual([])
  })

  it('dismisses a swipe away as it moves past 10px, and one past 5px as it ends', () => {
    const { page, outside, dismissals } = clickSetup()
    const start = {
      type: 'touchstart',
      target: outside,
      point: { x: 0, y: 0 },
    } as const

    page.dispatch(start)
    page.dispatch({ type: 'touchmove', target: outside, point: { x: 6, y: 6 } })
    expect(dismissals).toEqual([])
    const move = page.dispatch({
      type: 'touchmove',
      target: outside,
      point: { x: 0, y: 11 },
    })
    expect(dismissals).toEqual([{ reason: 'outside-press', event: move }])

    page.dispatch(start)
    page.dispatch({ type: 'touchmove', target: outside, point: { x: 0, y: 6 } })
    const end = page.dispatch({
      type: 'touchend',
      target: outside,
      point: null,
    })
    expect(dismissals.at(-1)).toEqual({ reason: 'outside-press', event: end })
    expect(dismissals).toHaveLength(2)
  })

  it('reports a press once: a focus-out it causes first reports it, and its click then doesn’t', () => {
    const { page, item, outside, dismissals } = clickSetup()

    const press = page.pointerdown(outside)
    page.focusout(item, outside)
    page.dispatch({ type: 'pointerup', target: outside })
    page.dispatch({ type: 'click', target: outside, virtual: false })

    expect(dismissals).toHaveLength(1)
    expect(dismissals[0]).toMatchObject({
      reason: 'focus-out',
      outsidePress: press,
    })
  })
})

// Base UI's dismissal decides each press on its target: one a listener on
// its way stopped before it doesn't dismiss
describe('an outside press stopped before its target', () => {
  const before = { stoppedBeforeTarget: true }

  it("doesn't dismiss for a click, in click mode, nor once its dispatch is over; one stopped past its target does then", () => {
    const { page, layer, outside, dismissals } = setup(undefined, {
      outsidePress: 'click',
    })
    layer.open()

    page.pointerdown(outside)
    page.dispatch({ type: 'pointerup', target: outside })
    const stopped = page.dispatch(
      { type: 'click', target: outside, virtual: false },
      before,
    )
    page.finish(stopped)
    expect(dismissals).toEqual([])

    page.pointerdown(outside)
    page.dispatch({ type: 'pointerup', target: outside })
    const click = page.dispatch(
      { type: 'click', target: outside, virtual: false },
      { stopped: true },
    )
    expect(dismissals).toEqual([])
    page.finish(click)
    expect(dismissals).toEqual([{ reason: 'outside-press', event: click }])
  })

  it("doesn't dismiss for a click no press made, in pointerdown mode", () => {
    const { page, layer, outside, dismissals } = setup()
    layer.open()

    const stopped = page.dispatch(
      { type: 'click', target: outside, virtual: true },
      before,
    )
    page.finish(stopped)
    expect(dismissals).toEqual([])

    const click = page.dispatch({
      type: 'click',
      target: outside,
      virtual: true,
    })
    expect(dismissals).toEqual([{ reason: 'outside-press', event: click }])
  })

  for (const mode of ['pointerdown', 'sloppy'] as const) {
    it(`dismisses for a mouse's press on its mousedown when its pointerdown was stopped, in ${mode} mode, as Base UI's "sloppy" press`, () => {
      const { page, layer, outside, dismissals } = setup(undefined, {
        outsidePress: mode,
      })
      layer.open()

      const press = page.pointerdown(outside, before)
      page.finish(press)
      expect(dismissals).toEqual([])
      const mousedown = page.dispatch({ type: 'mousedown', target: outside })

      expect(dismissals).toEqual([
        { reason: 'outside-press', event: mousedown },
      ])
    })
  }

  it("doesn't dismiss for a mouse's press stopped whole, nor for a press on its own element after one", () => {
    const { page, layer, outside, item, dismissals } = setup()
    layer.open()

    const press = page.pointerdown(outside, before)
    const mousedown = page.dispatch(
      { type: 'mousedown', target: outside },
      before,
    )
    page.finish(press)
    page.finish(mousedown)
    page.pointerdown(item)
    page.dispatch({ type: 'mousedown', target: outside })

    expect(dismissals).toEqual([])
  })

  it("doesn't dismiss for a touch's tap whose mousedown was stopped", () => {
    const { page, layer, outside, dismissals } = setup()
    layer.open()

    page.pointerdown(outside, { pointerType: 'touch' })
    page.dispatch({
      type: 'touchstart',
      target: outside,
      point: { x: 0, y: 0 },
    })
    page.dispatch({ type: 'pointerup', target: outside })
    page.dispatch({ type: 'touchend', target: outside, point: null })
    const mousedown = page.dispatch(
      { type: 'mousedown', target: outside },
      before,
    )
    page.finish(mousedown)

    expect(dismissals).toEqual([])
  })

  it('doesn’t dismiss for a swipe’s end stopped before its target', () => {
    const { page, layer, outside, dismissals } = setup()
    layer.open()

    page.dispatch({
      type: 'touchstart',
      target: outside,
      point: { x: 0, y: 0 },
    })
    page.dispatch({ type: 'touchmove', target: outside, point: { x: 0, y: 7 } })
    const end = page.dispatch(
      { type: 'touchend', target: outside, point: null },
      before,
    )
    page.finish(end)

    expect(dismissals).toEqual([])
  })

  it('follows a touch as its events reach their target: a move away stopped doesn’t dismiss, the next one does', () => {
    const { page, layer, outside, dismissals } = setup()
    layer.open()
    const start = {
      type: 'touchstart',
      target: outside,
      point: { x: 0, y: 0 },
    } as const

    page.dispatch(start, before)
    page.dispatch({
      type: 'touchmove',
      target: outside,
      point: { x: 0, y: 11 },
    })
    expect(dismissals).toEqual([])

    page.dispatch(start)
    page.dispatch(
      { type: 'touchmove', target: outside, point: { x: 0, y: 11 } },
      before,
    )
    expect(dismissals).toEqual([])
    const move = page.dispatch({
      type: 'touchmove',
      target: outside,
      point: { x: 0, y: 12 },
    })
    expect(dismissals).toEqual([{ reason: 'outside-press', event: move }])
  })
})

describe('Escape', () => {
  it('leaves an Escape to the page while a popup it doesn’t know is open inside its own', () => {
    let foreignOpen = true
    const { page, layer, dismissals } = setup(undefined, {
      hasForeignPopupInside: () => foreignOpen,
    })
    layer.open()

    const event = page.escape()
    expect(dismissals).toEqual([])
    // Not taken: its default and its propagation are the page's
    expect(event.defaultPrevented).toBe(false)
    expect(event.propagationStopped).toBeUndefined()

    foreignOpen = false
    const next = page.escape()
    expect(dismissals).toEqual([{ reason: 'escape-key', event: next }])
  })

  it('dismisses only the topmost layer, and prevents its default action', () => {
    const page = createFakePage()
    const lower = setup(page)
    const upper = setup(page)
    lower.layer.open()
    upper.layer.open()

    const event = page.escape()

    expect(upper.dismissals).toEqual([{ reason: 'escape-key', event }])
    expect(lower.dismissals).toEqual([])
    expect(event.defaultPrevented).toBe(true)
  })

  it('stops the key it dismisses for, so an overlay the layer is in (a dialog) keeps it', () => {
    const { page, layer } = setup()
    layer.open()
    const event: FakeEvent = { type: 'keydown', defaultPrevented: false }

    // The popup's own key handler feeds it first, before the document stage
    layer.handle({
      type: 'keydown',
      key: 'Escape',
      event,
      composing: false,
      handled: false,
    })

    expect(event.propagationStopped).toBe(true)
    expect(event.defaultPrevented).toBe(true)
    expect(page.escape().propagationStopped).toBe(true)
  })

  it('dismisses for a key a handler before skipped Base UI’s for as it reaches the document, and stops it there', () => {
    const page = createFakePage()
    const { layer, dismissals } = setup(page)
    layer.open()
    const event: FakeEvent = { type: 'keydown', defaultPrevented: false }

    layer.handle({
      type: 'keydown',
      key: 'Escape',
      event,
      composing: false,
      handled: false,
      propagates: true,
    })

    // On its way up, open
    expect(reasons(dismissals)).toEqual([])
    expect(event.propagationStopped).toBeUndefined()
    expect(event.defaultPrevented).toBe(false)
    // Base UI's dismissal closes it at the document, and stops it there
    page.reachDocument(event)
    expect(reasons(dismissals)).toEqual(['escape-key'])
    expect(event.propagationStopped).toBe(true)
    expect(event.defaultPrevented).toBe(true)
  })

  it('stays open for a key a handler before skipped Base UI’s for that closed it on its way up', () => {
    const page = createFakePage()
    const { layer, dismissals } = setup(page)
    layer.open()
    const event: FakeEvent = { type: 'keydown', defaultPrevented: false }

    layer.handle({
      type: 'keydown',
      key: 'Escape',
      event,
      composing: false,
      handled: false,
      propagates: true,
    })
    // A dialog it's in closed on the key first, and the menu with it
    layer.close()
    page.reachDocument(event)

    expect(reasons(dismissals)).toEqual([])
    expect(event.defaultPrevented).toBe(false)
  })

  it('dismisses one layer per key, though the topmost closes as it asks', () => {
    const page = createFakePage()
    const lower = setup(page)
    const upper = setup(page, {
      onDismiss: () => {
        upper.layer.close()
        return 'applied'
      },
    })
    lower.layer.open()
    upper.layer.open()
    const event: FakeEvent = { type: 'keydown', defaultPrevented: false }
    const input = {
      type: 'keydown',
      key: 'Escape',
      event,
      composing: false,
      handled: false,
    } as const

    // The upper popup's own handler sees it first, then the page reports it
    // to the lower layer, topmost by then
    expect(upper.layer.handle(input)).toBe(true)
    page.report(input)

    expect(upper.layer.getSnapshot().open).toBe(false)
    expect(lower.layer.getSnapshot().topmost).toBe(true)
    expect(lower.dismissals).toEqual([])
  })

  it('hands a key fed to a layer to the layer nested in it on top, which stops it', () => {
    const page = createFakePage()
    const parent = setup(page)
    const child = setup(page, { parent: parent.layer })
    parent.layer.open()
    child.layer.open()
    const event: FakeEvent = { type: 'keydown', defaultPrevented: false }
    const input = {
      type: 'keydown',
      key: 'Escape',
      event,
      composing: false,
      handled: false,
    } as const

    // Focus on the child's trigger, a row in the parent's popup
    expect(parent.layer.handle(input)).toBe(true)

    expect(child.dismissals).toEqual([{ reason: 'escape-key', event }])
    expect(parent.dismissals).toEqual([])
    expect(event.propagationStopped).toBe(true)

    // Not to an unrelated layer on top
    const other = setup(page)
    other.layer.open()
    expect(
      parent.layer.handle({
        ...input,
        event: { type: 'keydown', defaultPrevented: false },
      }),
    ).toBe(false)
    expect(other.dismissals).toEqual([])
  })

  it('hands a key to the nested layer on top though the layer it was fed to ignores Escape', () => {
    const page = createFakePage()
    const parent = setup(page, { escapeKey: false })
    const child = setup(page, { parent: parent.layer })
    parent.layer.open()
    child.layer.open()
    const event: FakeEvent = { type: 'keydown', defaultPrevented: false }

    expect(
      parent.layer.handle({
        type: 'keydown',
        key: 'Escape',
        event,
        composing: false,
        handled: false,
      }),
    ).toBe(true)
    expect(child.dismissals).toEqual([{ reason: 'escape-key', event }])
    expect(parent.dismissals).toEqual([])
  })

  it('takes a key once, from a popup’s own handler and from the page', () => {
    const { page, layer, dismissals } = setup()
    layer.open()
    const event: FakeEvent = { type: 'keydown', defaultPrevented: false }
    const input = {
      type: 'keydown',
      key: 'Escape',
      event,
      composing: false,
      handled: false,
    } as const

    expect(layer.handle(input)).toBe(true)
    page.report(input)
    expect(layer.handle(input)).toBe(false)
    expect(dismissals).toHaveLength(1)
  })

  it("doesn't dismiss while composing, for a key an overlay inside handled, or another key", () => {
    const { page, layer, dismissals } = setup()
    layer.open()

    page.escape({ composing: true })
    page.escape({ handled: true })
    page.dispatch({
      type: 'keydown',
      key: 'Enter',
      composing: false,
      handled: false,
    })

    expect(dismissals).toEqual([])
  })

  it('lets a topmost layer that ignores Escape keep it from the layers under it', () => {
    const page = createFakePage()
    const lower = setup(page)
    const upper = setup(page, { escapeKey: false })
    lower.layer.open()
    upper.layer.open()

    page.escape()

    expect(lower.dismissals).toEqual([])
    expect(upper.dismissals).toEqual([])
  })

  it('leaves the default action of a dismissal the menu refused or canceled', () => {
    for (const result of ['refused', 'canceled'] as const) {
      const { page, layer, dismissals } = setup(undefined, { result })
      layer.open()
      const event = page.escape()
      expect(dismissals).toHaveLength(1)
      expect(event.defaultPrevented).toBe(false)
      expect(event.propagationStopped).toBeUndefined()
    }
  })
})

describe('focus-out', () => {
  it('reads focus leaving one of its focus guards as leaving its popup: a keyboard’s move off a guard doesn’t dismiss it', () => {
    const page = createFakePage()
    const trigger = page.node(page.body, 'trigger')
    const guard = page.node(page.body, 'end guard')
    // Its guards are its own, as `useLayer` has them
    let popupOf: () => FakeNode | null = () => null
    const { layer, popup, outside, dismissals } = setup(page, {
      trigger,
      contains: (target) =>
        target === guard ||
        trigger.contains(target) ||
        (popupOf()?.contains(target) ?? false),
      getInsideElements: () => [guard],
    })
    popupOf = () => popup
    layer.open()

    // The guard moved focus on, and asked for its own dismissal
    page.focusout(guard, outside)
    expect(dismissals).toEqual([])

    // Under a press outside, it leaves as the popup does
    page.pointerdown(outside)
    const event = page.focusout(guard, outside)
    expect(dismissals.at(-1)).toMatchObject({ reason: 'focus-out', event })
  })

  it('leaves focus moving from a popup it holds beside its own (a submenu’s) as from its popup', () => {
    const page = createFakePage()
    const trigger = page.node(page.body, 'trigger')
    const submenu = page.node(page.body, 'submenu')
    const row = page.node(submenu, 'row', true)
    let popupOf: () => FakeNode | null = () => null
    const { layer, popup, outside, dismissals } = setup(page, {
      trigger,
      // Its tree's: its own elements and its submenu's popup
      contains: (target) =>
        trigger.contains(target) ||
        submenu.contains(target) ||
        (popupOf()?.contains(target) ?? false),
      containsPopups: (target) => submenu.contains(target),
    })
    popupOf = () => popup
    layer.open('mouse')

    // A script's move from the submenu's row: as from the popup, it stays
    page.focusout(row, outside)
    expect(dismissals).toEqual([])

    // Under a press outside, it leaves
    page.pointerdown(outside)
    const event = page.focusout(row, outside)
    expect(dismissals.at(-1)).toMatchObject({ reason: 'focus-out', event })
  })

  it('dismisses as focus leaves its trigger for an element outside, once the move is over', () => {
    const { page, layer, trigger, dismissals } = setup()
    layer.open()
    const outside = page.node()

    const event = page.focusout(trigger, outside, {
      onTheWay: () => expect(dismissals).toEqual([]),
    })

    expect(dismissals).toEqual([{ reason: 'focus-out', event }])
  })

  it('dismisses as focus leaves its popup only under a pointer pressed outside: not for a script’s or the keyboard’s move', () => {
    // Presses don't dismiss it: only the focus move can
    const { page, layer, item, outside, dismissals } = setup(undefined, {
      outsidePress: false,
    })
    layer.open()

    page.focusout(item, outside)
    expect(dismissals).toEqual([])

    page.pointerdown(outside)
    const event = page.focusout(item, outside)
    expect(dismissals).toEqual([{ reason: 'focus-out', event }])

    // Released: a later move is a script's again
    page.dispatch({ type: 'pointerup', target: outside })
    page.focusout(item, outside)
    expect(dismissals).toHaveLength(1)
  })

  it('doesn’t dismiss as focus goes back to the element that had it as the latest popup opened, as Base UI’s focus manager', () => {
    const page = createFakePage()
    const before = page.node(page.body, 'message', true)
    page.environment.focus(before, { preventScroll: false })
    const { layer, item, trigger, outside, dismissals } = setup(page, {
      outsidePress: false,
    })
    layer.open()

    page.pointerdown(outside)
    page.focusout(item, before)
    page.focusout(trigger, before)
    expect(dismissals).toEqual([])

    const event = page.focusout(item, outside)
    expect(dismissals).toEqual([{ reason: 'focus-out', event }])
  })

  it('reads the element focused before the latest open of any layer, as Base UI’s one stack', () => {
    const page = createFakePage()
    const before = page.node(page.body, 'message', true)
    page.environment.focus(before, { preventScroll: false })
    const outer = setup(page, { outsidePress: false })
    outer.layer.open()
    // Opened with focus in the outer popup: that's the latest
    page.environment.focus(outer.item, { preventScroll: false })
    const inner = setup(page, {
      trigger: page.node(outer.item),
      outsidePress: false,
    })
    inner.layer.open()
    page.pointerdown(page.body)

    const event = page.focusout(inner.item, before)
    expect(outer.dismissals).toEqual([{ reason: 'focus-out', event }])
  })

  it("doesn't dismiss as focus moves nowhere, inside, into a nested layer, or to an exempt element", () => {
    const page = createFakePage()
    const exempt = page.node()
    const outer = setup(page, { isExempt: (target) => exempt.contains(target) })
    const inner = setup(page, { trigger: page.node(outer.item) })
    outer.layer.open()
    inner.layer.open()

    page.focusout(outer.trigger, null)
    page.focusout(outer.trigger, outer.item)
    page.focusout(outer.trigger, inner.item)
    page.focusout(outer.trigger, page.node(exempt))

    expect(outer.dismissals).toEqual([])
  })

  it('doesn’t dismiss a hover’s open as focus leaves, as Base UI’s focus manager is off then', () => {
    const { page, layer, trigger, outside, dismissals } = setup()
    layer.open('hover')
    page.focusout(trigger, outside)
    expect(dismissals).toEqual([])

    layer.updateOpenType('mouse')
    page.focusout(trigger, outside)
    expect(reasons(dismissals)).toEqual(['focus-out'])
  })

  it('tells whether a layer nested in it is open', () => {
    const page = createFakePage()
    const outer = setup(page)
    const inner = setup(page, { trigger: page.node(outer.item) })
    outer.layer.open()
    expect(outer.layer.hasNestedOpen()).toBe(false)
    inner.layer.open()
    expect(outer.layer.hasNestedOpen()).toBe(true)
    inner.layer.close()
    expect(outer.layer.hasNestedOpen()).toBe(false)
  })

  it('dismisses as focus leaves a nested layer for outside both, not for back inside it', () => {
    const page = createFakePage()
    const outer = setup(page, { outsidePress: false })
    const inner = setup(page, { trigger: page.node(outer.item) })
    outer.layer.open()
    inner.layer.open()
    page.pointerdown(page.body)

    page.focusout(inner.item, outer.item)
    expect(outer.dismissals).toEqual([])

    const event = page.focusout(inner.item, page.node())
    expect(outer.dismissals).toEqual([{ reason: 'focus-out', event }])
  })

  it('a dialog hears focus leave its own elements alone: a nested layer’s focus-out is that layer’s', () => {
    const page = createFakePage()
    const outer = setup(page, { kind: 'dialog', outsidePress: false })
    const inner = setup(page, {
      trigger: page.node(outer.item),
      outsidePress: false,
    })
    outer.layer.open()
    inner.layer.open()
    page.pointerdown(page.body)

    const fromInner = page.focusout(inner.item, page.node())
    expect(outer.dismissals).toEqual([])
    expect(inner.dismissals).toEqual([
      { reason: 'focus-out', event: fromInner },
    ])

    const fromOwn = page.focusout(outer.item, page.node())
    expect(outer.dismissals).toEqual([{ reason: 'focus-out', event: fromOwn }])
  })

  it('a dialog leaves the focus move of a press on a click trigger to its click: an outside press', () => {
    for (const kind of ['dialog', 'popover'] as const) {
      const { page, layer, item, dismissals } = setup(undefined, {
        kind,
        outsidePress: 'click',
      })
      // On the page before it opens
      const trigger = page.node(page.body, 'click trigger')
      layer.open()

      page.pointerdown(trigger, { clickTrigger: true })
      page.focusout(item, trigger)
      page.dispatch({ type: 'pointerup', target: trigger })
      page.dispatch({ type: 'click', target: trigger, virtual: false })

      // A popover's focus-out stands (its press reported with it)
      expect(reasons(dismissals)).toEqual(
        kind === 'dialog' ? ['outside-press'] : ['focus-out'],
      )
    }
  })

  it('doesn’t dismiss as focus moves to an element holding the popup', () => {
    const { page, layer, trigger, dismissals } = setup()
    layer.open()

    page.focusout(trigger, page.body)

    expect(dismissals).toEqual([])
  })

  it('doesn’t dismiss for the focus move of a claimed press an ancestor stopped', () => {
    const claimed = new WeakSet<FakeEvent>()
    const { page, layer, item, dismissals } = setup(undefined, {
      claimed: (event) => claimed.has(event),
    })
    layer.open()
    const portaled = page.node()

    // Decided after the dispatch, after the focus move it causes
    const press = page.pointerdown(portaled, {
      stopped: true,
      onTheWay: (event) => claimed.add(event),
    })
    page.focusout(item, portaled)
    page.finish(press)

    expect(dismissals).toEqual([])
  })

  it('reads a focus move once, from the page and from its element', () => {
    const { page, layer, trigger, outside, dismissals } = setup()
    layer.open()

    const event = page.focusout(trigger, outside, {
      // The trigger's own listener reports it too
      onTheWay: (move) =>
        layer.handle({
          type: 'focusout',
          target: trigger,
          relatedTarget: outside,
          event: move,
        }),
    })

    expect(dismissals).toEqual([{ reason: 'focus-out', event }])
  })

  it('ignores focus leaving an element not its own, and doesn’t dismiss with focusOut false or once closed', () => {
    const { page, layer, trigger, dismissals } = setup()
    layer.open()
    const outside = page.node()

    page.focusout(page.node(), outside)
    layer.configure({ focusOut: false })
    page.focusout(trigger, outside)
    layer.configure({ focusOut: true })
    const event = page.focusout(trigger, outside, { stopped: true })
    layer.close()
    page.finish(event)

    expect(dismissals).toEqual([])
  })
})

describe('focus', () => {
  /**
   * A layer whose trigger and item are tabbable, with an element outside
   * that is too; focus starts on the trigger.
   */
  function focusSetup(options: Parameters<typeof setup>[1] = {}) {
    const page = createFakePage()
    const trigger = page.node(page.body, 'trigger', true)
    const context = setup(page, { trigger, ...options })
    const item = page.node(context.popup, 'item', true)
    const field = page.node(page.body, 'field', true)
    page.focus.active = trigger
    const pressEscape = () => {
      page.escape()
      context.layer.close()
    }
    return { ...context, item, field, pressEscape }
  }

  describe('as its trigger changes while open', () => {
    it('returns focus inside the popup to the trigger it was open from, and remembers what’s focused then', () => {
      const { page, clock, layer, trigger, item } = focusSetup()
      layer.open(null)
      page.flush(clock)
      expect(page.focus.active).toBe(item)

      layer.triggerChanged(trigger)
      page.flushMicrotasks()
      expect(page.focus.active).toBe(trigger)
      // A script's open returns focus to what was focused as it changed
      // (the popup's item, still on the page here), not to what was
      // focused as it opened
      page.focus.active = page.body
      layer.close()
      layer.exitComplete()
      page.flush(clock)
      expect(page.focus.active).toBe(item)
    })

    it('counts focus inside a layer nested in it as inside', () => {
      const { page, clock, layer, trigger, item } = focusSetup()
      layer.open('mouse')
      page.flush(clock)
      const nested = setup(page, { trigger: page.node(item) })
      nested.layer.open('mouse')
      page.focus.active = nested.item
      layer.triggerChanged(trigger)
      page.flushMicrotasks()
      expect(page.focus.active).toBe(trigger)
    })

    it('reads what’s focused as the change happens, and returns nothing once closed or opened again meanwhile', () => {
      const { page, clock, layer, trigger, item, field } = focusSetup()
      layer.open('mouse')
      page.flush(clock)
      expect(page.focus.active).toBe(item)
      // Inside as it changed: a move before the microtask doesn't count
      layer.triggerChanged(trigger)
      page.focus.active = field
      page.flushMicrotasks()
      expect(page.focus.active).toBe(trigger)

      page.focus.active = item
      layer.triggerChanged(trigger)
      layer.close()
      page.focus.calls.length = 0
      page.flushMicrotasks()
      expect(page.focus.calls).toEqual([])

      layer.open('mouse')
      page.focus.active = item
      layer.triggerChanged(trigger)
      layer.close()
      layer.open('mouse')
      page.focus.calls.length = 0
      page.flushMicrotasks()
      expect(page.focus.calls).toEqual([])
    })

    it('leaves focus that went elsewhere, and does nothing for a hover’s open', () => {
      const { page, clock, layer, trigger, field } = focusSetup()
      layer.open('mouse')
      page.flush(clock)
      page.focus.active = field
      layer.triggerChanged(trigger)
      page.flushMicrotasks()
      expect(page.focus.active).toBe(field)

      const hovered = focusSetup()
      hovered.layer.open('hover')
      hovered.page.focus.active = hovered.page.body
      hovered.layer.triggerChanged(hovered.trigger)
      hovered.page.flushMicrotasks()
      expect(hovered.page.focus.calls).toEqual([])
    })
  })

  describe('as it opens', () => {
    it('moves to the popup’s first tabbable element on the next frame', () => {
      const { page, clock, layer, item } = focusSetup()
      layer.open('mouse')
      page.flushMicrotasks()
      expect(page.focus.calls).toEqual([])

      page.flush(clock)
      expect(page.focus.calls).toEqual([[item, { preventScroll: false }]])
    })

    it('moves nowhere on a hover’s open, and in once a click makes it a click’s, as Base UI’s focus manager comes on', () => {
      const { page, clock, layer, item } = focusSetup()
      layer.open('hover')
      page.flush(clock)
      expect(page.focus.calls).toEqual([])

      layer.updateOpenType(null)
      page.flush(clock)
      expect(page.focus.calls).toEqual([[item, { preventScroll: false }]])
      // From any other open type, it stays where it is
      layer.updateOpenType('mouse')
      page.flush(clock)
      expect(page.focus.calls).toHaveLength(1)
    })

    it('puts its content back in Tab’s order as a click or a key makes a hover’s open theirs, then moves in', () => {
      const enableFocusInside = vi.fn()
      const { page, clock, layer, item } = focusSetup({ enableFocusInside })
      layer.open('hover')
      page.flush(clock)
      expect(enableFocusInside).not.toHaveBeenCalled()

      // Before it looks for the popup's first tabbable
      layer.updateOpenType('')
      expect(enableFocusInside).toHaveBeenCalledTimes(1)
      page.flush(clock)
      expect(page.focus.calls).toEqual([[item, { preventScroll: false }]])
    })

    it('stays where the member moved focus as a hover’s open becomes a click’s: inside the popup, or in a popup of its tree', () => {
      const inPopup = focusSetup()
      const other = inPopup.page.node(inPopup.popup, 'other', true)
      inPopup.layer.open('hover')
      inPopup.layer.updateOpenType('mouse')
      // Focused before the move is read, after the item it would take
      inPopup.page.focus.active = other
      inPopup.page.flush(inPopup.clock)
      expect(inPopup.page.focus.calls).toEqual([])

      let submenu: FakeNode | null = null
      const inTree = focusSetup({
        containsPopups: (target) => submenu?.contains(target) ?? false,
      })
      submenu = inTree.page.node(inTree.page.body, 'submenu')
      const row = inTree.page.node(submenu, 'row', true)
      inTree.layer.open('hover')
      inTree.layer.updateOpenType('mouse')
      inTree.page.focus.active = row
      inTree.page.flush(inTree.clock)
      expect(inTree.page.focus.calls).toEqual([])
    })

    it('moves to the popup itself on a touch’s open, or when nothing in it is tabbable, without scrolling', () => {
      const touched = focusSetup()
      touched.layer.open('touch')
      touched.page.flush(touched.clock)
      expect(touched.page.focus.calls).toEqual([
        [touched.popup, { preventScroll: true }],
      ])

      const page = createFakePage()
      const { clock, layer, popup } = setup(page)
      layer.open('keyboard')
      page.flush(clock)
      expect(page.focus.calls).toEqual([[popup, { preventScroll: true }]])
    })

    it('stays with initialFocus false, on a hover’s open, or when focus is inside already', () => {
      const off = focusSetup({ initialFocus: false })
      off.layer.open('mouse')
      off.page.flush(off.clock)

      const hovered = focusSetup()
      hovered.layer.open('hover')
      hovered.page.flush(hovered.clock)

      const inside = focusSetup()
      inside.page.focus.active = inside.item
      inside.layer.open('keyboard')
      inside.page.flush(inside.clock)

      expect(off.page.focus.calls).toEqual([])
      expect(hovered.page.focus.calls).toEqual([])
      expect(inside.page.focus.calls).toEqual([])
    })

    it('moves to the element it names, or one a function of the open type names', () => {
      const named = focusSetup()
      const other = named.page.node(named.popup, 'other', true)
      named.layer.configure({ initialFocus: other })
      named.layer.open('mouse')
      named.page.flush(named.clock)
      expect(named.page.focus.active).toBe(other)

      const byType = vi.fn((openType: unknown) =>
        openType === 'keyboard' ? byTypeContext.popup : false,
      )
      const byTypeContext = focusSetup({ initialFocus: byType })
      byTypeContext.layer.open('keyboard')
      byTypeContext.page.flush(byTypeContext.clock)
      expect(byType).toHaveBeenCalledWith('keyboard')
      expect(byTypeContext.page.focus.active).toBe(byTypeContext.popup)
    })

    it('reads where focus goes in a microtask, after state the popup’s layout effects set', () => {
      const page = createFakePage()
      const { clock, layer, popup } = setup(page)
      layer.open('mouse')
      // A row that becomes tabbable as a layout effect sets its tabIndex
      const late = page.node(popup, 'late', true)
      page.flush(clock)

      expect(page.focus.active).toBe(late)
    })

    it('doesn’t move once the layer closed, or when focus moved inside meanwhile', () => {
      const closed = focusSetup()
      closed.layer.open('mouse')
      closed.layer.close()
      closed.page.flush(closed.clock)
      expect(closed.page.focus.calls).toEqual([])

      const moved = focusSetup()
      const other = moved.page.node(moved.popup, 'other', true)
      moved.layer.open('mouse')
      moved.page.focus.active = other
      moved.page.flush(moved.clock)
      expect(moved.page.focus.calls).toEqual([])
    })
  })

  describe('once its exit completes', () => {
    it('returns to the trigger, with its focus ring after Escape closed it, in the microtask', () => {
      const { page, layer, trigger, item, pressEscape } = focusSetup()
      layer.open('mouse')
      page.focus.active = item
      pressEscape()
      expect(page.focus.calls).toEqual([])

      page.focus.active = page.body
      layer.exitComplete()
      page.flushMicrotasks()
      expect(page.focus.calls).toEqual([
        [trigger, { preventScroll: true, focusVisible: true }],
      ])
    })

    it('returns, after a script’s open, to the element focused before it', () => {
      const { page, clock, layer, field, pressEscape } = focusSetup()
      page.focus.active = field
      layer.open(null)
      pressEscape()
      // The popup unmounted with focus in it
      page.focus.active = page.body
      layer.exitComplete()
      page.flush(clock)

      expect(page.focus.active).toBe(field)
    })

    it('returns to the trigger’s first tabbable element when it isn’t tabbable itself, or to what had focus when it’s gone', () => {
      const page = createFakePage()
      const wrapper = page.node(page.body, 'wrapper')
      const button = page.node(wrapper, 'button', true)
      const { clock, layer } = setup(page, { trigger: wrapper })
      layer.open('mouse')
      layer.close({ reason: 'item-press' })
      layer.exitComplete()
      page.flush(clock)
      expect(page.focus.active).toBe(button)

      const gone = focusSetup()
      gone.page.focus.active = gone.field
      gone.layer.open('mouse')
      gone.trigger.removed = true
      gone.layer.close({ reason: 'item-press' })
      gone.layer.exitComplete()
      gone.page.flush(gone.clock)
      expect(gone.page.focus.active).toBe(gone.field)
    })

    it('doesn’t return after a focus-out, a pointer leaving a hover-opened popup, or with finalFocus false', () => {
      const cases = [
        { close: { reason: 'focus-out' } },
        {
          openType: 'hover' as const,
          close: {
            reason: 'trigger-hover',
            event: { type: 'mouseleave', defaultPrevented: false },
          },
        },
        { finalFocus: false, close: { reason: 'item-press' } },
      ]
      for (const { openType = 'mouse', finalFocus, close } of cases) {
        const { page, clock, layer } = focusSetup(
          finalFocus === undefined ? {} : { finalFocus },
        )
        layer.open(openType)
        page.focus.active = page.body
        layer.close(close)
        layer.exitComplete()
        page.flush(clock)
        expect(page.focus.calls).toEqual([])
      }
    })

    it('returns after an outside press only where focus() takes preventScroll, or for a virtual press', () => {
      const press = (virtual: boolean, preventScroll: boolean) => {
        const { page, clock, layer, trigger } = focusSetup()
        page.focus.preventScroll = preventScroll
        layer.open('mouse')
        page.focus.active = page.body
        layer.close({
          reason: 'outside-press',
          event: { type: 'pointerdown', defaultPrevented: false, virtual },
        })
        layer.exitComplete()
        page.flush(clock)
        return page.focus.active === trigger
      }

      expect(press(false, true)).toBe(true)
      expect(press(false, false)).toBe(false)
      expect(press(true, false)).toBe(true)
    })

    it('leaves focus that moved somewhere else, unless finalFocus names where it goes', () => {
      const moved = focusSetup()
      moved.layer.open('mouse')
      // An outside press on a field took it
      moved.page.focus.active = moved.field
      moved.layer.close({ reason: 'outside-press' })
      moved.layer.exitComplete()
      moved.page.flush(moved.clock)
      expect(moved.page.focus.calls).toEqual([])

      const named = focusSetup()
      named.layer.configure({ finalFocus: () => named.trigger })
      named.layer.open('mouse')
      named.page.focus.active = named.field
      named.layer.close({ reason: 'outside-press' })
      named.layer.exitComplete()
      named.page.flush(named.clock)
      expect(named.page.focus.active).toBe(named.trigger)
    })

    it('returns after a hover’s open that something else closed (Escape)', () => {
      const { page, clock, layer, trigger, item, pressEscape } = focusSetup()
      layer.open('hover')
      page.focus.active = item
      pressEscape()
      page.focus.active = page.body
      layer.exitComplete()
      page.flush(clock)

      expect(page.focus.active).toBe(trigger)
    })

    it('returns on the next frame after a key with a default action closed it (Enter on a row)', () => {
      const { page, clock, layer, trigger } = focusSetup()
      layer.open('keyboard')
      layer.close({
        reason: 'item-press',
        event: {
          type: 'keydown',
          defaultPrevented: false,
          key: 'Enter',
        } as FakeEvent,
      })
      page.focus.active = page.body
      layer.exitComplete()
      page.flushMicrotasks()
      expect(page.focus.calls).toEqual([])

      page.flush(clock)
      expect(page.focus.active).toBe(trigger)
    })

    it('waits for its own frame: a quick reopen and close, or an exit reported twice, don’t settle it early', () => {
      const pressClose = {
        reason: 'outside-press',
        event: { type: 'pointerdown', defaultPrevented: false },
      }
      const { page, clock, layer, trigger } = focusSetup()
      layer.open('mouse')
      layer.close(pressClose)
      layer.exitComplete()
      page.flushMicrotasks()
      // Open and closed again within the frame: the first frame is gone
      layer.open('mouse')
      layer.close(pressClose)
      page.focus.active = page.body
      clock.flushFrames()
      expect(page.focus.calls).toEqual([])

      // Its own exit, reported twice: still on its frame
      layer.exitComplete()
      layer.exitComplete()
      page.flushMicrotasks()
      expect(page.focus.calls).toEqual([])
      page.flush(clock)
      expect(page.focus.active).toBe(trigger)
    })

    it('returns in a microtask, the close before or after the exit in one commit', () => {
      const { page, layer, trigger } = focusSetup()
      layer.open('mouse')
      page.focus.active = page.body
      // A child popup's unmount reports the exit before its root closes
      layer.exitComplete()
      layer.close({ reason: 'item-press' })
      expect(page.focus.calls).toEqual([])

      page.flushMicrotasks()
      expect(page.focus.active).toBe(trigger)
    })

    it('returns after a press that closed it as it started once its frame comes, after the press moved focus', () => {
      const { page, clock, layer, trigger } = focusSetup()
      layer.open('mouse')
      page.focus.active = page.body
      layer.close({
        reason: 'outside-press',
        event: { type: 'pointerdown', defaultPrevented: false },
      })
      layer.exitComplete()
      page.flushMicrotasks()
      expect(page.focus.calls).toEqual([])
      page.flush(clock)
      expect(page.focus.active).toBe(trigger)

      // A press on a field: its mousedown focused it, which keeps it
      const onField = focusSetup()
      onField.layer.open('mouse')
      onField.layer.close({
        reason: 'outside-press',
        event: { type: 'pointerdown', defaultPrevented: false },
      })
      onField.layer.exitComplete()
      onField.page.focus.active = onField.field
      onField.page.flush(onField.clock)
      expect(onField.page.focus.calls).toEqual([])
    })

    it('counts focus inside a nested layer that closed first in the same commit as not moved', () => {
      const { page, clock, layer, trigger } = focusSetup()
      const child = setup(page, { parent: layer })
      const childItem = page.node(child.popup, 'child item', true)
      layer.open('mouse')
      child.layer.open('mouse')
      page.focus.active = childItem
      // The child's popup is still mounted (an exit animation)
      child.layer.close({ reason: 'item-press' })
      layer.close({ reason: 'item-press' })
      layer.exitComplete()
      page.flush(clock)

      expect(page.focus.active).toBe(trigger)
    })

    it('counts focus inside a layer nested in it as not moved', () => {
      const { page, clock, layer, trigger } = focusSetup()
      const child = setup(page, { parent: layer })
      const childItem = page.node(child.popup, 'child item', true)
      layer.open('mouse')
      child.layer.open('mouse')
      page.focus.active = childItem
      layer.close({ reason: 'item-press' })
      layer.exitComplete()
      page.flush(clock)

      expect(page.focus.active).toBe(trigger)
    })

    it('falls back to the last element still on the page that had focus as a popup opened', () => {
      const { page, clock, layer, trigger, field } = focusSetup()
      page.focus.remembered.push(field)
      page.focus.active = trigger
      layer.open('mouse')
      trigger.removed = true
      layer.close({ reason: 'item-press' })
      page.focus.active = page.body
      layer.exitComplete()
      page.flush(clock)

      expect(page.focus.active).toBe(field)
    })

    it('returns without a focus ring after a pointer closed it', () => {
      const { page, clock, layer, trigger } = focusSetup()
      layer.open('keyboard')
      layer.close({
        reason: 'item-press',
        event: { type: 'click', defaultPrevented: false, pointerType: 'mouse' },
      })
      page.focus.active = page.body
      layer.exitComplete()
      page.flush(clock)

      expect(page.focus.calls).toEqual([
        [trigger, { preventScroll: true, focusVisible: false }],
      ])
    })

    it('reads what closed it from the dismissal it last asked for', () => {
      const { page, clock, layer, trigger, outside } = focusSetup()
      layer.open('mouse')
      // A focus-out, which returns no focus
      page.focusout(trigger, outside)
      layer.close()
      page.focus.active = page.body
      layer.exitComplete()
      page.flush(clock)

      expect(page.focus.calls).toEqual([])
    })
  })
})

describe('focus guards', () => {
  /**
   * A page with a button before the trigger and one after it, then the
   * popup portaled at its end (first and last rows), between its guards.
   */
  function guardSetup(
    options: Parameters<typeof setup>[1] & { nothingAfter?: boolean } = {},
  ) {
    const page = createFakePage()
    const before = page.node(page.body, 'before', true)
    const trigger = page.node(page.body, 'trigger', true)
    const after = options.nothingAfter
      ? page.node(page.body, 'after (not tabbable)')
      : page.node(page.body, 'after', true)
    const guards: FakeNode[] = []
    const context = setup(page, {
      trigger,
      contains: (target) =>
        trigger.contains(target) ||
        context.popup.contains(target) ||
        guards.some((guard) => guard.contains(target)),
      // Its focus guards beside its popup, as the DOM's layer gives them
      getInsideElements: () => guards,
      ...options,
    })
    const first = page.node(context.popup, 'first', true)
    const last = page.node(context.popup, 'last', true)
    guards.push(
      page.node(page.body, 'start guard', true),
      page.node(page.body, 'end guard', true),
    )
    context.layer.open('keyboard')
    page.focus.active = last
    const guardEvent = (): FakeEvent => ({
      type: 'focus',
      defaultPrevented: false,
    })
    return { ...context, before, trigger, after, first, last, guardEvent }
  }

  it('takes Tab out of the popup to the tabbable after the trigger, past the popup’s content, and asks to be dismissed', () => {
    const { page, layer, last, after, dismissals, guardEvent } = guardSetup()
    const event = guardEvent()

    layer.focusGuard('end', event, last)

    expect(page.focus.active).toBe(after)
    expect(dismissals).toEqual([{ reason: 'focus-out', event }])
  })

  it('takes Tab out of its end to another trigger of its root after its own, telling the guard after its trigger', () => {
    const page = createFakePage()
    const trigger = page.node(page.body, 'trigger', true)
    const afterTrigger = page.node(page.body, 'after-trigger guard', true)
    const other = page.node(page.body, 'other trigger', true)
    const dismissals: LayerDismissal<FakeEvent>[] = []
    const context = setup(page, {
      trigger,
      // Its root's triggers are its own: a press on one isn't outside
      contains: (target) =>
        trigger.contains(target) ||
        other.contains(target) ||
        context.popup.contains(target),
      getOuterGuards: () => ({ 'after-trigger': afterTrigger }),
      onDismiss: (dismissal) => {
        dismissals.push(dismissal)
        return 'applied'
      },
    })
    const last = page.node(context.popup, 'last', true)
    context.layer.open('keyboard')
    page.focus.active = last

    context.layer.focusGuard(
      'end',
      { type: 'focus', defaultPrevented: false },
      last,
    )
    expect(page.focus.active).toBe(other)
    expect(dismissals.map((dismissal) => dismissal.trigger)).toEqual([
      afterTrigger,
    ])
  })

  it('goes round to the page’s first tabbable when nothing follows the trigger', () => {
    const { page, layer, before, last, dismissals, guardEvent } = guardSetup({
      nothingAfter: true,
    })

    layer.focusGuard('end', guardEvent(), last)

    expect(page.focus.active).toBe(before)
    expect(dismissals).toHaveLength(1)
  })

  it('passes over a layer nested in it, and falls back to the trigger when nothing else takes focus', () => {
    const page = createFakePage()
    const trigger = page.node(page.body, 'trigger', true)
    const { layer, popup } = setup(page, { trigger })
    const child = setup(page, { trigger: page.node(popup), parent: layer })
    const row = page.node(child.popup, 'child row', true)
    layer.open('keyboard')
    child.layer.open('keyboard')

    layer.focusGuard('end', { type: 'focus', defaultPrevented: false }, row)

    expect(page.focus.active).toBe(trigger)
  })

  it('takes Shift+Tab out of the popup (or from the popup itself) back to the trigger, and stays open', () => {
    const { page, layer, trigger, first, popup, dismissals, guardEvent } =
      guardSetup()

    layer.focusGuard('start', guardEvent(), first)
    expect(page.focus.active).toBe(trigger)
    page.focus.active = popup
    layer.focusGuard('start', guardEvent(), popup)
    expect(page.focus.active).toBe(trigger)
    expect(dismissals).toEqual([])
  })

  it('passes focus by when it comes from outside the popup, or from the trigger, and stays open', () => {
    const { page, layer, trigger, after, dismissals, guardEvent } = guardSetup()

    // Tab from the page's last element (or an anchor just before the
    // guards): nothing past the popup, so to the page
    layer.focusGuard('start', guardEvent(), after)
    expect(page.focus.active).toBe(page.body)
    layer.focusGuard('start', guardEvent(), trigger)
    expect(page.focus.active).toBe(page.body)
    // Shift+Tab from past the popup: on to what's before it
    layer.focusGuard('end', guardEvent(), null)
    expect(page.focus.active).toBe(after)

    expect(dismissals).toEqual([])
  })

  it('doesn’t ask to be dismissed with focusOut false', () => {
    const { page, layer, last, after, dismissals, guardEvent } = guardSetup({
      focusOut: false,
    })

    layer.focusGuard('end', guardEvent(), last)

    expect(page.focus.active).toBe(after)
    expect(dismissals).toEqual([])
  })

  it('wraps Tab and Shift+Tab inside the popup when it traps focus, from wherever, and a focus move out doesn’t dismiss it', () => {
    const {
      page,
      layer,
      trigger,
      first,
      last,
      outside,
      dismissals,
      guardEvent,
    } = guardSetup({ trapFocus: true, outsidePress: false })

    layer.focusGuard('end', guardEvent(), last)
    expect(page.focus.active).toBe(first)
    layer.focusGuard('start', guardEvent(), null)
    expect(page.focus.active).toBe(last)

    page.pointerdown(outside)
    page.focusout(last, outside)
    page.focusout(trigger, outside)
    expect(dismissals).toEqual([])
  })

  it('holds Tab when it traps focus and nothing in the popup takes it', () => {
    const page = createFakePage()
    const { layer } = setup(page, { trapFocus: true })
    layer.open('keyboard')
    expect(layer.holdsTab()).toBe(true)

    const filled = guardSetup({ trapFocus: true })
    expect(filled.layer.holdsTab()).toBe(false)
    const free = guardSetup()
    expect(free.layer.holdsTab()).toBe(false)
  })

  it('takes Tab from the trigger into the popup’s first tabbable', () => {
    const { page, layer, first } = guardSetup()
    expect(layer.tabIntoPopup()).toBe(true)
    expect(page.focus.active).toBe(first)

    const empty = createFakePage()
    const closed = setup(empty)
    expect(closed.layer.tabIntoPopup()).toBe(false)
    closed.layer.open('keyboard')
    expect(closed.layer.tabIntoPopup()).toBe(false)
  })

  it('leaves Tab from the trigger to the page while a hover opened it, as Base UI’s focus manager is off then', () => {
    const { page, layer, last } = guardSetup()
    layer.close()
    page.focus.active = null
    layer.open('hover')
    expect(layer.tabIntoPopup()).toBe(false)
    expect(page.focus.active).not.toBe(last)
  })

  it('wraps to the popup’s first tabbable when Tab out of it is canceled, as Base UI’s guards take it round', () => {
    const { page, layer, last, first, dismissals, guardEvent } = guardSetup({
      result: 'canceled',
    })

    layer.focusGuard('end', guardEvent(), last)

    expect(page.focus.active).toBe(first)
    expect(dismissals).toHaveLength(1)
  })

  it('moves focus as its popup exits, once closed, as Base UI’s guards do: Tab out of its end (asking again), Shift+Tab out of its start', () => {
    const { page, layer, trigger, first, last, after, dismissals, guardEvent } =
      guardSetup({ result: 'canceled' })
    // A key handler closed it on Tab's keydown, as the key's move comes
    layer.close()

    // Asked again, as Base UI's guard asks: canceled or not, it's closing,
    // so focus goes on past it
    layer.focusGuard('end', guardEvent(), last)
    expect(page.focus.active).toBe(after)
    expect(reasons(dismissals)).toEqual(['focus-out'])
    layer.focusGuard('start', guardEvent(), first)
    expect(page.focus.active).toBe(trigger)
    expect(dismissals).toHaveLength(1)
  })

  it('keeps the focus a guard moved as its popup exits over the focus return, a named one too', () => {
    const { page, clock, layer, before, last, after, guardEvent } = guardSetup()
    layer.configure({ finalFocus: () => before })
    layer.close()

    layer.focusGuard('end', guardEvent(), last)
    layer.exitComplete()
    page.flush(clock)

    expect(page.focus.active).toBe(after)
  })
})

describe('modal effects', () => {
  const effects = (on: Partial<typeof NO_MODAL_EFFECTS>) => ({
    ...NO_MODAL_EFFECTS,
    ...on,
  })
  const MARKED = effects({ markOutside: true })
  const MODAL_POPOVER = effects({
    markOutside: true,
    lockScroll: true,
    blockOutsidePointer: true,
    cutoutTrigger: true,
  })

  it('maps each kind’s modal setting to today’s effects', () => {
    const table: [LayerKind, LayerModal, ReturnType<typeof effects>][] = [
      ['popover', true, MODAL_POPOVER],
      ['popover', 'trap-focus', MARKED],
      ['popover', false, MARKED],
      ['covering-popover', true, { ...MODAL_POPOVER, cutoutTrigger: false }],
      ['covering-popover', 'trap-focus', MARKED],
      ['covering-popover', false, MARKED],
      ['anchored', true, MARKED],
      ['anchored', false, MARKED],
      [
        'dialog',
        true,
        effects({
          trapFocus: true,
          hideOutside: true,
          markOutside: true,
          lockScroll: true,
          blockOutsidePointer: true,
        }),
      ],
      [
        'dialog',
        'trap-focus',
        effects({ trapFocus: true, hideOutside: true, markOutside: true }),
      ],
      ['dialog', false, MARKED],
    ]
    for (const [kind, modal, expected] of table) {
      expect([kind, modal, modalSettings(kind, modal)]).toEqual([
        kind,
        modal,
        { ...expected, kind },
      ])
    }
  })

  /** A layer of `kind` with `modal`, its popup `width` wide on a page 400 wide. */
  function modalSetup(
    kind: LayerKind,
    modal: LayerModal,
    options: Partial<LayerOptions<FakeNode, FakeEvent>> & {
      width?: number
    } = {},
  ) {
    const page = createFakePage()
    const context = setup(page, { ...modalSettings(kind, modal), ...options })
    page.widths.set(context.popup, { popup: options.width ?? 200, page: 400 })
    return context
  }

  it('has none while closed, and today’s once open', () => {
    const { layer } = modalSetup('popover', true)
    expect(layer.getSnapshot().modal).toEqual(NO_MODAL_EFFECTS)

    layer.open('mouse')
    expect(layer.getSnapshot().modal).toEqual(MODAL_POPOVER)
  })

  it('has none on a popover a hover opened', () => {
    const { layer } = modalSetup('popover', true)
    layer.open('hover')
    expect(layer.getSnapshot().modal).toEqual(NO_MODAL_EFFECTS)
  })

  it('locks the scroll on a popover a touch opened only when it’s within 20px of the page’s width, its backdrop either way', () => {
    for (const [width, lockScroll] of [
      [380, true],
      [379, false],
      [200, false],
    ] as const) {
      const { layer } = modalSetup('popover', true, { width })
      layer.open('touch')
      expect([width, layer.getSnapshot().modal]).toEqual([
        width,
        { ...MODAL_POPOVER, lockScroll },
      ])
    }
  })

  it('measures the positioner, when it has one, and doesn’t lock when nothing can be measured', () => {
    const page = createFakePage()
    const positioner = page.node(page.body, 'positioner')
    page.widths.set(positioner, { popup: 400, page: 400 })
    const measured = setup(page, {
      ...modalSettings('popover', true),
      getPositioner: () => positioner,
    })
    measured.layer.open('touch')
    expect(measured.layer.getSnapshot().modal.lockScroll).toBe(true)

    const unmeasured = setup(createFakePage(), modalSettings('popover', true))
    unmeasured.layer.open('touch')
    expect(unmeasured.layer.getSnapshot().modal.lockScroll).toBe(false)
  })

  it('has neither rule for a dialog', () => {
    const { layer } = modalSetup('dialog', true, { width: 100 })
    layer.open('touch')
    expect(layer.getSnapshot().modal.lockScroll).toBe(true)
  })

  it('keeps a trap a hover’s open set, as its focus handling does', () => {
    const { layer } = modalSetup('popover', false, { trapFocus: true })
    layer.open('hover')
    expect(layer.getSnapshot().modal).toEqual(effects({ trapFocus: true }))
  })

  it('keeps only its backdrop once it closed, until its exit completes', () => {
    const { page, layer } = modalSetup('popover', true)
    const told = vi.fn()
    layer.subscribe(told)
    layer.open('mouse')
    layer.close()

    expect(layer.getSnapshot().modal).toEqual(
      effects({ blockOutsidePointer: true, cutoutTrigger: true }),
    )
    told.mockClear()
    layer.exitComplete()
    page.flushMicrotasks()
    expect(layer.getSnapshot().modal).toEqual(NO_MODAL_EFFECTS)
    expect(told).toHaveBeenCalledTimes(1)

    const plain = modalSetup('popover', false)
    plain.layer.open('mouse')
    plain.layer.close()
    expect(plain.layer.getSnapshot().modal).toEqual(NO_MODAL_EFFECTS)
  })

  it('drops its backdrop when the exit is reported before the close, in the same commit', () => {
    const { page, layer } = modalSetup('popover', true)
    layer.open('mouse')

    // A child popup's unmount reports it first
    layer.exitComplete()
    layer.close()
    page.flushMicrotasks()

    expect(layer.getSnapshot().modal).toEqual(NO_MODAL_EFFECTS)
  })

  it('keeps the effects of an open that came after the exit reported', () => {
    const { page, layer } = modalSetup('popover', true)
    layer.open('mouse')
    layer.close()
    layer.exitComplete()
    layer.open('mouse')
    page.flushMicrotasks()

    expect(layer.getSnapshot().modal).toEqual(MODAL_POPOVER)
  })

  it('measures a touch’s open again once its element appears, or `lockScroll` comes on', () => {
    const page = createFakePage()
    let positioner: FakeNode | null = null
    const { layer } = setup(page, {
      ...modalSettings('popover', true),
      getPositioner: () => positioner,
    })
    // Its popup isn't measured: nothing on the page yet
    layer.open('touch')
    expect(layer.getSnapshot().modal.lockScroll).toBe(false)
    const told = vi.fn()
    layer.subscribe(told)

    positioner = page.node(page.body, 'positioner')
    page.widths.set(positioner, { popup: 400, page: 400 })
    layer.measure()
    expect(layer.getSnapshot().modal.lockScroll).toBe(true)
    expect(told).toHaveBeenCalledTimes(1)

    // The same element isn't read again
    page.widths.set(positioner, { popup: 100, page: 400 })
    layer.measure()
    expect(layer.getSnapshot().modal.lockScroll).toBe(true)

    // Measured again as `lockScroll` comes back on, as Base UI's lock is
    // enabled again
    layer.configure(modalSettings('popover', false))
    layer.configure(modalSettings('popover', true))
    expect(layer.getSnapshot().modal.lockScroll).toBe(false)

    const later = modalSetup('popover', false, { width: 400 })
    later.layer.open('touch')
    later.layer.configure(modalSettings('popover', true))
    expect(later.layer.getSnapshot().modal).toEqual(MODAL_POPOVER)
  })

  it('follows the open type a click gives a hover’s open, measuring a touch’s', () => {
    const { layer } = modalSetup('popover', true, { width: 400 })
    layer.open('hover')
    const told = vi.fn()
    layer.subscribe(told)

    layer.updateOpenType('hover')
    expect(told).not.toHaveBeenCalled()
    layer.updateOpenType('mouse')
    expect(layer.getSnapshot().modal).toEqual(MODAL_POPOVER)
    expect(told).toHaveBeenCalledTimes(1)
    layer.updateOpenType('touch')
    expect(layer.getSnapshot().modal).toEqual(MODAL_POPOVER)

    layer.close()
    layer.updateOpenType('mouse')
    expect(layer.getSnapshot().open).toBe(false)
  })

  it('follows a change of its settings while open, telling only of a change', () => {
    const { layer } = modalSetup('popover', true)
    layer.open('mouse')
    const before = layer.getSnapshot()
    const told = vi.fn()
    layer.subscribe(told)

    layer.configure(modalSettings('popover', true))
    expect(layer.getSnapshot()).toBe(before)
    expect(told).not.toHaveBeenCalled()

    layer.configure(modalSettings('popover', false))
    expect(layer.getSnapshot().modal).toEqual(MARKED)
    expect(told).toHaveBeenCalledTimes(1)
  })

  it('tells of its open when a layer nested in it is open, so it isn’t the topmost', () => {
    const page = createFakePage()
    const outer = setup(page, modalSettings('popover', true))
    const inner = setup(page, { trigger: page.node(outer.item) })
    outer.layer.open('mouse')
    inner.layer.open('mouse')
    outer.layer.close()
    const told = vi.fn()
    outer.layer.subscribe(told)

    outer.layer.open('mouse')

    expect(outer.layer.getSnapshot()).toMatchObject({
      open: true,
      topmost: false,
      modal: MODAL_POPOVER,
    })
    expect(told).toHaveBeenCalledTimes(1)
  })
})

describe('marks outside the popup', () => {
  /**
   * A layer whose popup sits in `positioner` (its marks go outside that),
   * marking outside as a popover's `modal` asks.
   */
  function marking(
    page: Page,
    popup: FakeNode,
    options: Partial<LayerOptions<FakeNode, FakeEvent>> & {
      positioner?: () => FakeNode | null
      modal?: boolean
    } = {},
  ) {
    return createLayer<FakeNode, FakeEvent>({
      environment: () => page.environment,
      clock: createFakeClock(),
      contains: (target) => popup.contains(target),
      getPopup: () => popup,
      getPositioner: options.positioner,
      ...modalSettings('popover', options.modal ?? false),
      ...options,
      onDismiss: () => 'applied',
    })
  }

  it('marks the page’s elements outside the popup, not what they hold, until it closes', () => {
    const page = createFakePage()
    const app = page.node(page.body, 'app')
    page.node(app, 'button')
    const popup = page.node(page.body, 'popup')
    page.node(popup, 'row')
    page.node(page.body, 'after')
    page.node(page.body, 'script')
    const layer = marking(page, popup)

    layer.open('mouse')
    expect(page.marked()).toEqual(['app', 'after'])

    layer.close()
    expect(page.marked()).toEqual([])
  })

  it('goes down through the elements holding its positioner, marking their other elements', () => {
    const page = createFakePage()
    page.node(page.body, 'app')
    const portal = page.node(page.body, 'portal')
    page.node(portal, 'backdrop')
    const positioner = page.node(portal, 'positioner')
    const popup = page.node(positioner, 'popup')
    page.node(popup, 'row')
    const layer = marking(page, popup, { positioner: () => positioner })

    layer.open('mouse')

    expect(page.marked()).toEqual(['app', 'backdrop'])
  })

  it('stands a popup in a shadow root for its host', () => {
    const page = createFakePage()
    page.node(page.body, 'app')
    const host = page.node(page.body, 'host')
    const popup = page.node(page.shadowRoot(host), 'popup')
    const layer = marking(page, popup)

    layer.open('mouse')

    expect(page.marked()).toEqual(['app'])
  })

  it('marks nothing on a hover’s open, and marks once a click keeps it open', () => {
    const page = createFakePage()
    page.node(page.body, 'app')
    const layer = marking(page, page.node(page.body, 'popup'))

    layer.open('hover')
    expect(page.marked()).toEqual([])
    layer.updateOpenType('mouse')
    expect(page.marked()).toEqual(['app'])
  })

  it('follows markOutside while open', () => {
    const page = createFakePage()
    page.node(page.body, 'app')
    const layer = marking(page, page.node(page.body, 'popup'))
    layer.open('mouse')

    layer.configure({ markOutside: false })
    expect(page.marked()).toEqual([])
    layer.configure({ markOutside: true })
    expect(page.marked()).toEqual(['app'])
  })

  it('marks once its element is on the page, and again when it changes', () => {
    const page = createFakePage()
    page.node(page.body, 'app')
    let positioner: FakeNode | null = null
    const popup = page.node(page.body, 'popup')
    // Until its positioner mounts, it's the popup
    const layer = marking(page, popup, { positioner: () => positioner })
    layer.open('mouse')
    expect(page.marked()).toEqual(['app'])

    const setAttribute = vi.spyOn(page.environment, 'setAttribute')
    const portal = page.node(page.body, 'portal')
    positioner = page.node(portal, 'positioner')
    layer.measure()

    expect(page.marked()).toEqual(['app', 'popup'])
    // Marked by both: never taken off between them
    expect(
      setAttribute.mock.calls.map(([node, , value]) => [node.name, value]),
    ).toEqual([['popup', '']])
  })

  it('leaves alone the portals nested in its own, open or not', () => {
    const page = createFakePage()
    page.node(page.body, 'app')
    const portal = page.node(page.body, 'portal')
    portal.portal = true
    const positioner = page.node(portal, 'positioner')
    const popup = page.node(positioner, 'popup')
    // A closed popup kept mounted, and a consumer's popover, portaled in it
    const kept = page.node(portal, 'kept portal')
    kept.portal = true
    page.node(kept, 'kept positioner')
    const consumer = page.node(portal, 'consumer portal')
    consumer.portal = true
    page.node(portal, 'backdrop')
    const layer = marking(page, popup, { positioner: () => positioner })

    layer.open('mouse')

    expect(page.marked()).toEqual(['app', 'backdrop'])
  })

  it('takes no marker on the page itself for a portal holding it', () => {
    const page = createFakePage()
    page.body.portal = true
    page.node(page.body, 'app')
    const other = page.node(page.body, 'other portal')
    other.portal = true
    const popup = page.node(page.body, 'popup')
    const layer = marking(page, popup)

    layer.open('mouse')

    // Not every portal on the page left alone
    expect(page.marked()).toEqual(['app', 'other portal'])
  })

  it('marks the page its popup is in, an iframe’s once it’s there, not the trigger’s', () => {
    const page = createFakePage()
    page.node(page.body, 'app')
    const trigger = page.node(page.body, 'trigger')
    const frame = page.frame()
    page.node(frame, 'frame page')
    let positioner: FakeNode | null = null
    const popup = page.node(page.body, 'popup (not yet)')
    const layer = marking(page, popup, {
      positioner: () => positioner,
      getTrigger: () => trigger,
      getPopup: () => (positioner ? popup : null),
    })
    layer.open('mouse')
    expect(page.marked()).toEqual([])

    positioner = page.node(frame, 'positioner')
    layer.measure()

    expect(page.marked()).toEqual(['frame page'])
  })

  it('leaves the popups nested in it that are open alone, and a nested popup marks its own, released with it', () => {
    const page = createFakePage()
    page.node(page.body, 'app')
    const portal = page.node(page.body, 'portal')
    const outerPositioner = page.node(portal, 'outer positioner')
    const outerPopup = page.node(outerPositioner, 'outer popup')
    const innerTrigger = page.node(outerPopup, 'inner trigger')
    const innerPortal = page.node(portal, 'inner portal')
    const innerPositioner = page.node(innerPortal, 'inner positioner')
    const innerPopup = page.node(innerPositioner, 'inner popup')
    const outer = marking(page, outerPopup, {
      positioner: () => outerPositioner,
    })
    // Nested in it by its context, as the binding's `LayerContext` does
    const inner = marking(page, innerPopup, {
      positioner: () => innerPositioner,
      getTrigger: () => innerTrigger,
      parent: outer,
    })

    outer.open('mouse')
    expect(page.marked()).toEqual(['app', 'inner portal'])
    outer.close()

    // A framework opens the inner one first: the outer leaves it alone
    inner.open('mouse')
    outer.open('mouse')
    expect(page.marked()).toEqual(['app', 'outer positioner'])

    inner.close()
    expect(page.marked()).toEqual(['app'])
    outer.close()
    expect(page.marked()).toEqual([])
  })
})

describe('markOutside', () => {
  it('marks an element once for every popup marking it, until the last releases it', () => {
    const page = createFakePage()
    const shared = page.node(page.body, 'shared')
    const first = page.node(page.body, 'first')
    const second = page.node(page.body, 'second')

    const releaseFirst = markOutside(page.environment, [first], BASE_UI_MARKER)
    const releaseSecond = markOutside(
      page.environment,
      [second],
      BASE_UI_MARKER,
    )
    expect(page.marked()).toEqual(['shared', 'first', 'second'])

    releaseFirst()
    releaseFirst()
    expect(page.marked()).toEqual(['shared', 'first'])
    expect(shared.attributes.has('data-base-ui-inert')).toBe(true)
    releaseSecond()
    expect(page.marked()).toEqual([])
  })

  it('never takes off a mark it didn’t put on', () => {
    const page = createFakePage()
    const marked = page.node(page.body, 'marked before')
    marked.attributes.set('data-base-ui-inert', '')
    const popup = page.node(page.body, 'popup')

    markOutside(page.environment, [popup], BASE_UI_MARKER)()

    expect(page.marked()).toEqual(['marked before'])
  })

  it('takes its attribute and the test of one already set: an `aria-hidden="false"` isn’t', () => {
    const page = createFakePage()
    const shown = page.node(page.body, 'shown')
    shown.attributes.set('aria-hidden', 'false')
    const hidden = page.node(page.body, 'hidden')
    hidden.attributes.set('aria-hidden', 'true')
    const popup = page.node(page.body, 'popup')
    const ariaHidden = ARIA_HIDDEN

    const release = markOutside(page.environment, [popup], ariaHidden)
    expect(shown.attributes.get('aria-hidden')).toBe('true')
    // Counted apart from the marker, which still goes on
    expect(page.marked()).toEqual([])
    const releaseMarker = markOutside(page.environment, [popup], BASE_UI_MARKER)
    expect(page.marked()).toEqual(['shown', 'hidden'])
    release()

    expect(shown.attributes.has('aria-hidden')).toBe(false)
    expect(hidden.attributes.get('aria-hidden')).toBe('true')
    expect(page.marked()).toEqual(['shown', 'hidden'])
    releaseMarker()
    expect(page.marked()).toEqual([])
  })

  it('marks the whole page when what it leaves alone isn’t on it', () => {
    const page = createFakePage()
    page.node(page.body, 'app')
    const gone = new FakeNode(null, 'gone')

    const release = markOutside(page.environment, [gone, null], BASE_UI_MARKER)

    expect(page.marked()).toEqual(['app'])
    release()
  })
})

describe('focus moving into a popup in a shadow root', () => {
  it('doesn’t dismiss when focus leaves the trigger for it (its host, retargeted)', () => {
    const page = createFakePage()
    const host = page.node(page.body, 'host')
    const shadowRoot = page.shadowRoot(host)
    const popup = page.node(shadowRoot, 'popup')
    const { layer, trigger, dismissals } = setup(page, {
      getPopup: () => popup,
      contains: (target) => target === trigger || popup.contains(target),
    })
    layer.open('mouse')

    page.focusout(trigger, host)
    expect(dismissals).toEqual([])

    page.focusout(trigger, page.node(page.body, 'elsewhere'))
    expect(reasons(dismissals)).toEqual(['focus-out'])
  })
})

describe('hides the page outside a modal dialog', () => {
  /**
   * A page holding a button, the dialog's trigger, a live region and an
   * element after them, and the dialog's portal: its backdrop, its guards
   * and its popup.
   */
  function dialogSetup(modal: LayerModal, kind: LayerKind = 'dialog') {
    const page = createFakePage()
    const app = page.node(page.body, 'app')
    page.node(app, 'before')
    const trigger = page.node(app, 'trigger')
    page.node(app, 'live').attributes.set('aria-live', 'polite')
    page.node(app, 'after')
    const portal = page.node(page.body, 'portal')
    portal.portal = true
    page.node(portal, 'backdrop')
    const start = page.node(portal, 'start guard')
    const popup = page.node(portal, 'popup')
    page.node(popup, 'row')
    const end = page.node(portal, 'end guard')
    const layer = createLayer<FakeNode, FakeEvent>({
      environment: () => page.environment,
      clock: createFakeClock(),
      contains: (target) => trigger.contains(target) || popup.contains(target),
      getPopup: () => popup,
      getTrigger: () => trigger,
      getInsideElements: () => [start, end],
      ...modalSettings(kind, modal),
      onDismiss: () => 'applied',
    })
    return { page, layer, app }
  }

  it('hides what it passes, deep in the page, but the live regions and its guards; the trigger too', () => {
    const { page, layer } = dialogSetup(true)
    layer.open('mouse')

    expect(page.hidden()).toEqual(['before', 'trigger', 'after', 'backdrop'])
    // The marker stops higher, and marks the guards
    expect(page.marked()).toEqual([
      'app',
      'backdrop',
      'start guard',
      'end guard',
    ])

    layer.close()
    expect(page.hidden()).toEqual([])
    expect(page.marked()).toEqual([])
  })

  it('hides with `trap-focus` too, and not with `modal={false}` or for a popover', () => {
    const trapped = dialogSetup('trap-focus')
    trapped.layer.open('mouse')
    expect(trapped.page.hidden()).toEqual([
      'before',
      'trigger',
      'after',
      'backdrop',
    ])

    for (const [modal, kind] of [
      [false, 'dialog'],
      [true, 'popover'],
    ] as const) {
      const { page, layer } = dialogSetup(modal, kind)
      layer.open('mouse')
      expect(page.hidden()).toEqual([])
      expect(page.marked()).not.toEqual([])
    }
  })

  it('leaves an element hidden before it hidden, and follows hideOutside while open', () => {
    const { page, layer, app } = dialogSetup(true)
    const hiddenBefore = page.node(app, 'hidden before')
    hiddenBefore.attributes.set('aria-hidden', 'true')
    layer.open('mouse')

    layer.configure({ hideOutside: false })
    expect(page.hidden()).toEqual(['hidden before'])
    expect(page.marked()).toContain('app')

    layer.configure({ hideOutside: true })
    expect(page.hidden()).toContain('before')
    layer.close()
    expect(page.hidden()).toEqual(['hidden before'])
  })
})

describe('outer focus guards', () => {
  /**
   * Base UI's page around an open popup: a button, the trigger between its
   * guards, the portal's guards where it renders, a button after them, and
   * the popup portaled at the page's end, its rows between its own guards.
   */
  function outerSetup(options: Parameters<typeof setup>[1] = {}) {
    const page = createFakePage()
    const before = page.node(page.body, 'before', true)
    const beforeTrigger = page.node(page.body, 'before trigger', true)
    const trigger = page.node(page.body, 'trigger', true)
    const afterTrigger = page.node(page.body, 'after trigger', true)
    const beforePortal = page.node(page.body, 'before portal', true)
    const afterPortal = page.node(page.body, 'after portal', true)
    const after = page.node(page.body, 'after', true)
    const inner: FakeNode[] = []
    const context = setup(page, {
      trigger,
      contains: (target) =>
        trigger.contains(target) ||
        context.popup.contains(target) ||
        inner.includes(target as FakeNode),
      getInsideElements: () => inner,
      getOuterGuards: () => ({
        'before-trigger': beforeTrigger,
        'after-trigger': afterTrigger,
        'before-portal': beforePortal,
        'after-portal': afterPortal,
      }),
      ...options,
    })
    const first = page.node(context.popup, 'first', true)
    const last = page.node(context.popup, 'last', true)
    inner.push(page.node(page.body, 'end guard', true))
    context.layer.open('keyboard')
    const event = (): FakeEvent => ({ type: 'focus', defaultPrevented: false })
    return {
      ...context,
      before,
      beforeTrigger,
      trigger,
      afterTrigger,
      beforePortal,
      afterPortal,
      after,
      first,
      last,
      endGuard: inner[0] as FakeNode,
      event,
    }
  }

  it('closes as focus reaches the guard before the trigger, from the page or the trigger, and goes back before it', () => {
    const { page, layer, before, beforeTrigger, trigger, dismissals, event } =
      outerSetup()

    // Tab from the page's element before it
    layer.outerGuard('before-trigger', beforeTrigger, event(), before)
    expect(page.focus.active).toBe(before)
    // Shift+Tab off the trigger
    layer.outerGuard('before-trigger', beforeTrigger, event(), trigger)
    expect(page.focus.active).toBe(before)
    expect(reasons(dismissals)).toEqual(['focus-out', 'focus-out'])
  })

  it('takes focus from the page into the popup: its first tabbable after the trigger’s guard or before the portal’s, its last from after them', () => {
    const {
      page,
      layer,
      trigger,
      after,
      afterTrigger,
      beforePortal,
      afterPortal,
      first,
      last,
      dismissals,
      event,
    } = outerSetup()

    layer.outerGuard('after-trigger', afterTrigger, event(), trigger)
    expect(page.focus.active).toBe(first)
    layer.outerGuard('before-portal', beforePortal, event(), afterTrigger)
    expect(page.focus.active).toBe(first)
    // Shift+Tab from the element after them
    layer.outerGuard('after-portal', afterPortal, event(), after)
    expect(page.focus.active).toBe(last)
    expect(dismissals).toEqual([])
  })

  it('takes Tab out of the popup past its guards to the page after them, asking to be dismissed; Shift+Tab before the trigger', () => {
    const {
      page,
      layer,
      before,
      after,
      afterTrigger,
      beforePortal,
      afterPortal,
      first,
      last,
      endGuard,
      dismissals,
      event,
    } = outerSetup()

    layer.outerGuard('after-portal', afterPortal, event(), last)
    expect(page.focus.active).toBe(after)
    layer.outerGuard('after-trigger', afterTrigger, event(), endGuard)
    expect(page.focus.active).toBe(after)
    expect(reasons(dismissals)).toEqual(['focus-out', 'focus-out'])

    // Back before the trigger, past its own guard
    layer.outerGuard('before-portal', beforePortal, event(), first)
    expect(page.focus.active).toBe(before)
    expect(dismissals).toHaveLength(2)
  })

  it('wraps to the popup’s first tabbable when that dismissal is canceled', () => {
    const { page, layer, afterPortal, first, last, event } = outerSetup({
      result: 'canceled',
    })

    layer.outerGuard('after-portal', afterPortal, event(), last)
    expect(page.focus.active).toBe(first)
  })

  it('passes over its outer guards as Tab leaves the popup at its end', () => {
    const { page, layer, last, after, event } = outerSetup()

    layer.focusGuard('end', event(), last)
    expect(page.focus.active).toBe(after)
  })

  it('does nothing while it traps focus; closed, as its popup exits, the trigger’s guard still asks to be dismissed', () => {
    const trapped = outerSetup({ trapFocus: true })
    trapped.page.focus.active = trapped.last
    trapped.layer.outerGuard(
      'before-trigger',
      trapped.beforeTrigger,
      trapped.event(),
      trapped.trigger,
    )
    expect(trapped.page.focus.active).toBe(trapped.last)
    expect(trapped.dismissals).toEqual([])

    const closed = outerSetup()
    closed.layer.close()
    // The trigger's guard acts as the popup exits
    closed.layer.outerGuard(
      'before-trigger',
      closed.beforeTrigger,
      closed.event(),
      closed.trigger,
    )
    expect(closed.page.focus.active).toBe(closed.before)
    expect(reasons(closed.dismissals)).toEqual(['focus-out'])
    // The others move focus as they would while open
    closed.layer.outerGuard(
      'after-portal',
      closed.afterPortal,
      closed.event(),
      closed.last,
    )
    expect(closed.page.focus.active).toBe(closed.after)
    expect(closed.dismissals).toHaveLength(2)
  })

  it('reads focus moving from the trigger onto its guards but the one before it as staying: no focus-out', () => {
    const {
      page,
      trigger,
      beforeTrigger,
      afterTrigger,
      beforePortal,
      afterPortal,
      dismissals,
    } = outerSetup()

    for (const guard of [afterTrigger, beforePortal, afterPortal]) {
      page.focusout(trigger, guard)
    }
    expect(dismissals).toEqual([])
    page.focusout(trigger, beforeTrigger)
    expect(reasons(dismissals)).toEqual(['focus-out'])
  })

  it('leaves a popup with nothing tabbable at its end as a guard would take focus in', () => {
    const page = createFakePage()
    const trigger = page.node(page.body, 'trigger', true)
    const afterTrigger = page.node(page.body, 'after trigger', true)
    const after = page.node(page.body, 'after', true)
    const { layer, dismissals } = setup(page, {
      trigger,
      getOuterGuards: () => ({ 'after-trigger': afterTrigger }),
    })
    layer.open('keyboard')

    layer.outerGuard(
      'after-trigger',
      afterTrigger,
      { type: 'focus', defaultPrevented: false },
      trigger,
    )
    expect(page.focus.active).toBe(after)
    expect(reasons(dismissals)).toEqual(['focus-out'])
  })

  it('puts its content back in Tab’s order only for a guard taking focus in', () => {
    const enableFocusInside = vi.fn()
    const { layer, before, beforeTrigger, trigger, afterPortal, after, event } =
      outerSetup({ enableFocusInside, result: 'canceled' })

    layer.outerGuard('before-trigger', beforeTrigger, event(), before)
    layer.outerGuard('before-trigger', beforeTrigger, event(), trigger)
    expect(enableFocusInside).not.toHaveBeenCalled()
    layer.outerGuard('after-portal', afterPortal, event(), after)
    expect(enableFocusInside).toHaveBeenCalledTimes(1)
  })
})

describe('nested focus order', () => {
  /**
   * An outer popup whose last element is an inner popup's trigger, and the
   * inner popup, portaled at the page's end, nested in it.
   */
  function nestedSetup(
    options: { innerFirst?: boolean; outerTraps?: boolean } = {},
  ) {
    const page = createFakePage()
    const before = page.node(page.body, 'before', true)
    const trigger = page.node(page.body, 'trigger', true)
    const after = page.node(page.body, 'after', true)
    const outer = setup(page, { trigger, trapFocus: options.outerTraps })
    const outerFirst = page.node(outer.popup, 'outer first', true)
    const innerTrigger = page.node(outer.popup, 'inner trigger', true)
    if (options.innerFirst) {
      // Its trigger first, then another element of the outer popup
      page.node(outer.popup, 'outer last', true)
    }
    const inner = setup(page, { trigger: innerTrigger, parent: outer.layer })
    const innerFirst = page.node(inner.popup, 'inner first', true)
    const innerLast = page.node(inner.popup, 'inner last', true)
    outer.layer.open('keyboard')
    inner.layer.open('keyboard')
    const event = (): FakeEvent => ({ type: 'focus', defaultPrevented: false })
    return {
      page,
      before,
      trigger,
      after,
      outer,
      inner,
      outerFirst,
      innerTrigger,
      innerFirst,
      innerLast,
      event,
    }
  }

  it('takes Tab out of a nested popup’s end out of its parent too, when its trigger is the parent’s last: both asked to be dismissed, inner first', () => {
    const { page, after, inner, outer, innerLast, event } = nestedSetup()
    const order: string[] = []
    inner.layer.configure({
      onDismiss: () => {
        order.push('inner')
        return 'applied'
      },
    })
    outer.layer.configure({
      onDismiss: () => {
        order.push('outer')
        return 'applied'
      },
    })

    inner.layer.focusGuard('end', event(), innerLast)

    expect(page.focus.active).toBe(after)
    expect(order).toEqual(['inner', 'outer'])
  })

  it('stays in the parent when something in it follows the nested trigger, and Shift+Tab goes back to that trigger', () => {
    const { page, inner, outer, innerTrigger, innerFirst, innerLast, event } =
      nestedSetup({ innerFirst: true })

    inner.layer.focusGuard('end', event(), innerLast)
    expect(page.focus.active?.name).toBe('outer last')
    expect(reasons(inner.dismissals)).toEqual(['focus-out'])
    expect(outer.dismissals).toEqual([])

    inner.layer.focusGuard('start', event(), innerFirst)
    expect(page.focus.active).toBe(innerTrigger)
  })

  it('takes Tab out of the nested popup’s end out of its parent too once both closed (a key handler closed every level), while they exit', () => {
    const { page, after, inner, outer, innerLast, event } = nestedSetup()
    inner.layer.close()
    outer.layer.close()

    inner.layer.focusGuard('end', event(), innerLast)

    expect(page.focus.active).toBe(after)
    // Each asks again, as Base UI's guards do once closed
    expect(reasons(inner.dismissals)).toEqual(['focus-out'])
    expect(reasons(outer.dismissals)).toEqual(['focus-out'])
  })

  it('stops at a parent that traps focus: round to its first element, with no dismissal of it', () => {
    const { page, inner, outer, outerFirst, innerLast, event } = nestedSetup({
      outerTraps: true,
    })

    inner.layer.focusGuard('end', event(), innerLast)

    expect(page.focus.active).toBe(outerFirst)
    expect(reasons(inner.dismissals)).toEqual(['focus-out'])
    expect(outer.dismissals).toEqual([])
  })

  it('drops the parent it closed with once its exit completes', () => {
    const { page, inner, outer, trigger, innerLast, event } = nestedSetup()
    inner.layer.close()
    outer.layer.close()
    inner.layer.exitComplete()
    page.flush(inner.clock)

    inner.layer.focusGuard('end', event(), innerLast)
    // Past its own trigger, round the page: no parent to leave
    expect(page.focus.active).not.toBe(trigger)
    expect(outer.dismissals).toEqual([])
  })
})

describe('the focus return as its popup exits', () => {
  it('follows Shift+Tab out of its start to a named target, as Base UI’s start guard lets it', () => {
    const { page, clock, layer, before, trigger, first, guardEvent } =
      guardSetupForReturn()
    layer.configure({ finalFocus: () => before })
    layer.close()

    layer.focusGuard('start', guardEvent(), first)
    expect(page.focus.active).toBe(trigger)
    layer.exitComplete()
    page.flush(clock)

    expect(page.focus.active).toBe(before)
  })
})

/** A popup open from its trigger, between a button before and one after. */
function guardSetupForReturn() {
  const page = createFakePage()
  const before = page.node(page.body, 'before', true)
  const trigger = page.node(page.body, 'trigger', true)
  page.node(page.body, 'after', true)
  const context = setup(page, { trigger })
  const first = page.node(context.popup, 'first', true)
  context.layer.open('keyboard')
  page.focus.active = first
  const guardEvent = (): FakeEvent => ({
    type: 'focus',
    defaultPrevented: false,
  })
  return { ...context, before, trigger, first, guardEvent }
}

describe('a popup that lands in another document', () => {
  it('takes the layer there as it measures: its listeners, its stack, and the page it moves focus on', () => {
    const main = createFakePage()
    const frame = createFakePage()
    let page = main
    const { layer, popup, clock, dismissals } = setup(main, {
      environment: () => page.environment,
    })
    const other = setup(frame)
    const outside = frame.node(frame.body, 'outside in the frame', true)
    other.layer.open()
    layer.open('keyboard')
    // Its popup portaled into the frame, a commit after it opened
    page = frame
    layer.measure()

    // Focus moves in on the frame's page
    main.flush(clock)
    frame.flush(clock)
    expect(main.focus.calls).toEqual([])
    expect(frame.focus.calls.map(([node]) => node)).toEqual([popup])

    // Topmost of the frame's stack, above the one opened there before
    expect(layer.getSnapshot().topmost).toBe(true)
    const key = frame.escape()
    expect(dismissals).toEqual([{ reason: 'escape-key', event: key }])
    expect(other.dismissals).toEqual([])
    // Presses on the page it left aren't heard
    main.pointerdown(main.node(main.body, 'outside on the main page'))
    expect(dismissals).toHaveLength(1)
    frame.pointerdown(outside)
    expect(reasons(dismissals)).toEqual(['escape-key', 'outside-press'])
  })

  it('drops a focus move still waiting on its dispatch on the page it left', () => {
    const main = createFakePage()
    const frame = createFakePage()
    let page = main
    // Presses don't dismiss it: only the focus move could
    const { layer, item, outside, dismissals } = setup(main, {
      environment: () => page.environment,
      outsidePress: false,
    })
    layer.open()

    // Focus leaving the popup under a press outside, decided once its
    // dispatch is over: the popup lands in the frame meanwhile
    main.pointerdown(outside)
    main.focusout(item, outside, {
      onTheWay: () => {
        page = frame
        layer.measure()
      },
    })

    expect(dismissals).toEqual([])
  })

  it('stays where it is while its popup’s page is the same', () => {
    const { page, layer, dismissals } = setup()
    layer.open()
    layer.measure()
    page.escape()
    expect(reasons(dismissals)).toEqual(['escape-key'])
  })
})
