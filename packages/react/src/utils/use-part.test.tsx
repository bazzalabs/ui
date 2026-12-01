import { mergeProps } from '@base-ui/react/merge-props'
import { fireEvent, render, renderHook, screen } from '@testing-library/react'
import type * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import {
  composeHandlers,
  composePartProps,
  preventedBeforePart,
  thenAlways,
  useComposedHandler,
  usePart,
} from './use-part.js'

type Prevented = React.MouseEvent & {
  preventBaseUIHandler: () => void
  readonly baseUIHandlerPrevented?: boolean
}

/** A button whose click both a consumer and the part handle. */
function Part({
  onClick,
  ours,
}: {
  onClick?: (event: Prevented) => void
  ours: (event: React.MouseEvent) => void
}) {
  return usePart({
    consumer: { onClick, 'data-testid': 'part' },
    props: { onClick: ours },
    defaultTagName: 'button',
  })
}

/** An element an event bubbles to. */
const Box = (props: React.ComponentProps<'div'>) => <div {...props} />

describe('composeHandlers', () => {
  it('runs the consumer’s handler first, then ours, and returns the consumer’s result', () => {
    const calls: string[] = []
    const handler = composeHandlers(
      (_event: { nativeEvent: object }) => {
        calls.push('consumer')
        return 'theirs'
      },
      () => {
        calls.push('ours')
      },
    )
    expect(handler({ nativeEvent: {} })).toBe('theirs')
    expect(calls).toEqual(['consumer', 'ours'])
  })

  it('is ours itself with no consumer handler', () => {
    const ours = () => {}
    expect(composeHandlers(undefined, ours)).toBe(ours)
  })

  it('skips ours when the consumer calls preventBaseUIHandler(), and not for preventDefault()', () => {
    const ours = vi.fn()
    render(
      <Part
        ours={ours}
        onClick={(event) => {
          if (event.shiftKey) event.preventBaseUIHandler()
          else event.preventDefault()
        }}
      />,
    )
    fireEvent.click(screen.getByTestId('part'), { shiftKey: true })
    expect(ours).not.toHaveBeenCalled()
    // What preventDefault() means is ours to decide.
    fireEvent.click(screen.getByTestId('part'))
    expect(ours).toHaveBeenCalledOnce()
    expect(ours.mock.calls[0]?.[0].defaultPrevented).toBe(true)
  })

  it('skips only the handler it composes: a consumer inside another part doesn’t skip the outer one', () => {
    const inner = vi.fn()
    const outer = vi.fn()
    // One event, reaching the inner part's handler and then, as it bubbles,
    // the outer part's, as React dispatches it: `currentTarget` is each one's
    // element in turn.
    const event = {
      nativeEvent: {},
      currentTarget: 'inner',
    } as unknown as Prevented & {
      currentTarget: string
    }
    composeHandlers((e: Prevented) => e.preventBaseUIHandler(), inner)(event)
    event.currentTarget = 'outer'
    composeHandlers(() => {}, outer)(event)
    expect(inner).not.toHaveBeenCalled()
    expect(outer).toHaveBeenCalledOnce()
  })

  it('leaves the flag set for what runs after it, so a part composed over another skips both', () => {
    const inner = vi.fn()
    const outer = vi.fn()
    const after = vi.fn()
    const handler = composeHandlers(
      composeHandlers(
        (event: Prevented) => event.preventBaseUIHandler(),
        inner,
      ),
      outer,
    )
    render(
      <button
        type="button"
        data-testid="part"
        onClick={(event) => {
          handler(event as Prevented)
          after((event as Prevented).baseUIHandlerPrevented)
        }}
      />,
    )
    fireEvent.click(screen.getByTestId('part'))
    expect(inner).not.toHaveBeenCalled()
    expect(outer).not.toHaveBeenCalled()
    expect(after).toHaveBeenCalledWith(true)
  })

  it('skips a Base UI component’s handler on the same element, and not on the elements the event bubbles to', () => {
    // Base UI merges its own handler with what it's given, the composed
    // handler here, and skips its own when the flag is set.
    const sameElement = vi.fn()
    const ancestor = vi.fn()
    const ours = vi.fn()
    const outer = mergeProps<'section'>(
      { onClick: ancestor },
      { onClick: () => {} },
    )
    const inner = mergeProps<'button'>(
      { onClick: sameElement },
      {
        onClick: composeHandlers(
          (event: Prevented) => event.preventBaseUIHandler(),
          ours,
        ),
      },
    )
    render(
      <Box onClick={outer.onClick}>
        <button type="button" data-testid="part" onClick={inner.onClick} />
      </Box>,
    )
    fireEvent.click(screen.getByTestId('part'))
    expect(ours).not.toHaveBeenCalled()
    expect(sameElement).not.toHaveBeenCalled()
    expect(ancestor).toHaveBeenCalledOnce()
  })

  it('keeps a flag Base UI set lower in the tree for the Base UI handlers above, as before, and doesn’t take it as a skip of ours', () => {
    // A Base UI element calls preventBaseUIHandler() itself (as useButton
    // does on Enter); a part with a consumer handler sits between it and a
    // Base UI ancestor. Base UI's flag reaches the ancestor, which skips its
    // own handler, as it did before parts composed handlers.
    const ancestorOwn = vi.fn()
    const ours = vi.fn()
    const outer = mergeProps<'div'>(
      { onClick: ancestorOwn },
      { onClick: () => {} },
    )
    const inner = mergeProps<'button'>(
      { onClick: () => {} },
      { onClick: (event: Prevented) => event.preventBaseUIHandler() },
    )
    render(
      <Box onClick={outer.onClick}>
        <Box onClick={composeHandlers(() => {}, ours)}>
          <button type="button" data-testid="part" onClick={inner.onClick} />
        </Box>
      </Box>,
    )
    fireEvent.click(screen.getByTestId('part'))
    expect(ours).toHaveBeenCalledOnce()
    expect(ancestorOwn).not.toHaveBeenCalled()
  })

  it('runs both for an event that isn’t a React event', () => {
    const calls: string[] = []
    composeHandlers(
      () => calls.push('consumer'),
      () => calls.push('ours'),
    )('value')
    expect(calls).toEqual(['consumer', 'ours'])
  })
})

