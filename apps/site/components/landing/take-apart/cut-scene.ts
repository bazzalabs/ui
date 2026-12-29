/* Takes a picture that's on the page and cuts it into plates: the very menu, row or button that was
   just used, not a drawing of it. */
import type { Box, Boxes, Cut, Figure, Plan, Plate } from './types'

/** Everything no other cut has taken. */
export const REST = ':scope > *'

/** What a copy would inherit from where it was. */
const inherited = [
  'font-family',
  'font-size',
  'font-weight',
  'line-height',
  'letter-spacing',
  'color',
  'white-space',
  'text-align',
  '--ship-chip',
]

const isVisible = (el: HTMLElement, above: number) =>
  Number(getComputedStyle(el).opacity) > above

/** Whether an element's height shows. Some parents flatten what's in them, so take the height away for a moment and see if it moves. */
function isLifted(el: HTMLElement) {
  const own = el.style.transform
  const before = el.getBoundingClientRect()
  el.style.transform = 'none'
  const after = el.getBoundingClientRect()
  el.style.transform = own
  const moved =
    Math.abs(before.left - after.left) +
    Math.abs(before.top - after.top) +
    Math.abs(before.width - after.width)
  return moved > 0.2
}

const toPx = (value = '0', whole = 0) =>
  Number.parseFloat(value) * (value.endsWith('%') ? whole / 100 : 1)

/** Where something sits in the picture, before the camera. `getBoundingClientRect` would answer for the screen. */
function locate(el: HTMLElement, root: HTMLElement) {
  let x = 0
  let y = 0
  let z = 0
  for (let e: HTMLElement | null = el; e && e !== root; ) {
    const css = getComputedStyle(e)
    const parent = e.offsetParent as HTMLElement | null
    x += e.offsetLeft
    y += e.offsetTop
    if (css.transform !== 'none') {
      const matrix = new DOMMatrix(css.transform)
      x += matrix.m41
      y += matrix.m42
      if (matrix.m43 && isLifted(e)) z += matrix.m43
    }
    if (css.translate !== 'none') {
      const [tx, ty, tz] = css.translate.split(' ')
      x += toPx(tx, e.offsetWidth)
      y += toPx(ty, e.offsetHeight)
      z += toPx(tz)
    }
    for (
      let s = e.parentElement;
      s && s !== root.parentElement;
      s = s === parent ? null : s.parentElement
    ) {
      x -= s.scrollLeft
      y -= s.scrollTop
    }
    if (parent && parent !== root) {
      x += parent.clientLeft
      y += parent.clientTop
    }
    e = parent
  }
  return { x, y, z, width: el.offsetWidth, height: el.offsetHeight }
}

/** Whether everything the plan looks for is on the page, has faded in, and hasn't moved since the last time this was asked. `last` remembers. */
export function isSettled(
  root: HTMLElement,
  plan: Plan,
  last: Map<string, string>,
) {
  const camera = [root, root.parentElement!, root.parentElement!.parentElement!]
    .map((el) => getComputedStyle(el).transform)
    .join()
  let settled = last.get('camera') === camera
  last.set('camera', camera)
  for (const cut of plan.cuts) {
    if (!('find' in cut)) continue
    const el = [...root.querySelectorAll<HTMLElement>(cut.find)].find((e) =>
      isVisible(e, 0.98),
    )
    const now = el
      ? Object.values(locate(el, root))
          .map((value) => value.toFixed(1))
          .join() + getComputedStyle(el).scale
      : ''
    if (!now || last.get(cut.id) !== now) settled = false
    last.set(cut.id, now)
  }
  return settled
}

/** Finds each cut's elements, and marks them so a plate can leave out what another one took. */
function findElements(root: HTMLElement, cuts: Cut[]) {
  const found = new Map<string, HTMLElement[]>()
  const takesRest = (cut: Cut) => 'find' in cut && cut.find === REST
  // What's left over goes last, once everything else has been spoken for.
  const order = [...cuts].sort((a, b) => +takesRest(a) - +takesRest(b))
  for (const cut of order) {
    if (!('find' in cut)) continue
    let elements = [...root.querySelectorAll<HTMLElement>(cut.find)].filter(
      (el) => isVisible(el, 0.05),
    )
    if (cut.nth !== undefined) {
      elements = elements.slice(cut.nth, cut.nth + 1)
    }
    if (takesRest(cut)) {
      elements = elements.filter(
        (el) =>
          !el.dataset.cut && !el.classList.contains('pointer-events-none'),
      )
    }
    for (const el of elements) el.dataset.cut = cut.id
    found.set(cut.id, elements)
  }
  return found
}

