import { afterEach, expect, it } from 'vitest'
import { baseUIPopupOpenInside, LAYER_PORTAL } from './dom-environment.js'

// The one check of decision 3, on the DOM Base UI renders: which consumer
// popups inside ours take an Escape (an open popover's alone)

afterEach(() => {
  document.body.innerHTML = ''
})

/** Our portal, our popup in it, and `inside` (HTML) in the popup. */
function ours(inside: string): Element {
  document.body.innerHTML = `<div ${LAYER_PORTAL}=""><div role="dialog" data-open="" data-testid="ours">${inside}</div></div>`
  return document.querySelector('[data-testid="ours"]') as Element
}

/** A Base UI portal and positioner around `popup`. */
const portal = (popup: string, positioner = '') =>
  `<div data-base-ui-portal=""><div role="presentation" data-side="bottom" ${positioner}>${popup}</div></div>`

/** A popover's popup, as Base UI renders it: `data-side` on it too. */
const popoverPopup = (state: 'open' | 'closed', inside = '') =>
  `<div role="dialog" data-${state}="" data-side="bottom">${inside}</div>`

it('counts an open popover’s popup in a Base UI portal inside ours, wrapped by its `render` or not', () => {
  const cases = {
    'in its positioner': portal(popoverPopup('open')),
    'wrapped by its render prop': portal(
      `<div class="wrap">${popoverPopup('open')}</div>`,
    ),
  }
  for (const [name, inside] of Object.entries(cases)) {
    expect([name, baseUIPopupOpenInside(ours(inside))]).toEqual([name, true])
  }
})

it('leaves out a closed one, one under a closed or hidden element, and one that isn’t a popover’s', () => {
  const cases = {
    closed: portal(popoverPopup('closed')),
    'in a hidden positioner': portal(popoverPopup('open'), 'hidden'),
    'in a closed popup': portal(
      popoverPopup('closed', portal(popoverPopup('open'))),
    ),
    'an open collapsible in a closed popup': portal(
      popoverPopup('closed', '<div data-open="">panel</div>'),
    ),
    'a dialog’s (no data-side)':
      '<div data-base-ui-portal=""><div role="dialog" data-open=""></div></div>',
    'a menu’s': portal(
      '<div role="menu" data-open="" data-side="bottom"></div>',
    ),
    'a tooltip’s': portal('<div data-open="" data-side="bottom">tip</div>'),
    'not in a Base UI portal': popoverPopup('open'),
  }
  for (const [name, inside] of Object.entries(cases)) {
    expect([name, baseUIPopupOpenInside(ours(inside))]).toEqual([name, false])
  }
  expect(baseUIPopupOpenInside(null)).toBe(false)
})

it('doesn’t count our own popup when our portal is inside a Base UI popup’s portal', () => {
  // A menu given a `container` in the Base UI dialog or popover it's in:
  // our popup has a popover's attributes and a Base UI portal above it
  const cases = {
    dialog: (menu: string) =>
      `<div data-base-ui-portal=""><div role="dialog" data-open="">${menu}</div></div>`,
    popover: (menu: string) => portal(popoverPopup('open', menu)),
  }
  for (const [name, around] of Object.entries(cases)) {
    document.body.innerHTML = around(
      `<div ${LAYER_PORTAL}=""><div role="dialog" data-open="" data-side="bottom" data-testid="ours"></div></div>`,
    )
    const popup = document.querySelector('[data-testid="ours"]')
    expect([name, baseUIPopupOpenInside(popup)]).toEqual([name, false])
    // A consumer's open popover inside ours still counts there
    document.body.innerHTML = around(
      `<div ${LAYER_PORTAL}=""><div role="dialog" data-open="" data-side="bottom" data-testid="ours">${portal(popoverPopup('open'))}</div></div>`,
    )
    const holding = document.querySelector('[data-testid="ours"]')
    expect([name, baseUIPopupOpenInside(holding)]).toEqual([name, true])
  }
})
