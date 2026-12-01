/**
 * Follows the press going on now in `win`, which closed a popup as it went
 * down (on its cover, when it has one), and calls `end` once, when it's
 * over: after the task of its release (whose click, dispatched in it,
 * lands first) or of its click, at once as it's cancelled, another press
 * goes down, the window loses focus or the page is hidden. No timeout: a
 * press that went down on the page gets its release wherever it ends, out
 * of the window too (the pointer's implicit capture), and one held long,
 * with an exit animation keeping the cover, still has its click to land.
 * Returns a function that stops following it, `end` uncalled.
 *
 * Meanwhile the popup's layer keeps its cover taking the press
 * (`holdsPress`), rather than going inert as the popup closes: a click
 * goes to the nearest element its press's `pointerdown` and `pointerup`
 * both lie in, so a press going down on the cover and coming up on what's
 * under it would click `<body>`, which a modal Base UI Dialog the menu is
 * in takes as a press outside it, and closes (UI-803). A cover that leaves
 * the page during the press (its popup unmounted) gets no click at all.
 */
export function followPress(win: Window, end: () => void): () => void {
  let soon: number | undefined
  const doc = win.document
  const stop = () => {
    win.clearTimeout(soon)
    for (const [type, listener] of listeners) {
      win.removeEventListener(type, listener, true)
    }
    win.removeEventListener('blur', onBlur)
    doc.removeEventListener('visibilitychange', onVisibility)
  }
  const over = () => {
    stop()
    end()
  }
  const overSoon = () => {
    win.clearTimeout(soon)
    soon = win.setTimeout(over)
  }
  // The window's own, not an element's (the press's focus move)
  const onBlur = (event: Event) => {
    if (event.target === win) over()
  }
  const onVisibility = () => {
    if (doc.visibilityState === 'hidden') over()
  }
  const listeners: Array<[string, () => void]> = [
    ['pointerup', overSoon],
    ['mouseup', overSoon],
    ['click', overSoon],
    ['pointercancel', over],
    ['pointerdown', over],
  ]
  for (const [type, listener] of listeners) {
    win.addEventListener(type, listener, true)
  }
  win.addEventListener('blur', onBlur)
  doc.addEventListener('visibilitychange', onVisibility)
  return stop
}
