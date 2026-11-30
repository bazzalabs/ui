import { afterEach, describe, expect, it } from 'vitest'
import { isNode } from '../layer/dom-environment.js'
import { focusDestination } from './focus-destination.js'

describe('focusDestination', () => {
  afterEach(() => {
    document.body.replaceChildren()
  })

  it('is a focus’s own target (focus, focusin), a blur’s relatedTarget (blur, focusout)', () => {
    const from = document.body.appendChild(document.createElement('button'))
    const to = document.body.appendChild(document.createElement('button'))
    const seen: Record<string, EventTarget | null> = {}
    for (const type of ['focus', 'focusin', 'blur', 'focusout']) {
      const element = type === 'focus' || type === 'focusin' ? to : from
      element.addEventListener(type, (event) => {
        seen[type] = focusDestination(event)
      })
    }
    from.focus()
    to.focus()
    expect(seen).toEqual({ blur: to, focusout: to, focus: to, focusin: to })
    expect(focusDestination(undefined)).toBe(null)
  })

  it('reads through a shadow root: the element focused, not its host', () => {
    const host = document.body.appendChild(document.createElement('div'))
    const inner = host
      .attachShadow({ mode: 'open' })
      .appendChild(document.createElement('button'))
    let destination: EventTarget | null = null
    document.addEventListener(
      'focusin',
      (event) => {
        destination = focusDestination(event)
      },
      { once: true },
    )
    inner.focus()
    expect(destination).toBe(inner)
  })

  it('is a node of another window, which `isNode` takes (`instanceof Node` doesn’t)', () => {
    const frame = document.body.appendChild(document.createElement('iframe'))
    const frameDocument = frame.contentDocument as Document
    const button = frameDocument.body.appendChild(
      frameDocument.createElement('button'),
    )
    let destination: EventTarget | null = null
    button.addEventListener('focusin', (event) => {
      destination = focusDestination(event)
    })
    button.focus()
    expect(destination).toBe(button)
    expect(destination instanceof Node).toBe(false)
    expect(isNode(destination)).toBe(true)
  })
})
