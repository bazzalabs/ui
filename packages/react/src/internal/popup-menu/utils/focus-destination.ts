/**
 * Where a focus-out's focus goes: the element a `focus` or `focusin` event
 * focuses (the first of its composed path, through shadow roots, else its
 * `target`), or the one a `blur` or `focusout` moves it to (its
 * `relatedTarget`). A focus guard's dismissal asks with its own focus
 * event, whose `relatedTarget` is the element focus left.
 */
export function focusDestination(
  event: Event | null | undefined,
): EventTarget | null {
  if (!event) return null
  if (event.type === 'focus' || event.type === 'focusin') {
    return event.composedPath?.()[0] ?? event.target
  }
  return (event as FocusEvent).relatedTarget ?? null
}