describe('composePartProps', () => {
  it('keeps the part’s attributes over the consumer’s, as `{ ...rest, ...ours }` did', () => {
    const ours = () => {}
    const theirs = () => {}
    const props = composePartProps(
      { role: 'option', id: 'ours', onClick: ours },
      { role: 'button', title: 'theirs', onPointerUp: theirs },
    )
    expect(props).toEqual({
      role: 'option',
      id: 'ours',
      title: 'theirs',
      onClick: ours,
      onPointerUp: theirs,
    })
  })

  it('keeps the consumer’s handler where ours is undefined, as mergeProps does', () => {
    const theirs = () => {}
    const props = composePartProps({ onClick: undefined }, { onClick: theirs })
    expect(props.onClick).toBe(theirs)
  })

  it('composes a handler both set', () => {
    const calls: string[] = []
    const props = composePartProps(
      { onClick: () => calls.push('ours') },
      { onClick: () => calls.push('consumer') },
    )
    ;(props.onClick as (event: object) => void)({ nativeEvent: {} })
    expect(calls).toEqual(['consumer', 'ours'])
  })
})

describe('useComposedHandler', () => {
  it('keeps the composed handler while both halves stay the same', () => {
    const ours = () => {}
    const theirs = () => {}
    const { result, rerender } = renderHook(
      ({ consumer }) => useComposedHandler(consumer, ours),
      { initialProps: { consumer: theirs as (() => void) | undefined } },
    )
    const first = result.current
    rerender({ consumer: theirs })
    expect(result.current).toBe(first)
    rerender({ consumer: undefined })
    expect(result.current).toBe(ours)
  })
})

