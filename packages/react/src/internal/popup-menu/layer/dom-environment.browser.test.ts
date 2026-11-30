import { expect, it } from 'vitest'
import { focusInside } from './dom-environment.js'

// An iframe's elements are that window's: a hidden input there is no
// `HTMLInputElement` of this one, and still isn't one of the popup's
// tabbable elements, so taking them out of Tab's order leaves it alone
it('leaves a hidden input inside an iframe alone as it takes the content out of Tab’s order', () => {
  const frame = document.body.appendChild(document.createElement('iframe'))
  const frameDocument = frame.contentDocument as Document
  frameDocument.body.innerHTML =
    '<div><input type="hidden" name="token"><button type="button">button</button></div>'
  const container = frameDocument.body.firstElementChild as HTMLElement
  const hidden = container.querySelector('input') as HTMLInputElement
  const button = container.querySelector('button') as HTMLButtonElement

  const content = focusInside(container)
  content.disable()
  expect(hidden.hasAttribute('tabindex')).toBe(false)
  expect(button.getAttribute('tabindex')).toBe('-1')

  content.enable()
  expect(button.hasAttribute('tabindex')).toBe(false)
  frame.remove()
})
