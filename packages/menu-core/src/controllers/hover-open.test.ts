import { describe, expect, it } from 'vitest'
import { REASONS } from '../events/reasons.js'
import { createFakeClock } from '../platform/clock.js'
import {
  HoverOpenController,
  type HoverOpenSettings,
  PATIENT_CLICK_MS,
} from './hover-open.js'
import type { SafePolygonInput } from './safe-polygon.js'
import { isInSafePolygon, SafePolygon } from './safe-polygon.js'

const rect = (left: number, top: number, width: number, height: number) => ({
  left,
  top,
  width,
  height,
  right: left + width,
  bottom: top + height,
})

// A trigger at (100, 100), 50 × 20, and its popup 20px below it, 200 × 100
const TRIGGER = rect(100, 100, 50, 20)
const POPUP = rect(25, 140, 200, 100)

/**
 * A root around the controller, as the popover root has it: asked to open
 * or close, it applies the change and reports it back (`open.change`).
 */
function setup(settings: Partial<HoverOpenSettings> = {}) {
  const clock = createFakeClock()
  const trigger = { name: 'trigger' }
  const other = { name: 'other' }
  const state = {
    open: false,
    closing: false,
    active: null as object | null,
    child: false,
  }
  const asked: string[] = []
  let onMove: ((input: SafePolygonInput) => void) | null = null
  const hover: HoverOpenController<object> = new HoverOpenController<object>({
    clock,
    onOpenChange: (open, event, from) => {
      const type = (event as { type: string }).type
      asked.push(`${open} ${type}`)
      change(open, REASONS.triggerHover, type)
      if (open && from) state.active = from
    },
    isOpen: () => state.open,
    isClosing: () => state.closing,
    activeTrigger: () => state.active,
    side: () => 'bottom',
    rects: () => (state.open ? { trigger: TRIGGER, popup: POPUP } : null),
    hasOpenChild: () => state.child,
    listen: (listener) => {
      onMove = listener
      return () => {
        onMove = null
      }
    },
  })
  const own = { delay: 100, closeDelay: 0, enabled: true, popup: true }
  hover.setTrigger(trigger, { ...own, ...settings })
  hover.setTrigger(other, own)
  function change(open: boolean, reason: string, eventType: string) {
    hover.send({
      type: 'open.change',
      open,
      wasOpen: state.open,
      reason,
      eventType,
    })
    state.open = open
  }
  const ev = (type: string) => ({ type })
  return {
    clock,
    hover,
    state,
    asked,
    trigger,
    other,
    /** The mouse enters the trigger, and moves over it. */
    enter(at = trigger) {
      hover.send({ type: 'trigger.pointer', pointerType: 'mouse' })
      hover.send({
        type: 'trigger.enter',
        trigger: at,
        event: ev('mouseenter'),
      })
      hover.send({
        type: 'trigger.move',
        trigger: at,
        event: ev('mousemove'),
        movement: 4,
      })
    },
    move(movement: number) {
      hover.send({
        type: 'trigger.move',
        trigger,
        event: ev('mousemove'),
        movement,
      })
    },
    /** The mouse leaves the trigger's bottom edge at `x`. */
    leave(x = 125) {
      hover.send({
        type: 'trigger.leave',
        trigger,
        event: ev('mouseleave'),
        point: { x, y: 120 },
        intoTrigger: false,
        intoPopup: false,
      })
    },
    pointer(x: number, y: number, over: SafePolygonInput['over'] = null) {
      onMove?.({ type: 'move', point: { x, y }, over })
    },
    tracking: () => onMove !== null,
    /** A click's open, or another reason's change. */
    change,
  }
}