describe('preventedBeforePart', () => {
  it('is what the event brought, not what the part’s consumer did', () => {
    const seen: boolean[] = []
    render(
      <Box onClick={(event) => seen.push(preventedBeforePart(event))}>
        <Part
          onClick={(event) => event.preventDefault()}
          ours={(event) => seen.push(preventedBeforePart(event))}
        />
      </Box>,
    )
    fireEvent.click(screen.getByTestId('part'))
    // The part's own consumer prevented it: not before the part, and before
    // the element it bubbles to.
    expect(seen).toEqual([false, true])
  })

  it('is a child’s preventDefault(), with no consumer handler on the part', () => {
    const seen: boolean[] = []
    function Outer({ children }: { children: React.ReactNode }) {
      return usePart({
        props: {
          onClick: (event: React.MouseEvent) =>
            seen.push(preventedBeforePart(event)),
          children,
        },
        defaultTagName: 'div',
      })
    }
    render(
      <Outer>
        <button
          type="button"
          data-testid="child"
          onClick={(event) => event.preventDefault()}
        />
      </Outer>,
    )
    fireEvent.click(screen.getByTestId('child'))
    expect(seen).toEqual([true])
  })

  it('is what reached the outermost handler composed on the element', () => {
    const seen: boolean[] = []
    const inner = composeHandlers(
      (event: React.MouseEvent) => event.preventDefault(),
      (event: React.MouseEvent) => {
        seen.push(preventedBeforePart(event))
      },
    )
    render(<Part onClick={(event) => event.preventDefault()} ours={inner} />)
    fireEvent.click(screen.getByTestId('part'))
    expect(seen).toEqual([false])
  })
})

describe('thenAlways', () => {
  it('runs the consumer’s handler, then the step, and returns the consumer’s result', () => {
    const calls: string[] = []
    const handler = thenAlways(
      (_event: { nativeEvent: object }) => {
        calls.push('consumer')
        return 'theirs'
      },
      () => {
        calls.push('step')
      },
    )
    expect(handler({ nativeEvent: {} })).toBe('theirs')
    expect(calls).toEqual(['consumer', 'step'])
  })

  it('runs the step alone with no consumer handler', () => {
    const step = vi.fn(() => 'step')
    const handler = thenAlways(undefined, step)
    expect(handler({ nativeEvent: {} })).toBe('step')
    expect(step).toHaveBeenCalledOnce()
  })

  it('runs the step when the consumer’s handler throws, and still throws', () => {
    const step = vi.fn()
    const handler = thenAlways(() => {
      throw new Error('consumer')
    }, step)
    expect(() => handler({ nativeEvent: {} })).toThrow('consumer')
    expect(step).toHaveBeenCalledOnce()
  })

  // A part's `thenAlways` the consumer's half of another's around the same
  // step (a member part over an engine part, a `render` element recorded
  // again): the step is the element's once per event
  it('runs a step wrapped twice on one element once for an event, and again for the next', () => {
    const step = vi.fn()
    render(
      <button
        type="button"
        data-testid="twice"
        onClick={thenAlways(thenAlways(undefined, step), step)}
      />,
    )
    fireEvent.click(screen.getByTestId('twice'))
    expect(step).toHaveBeenCalledOnce()
    fireEvent.click(screen.getByTestId('twice'))
    expect(step).toHaveBeenCalledTimes(2)
  })

  // The same step on two elements the event reaches (a popup in a popup)
  // runs on each
  it('runs the same step again on another element the event reaches', () => {
    const step = vi.fn()
    render(
      // biome-ignore lint/a11y/noStaticElementInteractions: an element the click bubbles to, the case
      <div onClick={thenAlways(undefined, step)}>
        <button
          type="button"
          data-testid="inner"
          onClick={thenAlways(undefined, step)}
        />
      </div>,
    )
    fireEvent.click(screen.getByTestId('inner'))
    expect(step).toHaveBeenCalledTimes(2)
  })

  it('runs the step when the consumer skips ours, as `composeHandlers`’ consumer half', () => {
    const calls: string[] = []
    render(
      <Part
        onClick={thenAlways(
          (event: Prevented) => {
            calls.push('consumer')
            event.preventBaseUIHandler()
          },
          () => {
            calls.push('step')
          },
        )}
        ours={() => calls.push('ours')}
      />,
    )
    fireEvent.click(screen.getByTestId('part'))
    expect(calls).toEqual(['consumer', 'step'])
  })

  it('scopes the consumer’s preventBaseUIHandler() to the element, as `composeHandlers` does', () => {
    const below: boolean[] = []
    function Popup({ children }: { children: React.ReactNode }) {
      return (
        <div
          onClickCapture={thenAlways(
            (event: React.MouseEvent) =>
              (event as Prevented).preventBaseUIHandler(),
            () => {},
          )}
        >
          {children}
        </div>
      )
    }
    render(
      <Popup>
        <Box
          data-testid="inside"
          onClickCapture={(event) =>
            below.push((event as Prevented).baseUIHandlerPrevented === true)
          }
        />
      </Popup>,
    )
    fireEvent.click(screen.getByTestId('inside'))
    expect(below).toEqual([false])
  })
})

