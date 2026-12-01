const TABBABLE_SELECTOR = 'a[href], button, input, select, textarea, [tabindex]'
const NOT_TABBABLE =
  '[hidden], [inert], [data-layer-focus-guard], [data-base-ui-focus-guard]'

/**
 * Tabbable elements within (and including) a container, in DOM order, as
 * Base UI's focus manager finds them: an element hidden from assistive
 * tech (`aria-hidden`, the page a modal dialog hides) counts; one `hidden`
 * or `inert`, or inside one, doesn't, nor a focus guard (Base UI's or
 * ours, `aria-hidden` themselves).
 * Pragmatic v1: selector + tabIndex + disabled + hidden/inert ancestry.
 * Not full browser semantics (radio-group roving order, contenteditable,
 * disabled fieldsets are not modeled). jsdom-safe: no offsetParent checks.
 */
export function getTabbables(container: HTMLElement): HTMLElement[] {
  const descendants = Array.from(
    container.querySelectorAll<HTMLElement>(TABBABLE_SELECTOR),
  )
  const candidates = container.matches(TABBABLE_SELECTOR)
    ? [container, ...descendants]
    : descendants
  return candidates.filter(
    (el) =>
      el.tabIndex >= 0 &&
      !el.hasAttribute('disabled') &&
      // By its tag, not `instanceof`: an iframe's input has its window's
      // class
      !(el.tagName === 'INPUT' && (el as HTMLInputElement).type === 'hidden') &&
      el.closest(NOT_TABBABLE) === null,
  )
}
