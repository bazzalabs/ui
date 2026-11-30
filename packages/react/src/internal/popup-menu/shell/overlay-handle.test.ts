import { afterEach, describe, expect, it, vi } from 'vitest'
import { createOverlayHandle } from './overlay-handle.js'
import { OverlayRootStore } from './overlay-root.js'

afterEach(() => {
  vi.restoreAllMocks()
})

function rootStore() {
  const store = new OverlayRootStore(false, false)
  const asked: string[] = []
  store.context.onOpenChange = (open, details) =>
    asked.push(`${open} ${details.reason} ${details.trigger?.id ?? '-'}`)
  return { store, asked }
}

describe('OverlayHandle', () => {
  it('gives its triggers a closed stand-in while no root is attached, which nothing opens', () => {
    const handle = createOverlayHandle()
    const stand = handle.store
    expect(handle.serverStore).toBe(stand)
    const asked = vi.fn()
    stand.context.onOpenChange = asked
    expect(stand.requestOpenChange(true, 'trigger-press').isCanceled).toBe(true)
    expect(asked).not.toHaveBeenCalled()
    stand.set('open', true)
    stand.update({ open: true })
    expect(stand.state.open).toBe(false)
    expect(handle.isOpen).toBe(false)
  })

  it('is the newest attached root’s, the one before taking over as it detaches', () => {
    const handle = createOverlayHandle()
    const told = vi.fn()
    handle.subscribeStore(told)
    const a = rootStore()
    const b = rootStore()
    const detachA = handle.attachStore(a.store)
    const detachB = handle.attachStore(b.store)
    expect(handle.store).toBe(b.store)
    detachB()
    expect(handle.store).toBe(a.store)
    detachA()
    expect(handle.store).toBe(handle.serverStore)
    expect(told).toHaveBeenCalledTimes(4)
  })

  it('opens from a trigger it finds by id (on the stand-in too, as a root attaches), and throws for none', () => {
    const handle = createOverlayHandle()
    const trigger = document.createElement('button')
    trigger.id = 'first'
    // Registered while no root was attached, not moved yet
    handle.store.context.triggers.set('first', trigger)
    const { store, asked } = rootStore()
    handle.attachStore(store)
    handle.open('first')
    expect(asked).toEqual(['true imperative-action first'])
    expect(store.state.triggerElement).toBe(trigger)
    expect(handle.isOpen).toBe(true)
    expect(() => handle.open('missing')).toThrow(/missing/)
    handle.close()
    expect(asked.at(-1)).toBe('false imperative-action -')
    // No id: from no trigger, as Base UI's
    handle.open('')
    expect(asked.at(-1)).toBe('true imperative-action -')
  })

  it('ignores open and close, with a warning, while no root is attached', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const handle = createOverlayHandle()
    expect(() => handle.open('missing')).not.toThrow()
    handle.close()
    expect(warn).toHaveBeenCalledTimes(2)
  })
})