/** A copy that sits at `x`, `y` in its plate, without what other plates took. */
function copyOf(el: HTMLElement, x: number, y: number) {
  const copy = el.cloneNode(true) as HTMLElement
  const taken = copy.querySelectorAll<HTMLElement>('[data-cut]')
  for (const child of taken) child.style.visibility = 'hidden'
  for (const child of [copy, ...taken]) child.removeAttribute('data-cut')
  // A menu that's already open doesn't open again.
  for (const child of [copy, ...copy.querySelectorAll<HTMLElement>('.pop')]) {
    child.style.animation = 'none'
  }
  Object.assign(copy.style, {
    position: 'absolute',
    left: `${x}px`,
    top: `${y}px`,
    right: 'auto',
    bottom: 'auto',
    width: `${el.offsetWidth}px`,
    height: `${el.offsetHeight}px`,
    margin: '0',
    maxWidth: 'none',
    maxHeight: 'none',
    transform: 'none',
    translate: 'none',
    scale: 'none',
    transition: 'none',
  })
  return copy
}

export function cutScene(
  root: HTMLElement,
  { cuts, threads, ...plan }: Plan,
  label: string,
): Figure {
  // On a busy machine something may still be on its way in.
  for (const animation of root.getAnimations({ subtree: true })) {
    const end = animation.effect?.getComputedTiming().endTime
    if (Number.isFinite(end as number)) animation.finish()
  }

  const found = findElements(root, cuts)
  const boxes: Boxes = {}
  for (const cut of cuts) {
    const elements = found.get(cut.id)
    if (!('find' in cut) || !elements?.length) continue
    const grow = cut.grow ?? 0
    const spots = elements.map((el) => locate(el, root))
    const left = Math.min(...spots.map((s) => s.x)) - grow
    const top = Math.min(...spots.map((s) => s.y)) - grow
    const right = Math.max(...spots.map((s) => s.x + s.width)) + grow
    const bottom = Math.max(...spots.map((s) => s.y + s.height)) + grow
    boxes[cut.id] = [left, top, right - left, bottom - top]
  }

  type Unplaced = Omit<Plate, 'closedHeight'> & { closedHeight?: number }
  const plates: Unplaced[] = []
  for (const [i, cut] of cuts.entries()) {
    if (!('find' in cut)) {
      const { place, ...plate } = cut
      const box: Box = place(boxes)
      boxes[cut.id] = box
      plates.push({ ...plate, box })
      continue
    }
    const { find, nth, grow, ...plate } = cut
    const elements = found.get(cut.id)!
    if (!elements.length) continue
    const box = boxes[cut.id]!
    const spots = elements.map((el) => locate(el, root))

    const node = document.createElement('div')
    node.style.cssText = 'position:absolute;inset:0'
    const css = getComputedStyle(elements[0]!.parentElement!)
    for (const property of inherited) {
      node.style.setProperty(property, css.getPropertyValue(property))
    }
    for (const [k, el] of elements.entries()) {
      node.append(copyOf(el, spots[k]!.x - box[0], spots[k]!.y - box[1]))
    }
    plates.push({ ...plate, box, node, closedHeight: spots[0]!.z + i * 0.3 })
  }
  for (const el of root.querySelectorAll('[data-cut]')) {
    el.removeAttribute('data-cut')
  }

  // What wasn't there yet waits just under whatever it will hold up.
  const lowest = Math.min(
    ...plates.flatMap(({ closedHeight }) => closedHeight ?? []),
  )
  const ids = new Set(plates.map((plate) => plate.id))
  return {
    ...plan,
    label,
    plates: plates.map((plate) => ({
      ...plate,
      closedHeight: plate.closedHeight ?? lowest - 1,
    })),
    callouts: plan.callouts.filter((callout) => ids.has(callout.on)),
    threads: threads?.(boxes) ?? [],
  }
}
