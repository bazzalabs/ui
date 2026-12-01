import { createFakeClock } from '@bazza-ui/menu-core'
import { act, render } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { LAYER_ANCHORED } from './layer-kinds.js'
import { LAYER_POPOVER } from './layer-kinds-hover.js'
import {
  OverlayRoot,
  type OverlayRootOwnProps,
  type OverlayRootStore,
  useOverlayRoot,
} from './overlay-root.js'

// Our own popover root's state beside its presence (the browser tests
// compare that with Base UI's): how and why it opened, the controlled
// `open`, and its overlay kinds. jsdom has no `getAnimations`, so a close
// completes once it's committed, as Base UI's does there.

let store: OverlayRootStore

function Read() {
  store = useOverlayRoot()
  const mounted = store.useState('mounted')
  return mounted ? <div ref={store.setPopupElement}>popup</div> : null
}

function setup(props: OverlayRootOwnProps = {}) {
  const clock = createFakeClock()
  const view = render(
    <OverlayRoot clock={clock} {...props}>
      <Read />
    </OverlayRoot>,
  )
  return { clock, view }
}

const request = (open: boolean, reason: string, event?: Event) =>
  act(() => {
    store.requestOpenChange(open, reason, event)
  })

describe('OverlayRoot', () => {
  it('notes how it opens only while closed, and forgets it once closed', () => {
    setup()
    act(() => store.setOpenMethod('touch'))
    expect(store.state.openMethod).toBe('touch')
    request(true, 'trigger-press')
    act(() => store.setOpenMethod('mouse'))
    expect(store.state.openMethod).toBe('touch')

    request(false, 'outside-press')
    expect(store.state.openMethod).toBeNull()
  })

  it('keeps why it last opened or closed, until it unmounts', () => {
    const onOpenChangeComplete = vi.fn()
    setup({ onOpenChangeComplete })
    request(true, 'trigger-press')
    expect(store.state.openReason).toBe('trigger-press')

    request(false, 'focus-out')
    // No animations to wait for: the close completes as it commits
    expect(store.state.mounted).toBe(false)
    expect(store.state.openReason).toBeNull()
    expect(store.state.instant).toBe('focus')
    expect(onOpenChangeComplete).toHaveBeenLastCalledWith(false)
  })

  it('follows a controlled `open`, telling of a change asked for without making it', () => {
    const onOpenChange = vi.fn()
    const { view, clock } = setup({ open: false, onOpenChange })
    request(true, 'trigger-press', new MouseEvent('click', { detail: 0 }))

    expect(onOpenChange).toHaveBeenCalledWith(
      true,
      expect.objectContaining({ reason: 'trigger-press' }),
    )
    expect(store.state.open).toBe(false)
    // What it skips is set all the same, as Base UI's
    expect(store.state.instant).toBe('click')

    view.rerender(
      <OverlayRoot clock={clock} open onOpenChange={onOpenChange}>
        <Read />
      </OverlayRoot>,
    )
    expect(store.state).toMatchObject({
      open: true,
      mounted: true,
      transitionStatus: 'starting',
    })
    act(() => clock.flushFrames())
    expect(store.state.transitionStatus).toBeUndefined()
  })

  it('mounts open on its first render without a starting transition', () => {
    setup({ defaultOpen: true })
    expect(store.state).toMatchObject({
      open: true,
      mounted: true,
      transitionStatus: undefined,
    })
  })

  it('is the root of the popover and anchored kinds, the anchored never modal', () => {
    expect(LAYER_POPOVER.name).toBe('popover')
    expect(LAYER_POPOVER.Root).toBe(OverlayRoot)
    expect(LAYER_ANCHORED).toMatchObject({ name: 'anchored', modal: false })
    // Its root is never modal, whatever it's given
    const Anchored = LAYER_ANCHORED.Root
    const anchored = render(
      <Anchored modal>
        <Read />
      </Anchored>,
    )
    expect(store.state.modal).toBe(false)
    anchored.unmount()

    const Root = LAYER_POPOVER.Root
    const actionsRef = { current: null }
    render(
      <Root open={false} onOpenChange={() => {}} actionsRef={actionsRef} modal>
        <Read />
      </Root>,
    )
    expect(store.state.modal).toBe(true)
    expect(actionsRef.current).toMatchObject({
      close: expect.any(Function),
      unmount: expect.any(Function),
    })
  })

  it('throws for a part outside it', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(() => render(<Read />)).toThrow(/overlay root/)
    error.mockRestore()
  })
})

describe('OverlayRootStore', () => {
  it('re-renders a part only for the field it reads', () => {
    let renders = 0
    function ReadsMethod() {
      const own = useOverlayRoot()
      own.useState('openMethod')
      renders += 1
      return null
    }
    render(
      <OverlayRoot clock={createFakeClock()}>
        <Read />
        <ReadsMethod />
      </OverlayRoot>,
    )
    const before = renders
    // Its instant and reason change, its open method doesn't
    act(() => {
      store.requestOpenChange(false, 'escape-key')
    })
    expect(renders).toBe(before)
    act(() => store.setOpenMethod('touch'))
    expect(renders).toBe(before + 1)
  })

  it('publishes its triggers’ layer parts once, changing only with theirs, and clears them as it unmounts', () => {
    // Modal: its backdrop's parts change as it opens and closes, which its
    // triggers don't use
    const { view } = setup({ modal: true })
    const seen: unknown[] = [store.state.layerParts]
    const own = store
    const stop = own.subscribe(() => {
      if (own.state.layerParts !== seen.at(-1)) {
        seen.push(own.state.layerParts)
      }
    })
    request(true, 'trigger-press')
    request(false, 'outside-press')
    // Never cleared while mounted, and a new value only for new parts
    expect(seen).not.toContain(undefined)
    for (let index = 1; index < seen.length; index++) {
      const [before, after] = [seen[index - 1], seen[index]] as {
        triggerProps: unknown
        outerGuards: unknown
      }[]
      expect(
        before?.triggerProps !== after?.triggerProps ||
          before?.outerGuards !== after?.outerGuards,
      ).toBe(true)
    }
    view.unmount()
    expect(own.state.layerParts).toBeUndefined()
    stop()
  })
})