describe('HoverOpenController', () => {
  it('opens once the mouse rests on the trigger for its delay, each move waiting again while no trigger is active', () => {
    const t = setup()
    t.enter()
    t.clock.advance(60)
    t.move(1)
    t.clock.advance(99)
    expect(t.asked).toEqual([])
    t.clock.advance(1)
    expect(t.asked).toEqual(['true mousemove'])
  })

  it('doesn’t wait again for a move under √2 px over the active trigger', () => {
    const t = setup()
    t.state.active = t.trigger
    t.enter()
    t.clock.advance(60)
    t.move(1)
    t.clock.advance(39)
    expect(t.asked).toEqual([])
    t.clock.advance(1)
    expect(t.asked).toEqual(['true mousemove'])
  })

  it('opens as the mouse enters with no delay', () => {
    const t = setup({ delay: 0 })
    t.enter()
    expect(t.asked).toEqual(['true mouseenter'])
  })

  it('leaves a touch, or a pen that isn’t mouse-like, alone', () => {
    const t = setup({ delay: 0 })
    t.hover.send({ type: 'trigger.pointer', pointerType: 'touch' })
    t.hover.send({ type: 'trigger.enter', trigger: t.trigger, event: {} })
    t.hover.send({
      type: 'trigger.move',
      trigger: t.trigger,
      event: {},
      movement: 4,
    })
    t.clock.advance(500)
    expect(t.asked).toEqual([])
  })

  it('doesn’t open once it closed before the wait was over', () => {
    const t = setup()
    t.enter()
    t.change(false, REASONS.escapeKey, 'keydown')
    t.clock.advance(200)
    expect(t.asked).toEqual([])
  })

  it('closes as the pointer leaves the safe polygon, after its close delay', () => {
    const t = setup({ closeDelay: 50 })
    t.enter()
    t.clock.advance(100)
    t.leave()
    expect(t.tracking()).toBe(true)
    // Toward the popup: kept open
    t.clock.advance(5)
    t.pointer(120, 130)
    t.clock.advance(5)
    t.pointer(60, 138)
    expect(t.asked).toEqual(['true mousemove'])
    // Away from it: closes after its delay
    t.clock.advance(5)
    t.pointer(400, 130)
    expect(t.tracking()).toBe(false)
    t.clock.advance(49)
    expect(t.asked).toEqual(['true mousemove'])
    t.clock.advance(1)
    expect(t.asked).toEqual(['true mousemove', 'false mouseleave'])
  })

  it('stays open while the pointer crosses to the popup, and closes as it leaves it', () => {
    const t = setup()
    t.enter()
    t.clock.advance(100)
    t.leave()
    t.clock.advance(5)
    t.pointer(125, 135)
    t.clock.advance(5)
    t.pointer(125, 150, 'popup')
    t.clock.advance(1000)
    expect(t.asked).toEqual(['true mousemove'])
    t.hover.send({
      type: 'popup.leave',
      event: { type: 'mouseleave' },
      point: { x: 300, y: 150 },
      intoTrigger: false,
      intoChild: false,
    })
    expect(t.asked).toEqual(['true mousemove', 'false mouseleave'])
  })

  it('closes when the pointer rests in the polygon without reaching the popup', () => {
    const t = setup()
    t.enter()
    t.clock.advance(100)
    t.leave()
    t.clock.advance(5)
    t.pointer(90, 135)
    t.clock.advance(39)
    expect(t.asked).toEqual(['true mousemove'])
    t.clock.advance(1)
    expect(t.asked).toEqual(['true mousemove', 'false mouseleave'])
  })

  it('stays open while the pointer rests in the trough between the trigger and the popup', () => {
    const t = setup()
    t.enter()
    t.clock.advance(100)
    t.leave()
    t.clock.advance(5)
    t.pointer(125, 130)
    t.clock.advance(1000)
    expect(t.asked).toEqual(['true mousemove'])
  })

  it('closes once the pointer, having reached the popup, is anywhere outside the trigger but the trough', () => {
    const t = setup()
    t.enter()
    t.clock.advance(100)
    t.leave()
    t.clock.advance(5)
    t.pointer(125, 150, 'popup')
    t.clock.advance(5)
    // In the polygon, outside the trough
    t.pointer(60, 138)
    expect(t.asked).toEqual(['true mousemove', 'false mouseleave'])
  })

  it('keeps a pending close off once the pointer enters the popup', () => {
    const t = setup({ closeDelay: 50 })
    t.enter()
    t.clock.advance(100)
    t.leave()
    t.pointer(400, 130)
    t.clock.advance(20)
    t.hover.send({ type: 'popup.enter' })
    t.clock.advance(100)
    expect(t.asked).toEqual(['true mousemove'])
  })

  it('closes nothing while a popup nested in it is open', () => {
    const t = setup()
    t.enter()
    t.clock.advance(100)
    t.state.child = true
    t.leave()
    t.pointer(400, 130)
    t.clock.advance(100)
    expect(t.asked).toEqual(['true mousemove'])
  })

  it('leaves a click’s open, or one pressed inside on an element opening a popup, open as the pointer leaves', () => {
    const clicked = setup()
    clicked.change(true, REASONS.triggerPress, 'click')
    clicked.state.active = clicked.trigger
    clicked.leave()
    clicked.pointer(400, 130)
    expect(clicked.tracking()).toBe(false)

    const pressed = setup()
    pressed.enter()
    pressed.clock.advance(100)
    pressed.hover.send({ type: 'popup.press', opensPopup: true })
    pressed.leave()
    pressed.pointer(400, 130)
    pressed.clock.advance(100)
    expect(pressed.asked).toEqual(['true mousemove'])
  })

  it('opens at once on re-entering its trigger while a hover’s close exits', () => {
    const t = setup()
    t.enter()
    t.clock.advance(100)
    t.leave()
    t.pointer(400, 130)
    t.state.closing = true
    t.hover.send({ type: 'trigger.pointer', pointerType: 'mouse' })
    t.hover.send({
      type: 'trigger.enter',
      trigger: t.trigger,
      event: { type: 'mouseenter' },
    })
    expect(t.asked).toEqual([
      'true mousemove',
      'false mouseleave',
      'true mouseenter',
    ])
  })

  it('opens at once over another trigger of the open popup', () => {
    const t = setup()
    t.enter()
    t.clock.advance(100)
    t.enter(t.other)
    expect(t.asked).toEqual(['true mousemove', 'true mouseenter'])
    expect(t.state.active).toBe(t.other)
  })

  it('reads each trigger’s own delay', () => {
    const t = setup()
    t.hover.setTrigger(t.other, {
      delay: 800,
      closeDelay: 0,
      enabled: true,
      popup: true,
    })
    t.enter(t.other)
    t.clock.advance(100)
    expect(t.asked).toEqual([])
    t.clock.advance(700)
    expect(t.asked).toEqual(['true mousemove'])
  })

  it('closes as its trigger’s own settings say, whatever another trigger’s are', () => {
    const t = setup({ closeDelay: 50 })
    // A disabled sibling, with no close delay
    t.hover.setTrigger(t.other, {
      delay: 100,
      closeDelay: 0,
      enabled: false,
      popup: false,
    })
    t.enter()
    t.clock.advance(100)
    t.leave()
    t.pointer(400, 130)
    t.clock.advance(49)
    expect(t.asked).toEqual(['true mousemove'])
    t.clock.advance(1)
    expect(t.asked).toEqual(['true mousemove', 'false mouseleave'])
  })

  it('leaves the popup’s side to the trigger it’s open from: off while that one isn’t on hover', () => {
    const t = setup()
    t.hover.setTrigger(t.other, {
      delay: 100,
      closeDelay: 0,
      enabled: false,
      popup: false,
    })
    t.change(true, REASONS.triggerHover, 'mouseenter')
    t.state.active = t.other
    t.hover.send({
      type: 'popup.leave',
      event: { type: 'mouseleave' },
      point: { x: 300, y: 150 },
      intoTrigger: false,
      intoChild: false,
    })
    expect(t.asked).toEqual([])
  })

  it('leaves a pending close to run once the popup is open from a trigger whose popup side is off', () => {
    const t = setup({ closeDelay: 50 })
    t.hover.setTrigger(t.other, {
      delay: 100,
      closeDelay: 0,
      enabled: false,
      popup: false,
    })
    t.enter()
    t.clock.advance(100)
    t.leave()
    t.pointer(400, 130)
    // A press on the other trigger moves it there before the close is due
    t.change(true, REASONS.triggerPress, 'click')
    t.state.active = t.other
    t.hover.send({ type: 'popup.enter' })
    t.clock.advance(50)
    expect(t.asked).toEqual(['true mousemove', 'false mouseleave'])
  })

  it('drops the safe polygon of a trigger that’s gone', () => {
    const t = setup()
    t.enter()
    t.clock.advance(100)
    t.leave()
    expect(t.tracking()).toBe(true)
    t.hover.removeTrigger(t.other)
    expect(t.tracking()).toBe(true)
    t.hover.removeTrigger(t.trigger)
    expect(t.tracking()).toBe(false)
  })

  it('keeps a hover’s open on a click within the patient click’s time, not after', () => {
    const t = setup()
    t.enter()
    t.clock.advance(100)
    t.clock.advance(PATIENT_CLICK_MS - 1)
    expect(t.hover.sticks()).toBe(true)
    t.clock.advance(1)
    expect(t.hover.sticks()).toBe(false)
  })

  it('doesn’t keep a click’s open, nor one a click kept', () => {
    const t = setup()
    t.change(true, REASONS.triggerPress, 'click')
    expect(t.hover.sticks()).toBe(false)

    const kept = setup()
    kept.enter()
    kept.clock.advance(100)
    kept.change(true, REASONS.triggerPress, 'click')
    expect(kept.hover.sticks()).toBe(false)
    // Its pointer leaving leaves it open now
    kept.leave()
    expect(kept.tracking()).toBe(false)
  })
})