describe('a kept step, with a `render` element', () => {
  /** A part whose click keeps `step` and has `engine` as its skippable half. */
  function KeptPart({
    render: renderElement,
    step,
    engine,
  }: {
    render: React.ReactElement
    step: () => void
    engine: () => void
  }) {
    return usePart({
      render: renderElement,
      props: {
        'data-testid': 'part',
        onClick: composeHandlers(thenAlways(undefined, step), engine),
      },
      defaultTagName: 'button',
    })
  }

  it.each([
    [
      'skips the part’s handler',
      (event: React.MouseEvent) => (event as Prevented).preventBaseUIHandler(),
      [],
    ],
    ['does nothing', () => {}, ['engine']],
  ] as const)('runs when the element’s handler %s', (_, onClick, rest) => {
    const calls: string[] = []
    render(
      <KeptPart
        render={<button type="button" onClick={onClick} />}
        step={() => calls.push('step')}
        engine={() => calls.push('engine')}
      />,
    )
    fireEvent.click(screen.getByTestId('part'))
    expect(calls).toEqual(['step', ...rest])
  })
})

describe('a kept step that throws', () => {
  it('reports its error on its own when the consumer’s handler threw too, which propagates', () => {
    const reported: unknown[] = []
    vi.stubGlobal('reportError', (error: unknown) => {
      reported.push(error)
    })
    const handler = thenAlways(
      () => {
        throw new Error('consumer')
      },
      () => {
        throw new Error('step')
      },
    )
    try {
      expect(() => handler({ nativeEvent: {} })).toThrow('consumer')
      expect(reported).toEqual([new Error('step')])
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('rethrows its error from a microtask where there’s no reportError', () => {
    const queued: (() => void)[] = []
    vi.stubGlobal('reportError', undefined)
    vi.stubGlobal('queueMicrotask', (task: () => void) => {
      queued.push(task)
    })
    const handler = thenAlways(
      () => {
        throw new Error('consumer')
      },
      () => {
        throw new Error('step')
      },
    )
    try {
      expect(() => handler({ nativeEvent: {} })).toThrow('consumer')
      expect(queued).toHaveLength(1)
      expect(() => queued[0]?.()).toThrow('step')
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('propagates its error when only it throws', () => {
    const consumer = vi.fn()
    const handler = thenAlways(consumer, () => {
      throw new Error('step')
    })
    expect(() => handler({ nativeEvent: {} })).toThrow('step')
    expect(consumer).toHaveBeenCalledOnce()
  })

  it('reports its error on its own after a `render` element’s handler threw', () => {
    const reported: unknown[] = []
    vi.stubGlobal('reportError', (error: unknown) => {
      reported.push(error)
    })
    const caught: unknown[] = []
    const onError = (event: ErrorEvent) => {
      event.preventDefault()
      caught.push(event.error)
    }
    window.addEventListener('error', onError)
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    function KeptPart() {
      return usePart({
        render: (
          <button
            type="button"
            onClick={() => {
              throw new Error('render')
            }}
          />
        ),
        props: {
          'data-testid': 'part',
          onClick: thenAlways(undefined, () => {
            throw new Error('step')
          }),
        },
        defaultTagName: 'button',
      })
    }
    try {
      render(<KeptPart />)
      fireEvent.click(screen.getByTestId('part'))
      // The element's error is the one that reaches React, which reports
      // it; the step's is reported on its own
      expect(caught).toEqual([new Error('render')])
      expect(reported).toEqual([new Error('step')])
    } finally {
      window.removeEventListener('error', onError)
      consoleError.mockRestore()
      vi.unstubAllGlobals()
    }
  })
})
