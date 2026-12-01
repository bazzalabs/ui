import { expect, it } from 'vitest'
import { getTabbables } from './tabbables.js'

// The helper the Surface's Tab handling and the layer share: a hidden input
// is never tabbable, an iframe's too (it's no `HTMLInputElement` of this
// window)
it('leaves out a hidden input, in an iframe too', () => {
  const frame = document.body.appendChild(document.createElement('iframe'))
  const frameDocument = frame.contentDocument as Document
  frameDocument.body.innerHTML =
    '<div><input type="hidden" name="token"><input aria-label="text"><button type="button">button</button></div>'
  const container = frameDocument.body.firstElementChild as HTMLElement

  expect(getTabbables(container).map((element) => element.tagName)).toEqual([
    'INPUT',
    'BUTTON',
  ])
  expect(
    getTabbables(container).some(
      (element) => (element as HTMLInputElement).type === 'hidden',
    ),
  ).toBe(false)
  frame.remove()
})