describe('SafePolygon', () => {
  it('draws Base UI’s polygon from where the pointer left toward the popup', () => {
    const origin = { x: 125, y: 120 }
    expect(
      isInSafePolygon({ x: 60, y: 138 }, origin, 'bottom', TRIGGER, POPUP),
    ).toBe(true)
    expect(
      isInSafePolygon({ x: 200, y: 138 }, origin, 'bottom', TRIGGER, POPUP),
    ).toBe(true)
    expect(
      isInSafePolygon({ x: 30, y: 122 }, origin, 'bottom', TRIGGER, POPUP),
    ).toBe(false)
    expect(
      isInSafePolygon({ x: 125, y: 110 }, origin, 'bottom', TRIGGER, POPUP),
    ).toBe(false)
  })

  it('closes as the pointer leaves from the side away from the popup, or moves slowly', () => {
    const clock = createFakeClock()
    const closes: string[] = []
    const polygon = (y: number) =>
      new SafePolygon({
        origin: { x: 125, y },
        side: 'bottom',
        rects: () => ({ trigger: TRIGGER, popup: POPUP }),
        hasOpenChild: () => false,
        onClose: () => closes.push(`left at ${y}`),
        clock,
      })
    polygon(100).handle({
      type: 'leave',
      point: { x: 125, y: 100 },
      over: 'trigger',
    })
    expect(closes).toEqual(['left at 100'])

    const slow = polygon(120)
    slow.handle({ type: 'move', point: { x: 90, y: 135 }, over: null })
    clock.advance(20)
    slow.handle({ type: 'move', point: { x: 90, y: 136 }, over: null })
    expect(closes).toEqual(['left at 100', 'left at 120'])
  })
})
