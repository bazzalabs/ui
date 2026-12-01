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

// Base UI's focus manager's rule (UI-700): content hidden from assistive
// tech (`aria-hidden`, the page a modal dialog hides) still takes focus;
// `hidden` and `inert` content and focus guards (Base UI's and ours) don't
it('counts `aria-hidden` content; leaves out `hidden`, `inert` and focus guards', () => {
  const container = document.body.appendChild(document.createElement('div'))
  container.innerHTML = [
    '<div aria-hidden="true"><button type="button">hidden from assistive tech</button></div>',
    '<div hidden><button type="button">hidden</button></div>',
    '<div inert><button type="button">inert</button></div>',
    '<span tabindex="0" aria-hidden="true" data-layer-focus-guard></span>',
    '<span tabindex="0" aria-hidden="true" data-base-ui-focus-guard></span>',
    '<button type="button">shown</button>',
  ].join('')

  expect(getTabbables(container).map((element) => element.textContent)).toEqual(
    ['hidden from assistive tech', 'shown'],
  )
  container.remove()
})
