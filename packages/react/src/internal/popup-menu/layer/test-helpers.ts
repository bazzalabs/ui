// Reads the modal effects a popup has on the page, the same way for Base
// UI's popups, today's members and the layer's harness (UI-766)

/** Whether the page's scroll is locked (`useScrollLock`'s styles). */
export function scrollLocked(): boolean {
  const { documentElement: html, body } = document
  return [html, body].some((element) =>
    /hidden|clip/.test(element.style.overflowY),
  )
}

/**
 * The backdrop on the page: a fixed `presentation` element, covering it
 * all (`full`) or cut out around `cutout` (`cutout`), else `none`; two or
 * one cut out elsewhere read as `other`.
 */
export function backdrop(
  cutout: Element | null,
): 'none' | 'full' | 'cutout' | 'other' {
  const backdrops = [
    ...document.querySelectorAll<HTMLElement>('[role="presentation"]'),
  ].filter((element) => getComputedStyle(element).position === 'fixed')
  if (backdrops.length === 0) return 'none'
  if (backdrops.length > 1) return 'other'
  const clipPath = backdrops[0]?.style.clipPath ?? ''
  if (!clipPath) return 'full'
  if (!cutout) return 'other'
  const rect = cutout.getBoundingClientRect()
  const points = [...clipPath.matchAll(/(-?[\d.]+)px/g)].map((match) =>
    Number(match[1]),
  )
  const expected = [
    rect.left,
    rect.top,
    rect.left,
    rect.bottom,
    rect.right,
    rect.bottom,
    rect.right,
    rect.top,
    rect.left,
    rect.top,
  ]
  const around =
    points.length === expected.length &&
    points.every(
      (point, index) => Math.abs(point - (expected[index] ?? 0)) < 0.5,
    )
  return around ? 'cutout' : 'other'
}

/** A tap on `element`: a touch's pointer events, then its click. */
export function tap(element: Element): void {
  const touch = { pointerType: 'touch', bubbles: true, isPrimary: true }
  element.dispatchEvent(new PointerEvent('pointerdown', touch))
  element.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
  element.dispatchEvent(new PointerEvent('pointerup', touch))
  element.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }))
  element.dispatchEvent(
    new PointerEvent('click', { ...touch, cancelable: true, detail: 1 }),
  )
}

/**
 * The elements carrying Base UI's `data-base-ui-inert` marker, named for
 * what they are: `page` (the one holding the test's `app`), `backdrop`,
 * `guard` (a focus guard, Base UI's or the layer's), else their
 * `data-testid`, sorted (Base UI's portals and the harness's sit apart).
 */
export function markedElements(root: ParentNode = document): string[] {
  return [...root.querySelectorAll('[data-base-ui-inert]')]
    .map((element) => {
      if (element.querySelector('[data-testid="app"]')) return 'page'
      if (
        element.getAttribute('role') === 'presentation' &&
        element.ownerDocument.defaultView?.getComputedStyle(element)
          .position === 'fixed'
      ) {
        return 'backdrop'
      }
      if (
        element.hasAttribute('data-base-ui-focus-guard') ||
        element.hasAttribute('data-layer-focus-guard')
      ) {
        return 'guard'
      }
      return (
        element.getAttribute('data-testid') ?? element.tagName.toLowerCase()
      )
    })
    .sort()
}
