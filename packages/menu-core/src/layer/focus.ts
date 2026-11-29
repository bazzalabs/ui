/**
 * How a popup opened: by a pointer of that type, the keyboard, a hover
 * (which moves no focus), or a script (`null`). Empty when unknown.
 */
export type LayerOpenType =
  | 'mouse'
  | 'touch'
  | 'pen'
  | 'keyboard'
  | 'hover'
  | ''
  | null

/** What closed a popup, as Base UI tells them apart. Empty when unknown. */
export type LayerCloseType = 'mouse' | 'touch' | 'pen' | 'keyboard' | ''

/**
 * Where focus goes: `true` (or `null`) where it would by default, `false`
 * (or `undefined`) nowhere, or an element.
 */
export type LayerFocusTarget<N> = N | boolean | null | undefined

/** Where focus goes as the popup opens, or a function of how it opened. */
export type LayerInitialFocus<N> =
  | LayerFocusTarget<N>
  | ((openType: LayerOpenType) => LayerFocusTarget<N>)

/** Where focus goes back once the popup closes, or a function of how. */
export type LayerFinalFocus<N> =
  | LayerFocusTarget<N>
  | ((closeType: LayerCloseType) => LayerFocusTarget<N>)

/**
 * Base UI's popups' initial focus: the popup itself on a touch's open (no
 * keyboard pops up), else where it would go by default.
 */
export function defaultInitialFocus<N>(popup: N | null): LayerInitialFocus<N> {
  return (openType) => (openType === 'touch' ? popup : true)
}

interface InitialFocusFacts<N> {
  readonly openType: LayerOpenType
  readonly popup: N | null
  /** Where focus was as the popup opened. */
  readonly focusedBefore: N | null
  readonly contains: (container: N, node: N | null) => boolean
  /** The first tabbable element inside `container`. */
  readonly firstTabbable: (container: N) => N | null
}

/**
 * The element focus moves to as the popup opens, or `null` when it stays
 * where it is: on a hover's open, with `false`, or when it's inside the
 * popup already. By default, the popup's first tabbable element, else the
 * popup itself.
 */
export function initialFocusTarget<N>(
  focus: LayerInitialFocus<N>,
  facts: InitialFocusFacts<N>,
): N | null {
  const { openType, popup } = facts
  if (openType === 'hover' || popup === null) return null
  const value =
    typeof focus === 'function'
      ? (focus as (openType: LayerOpenType) => LayerFocusTarget<N>)(openType)
      : focus
  if (value === undefined || value === false) return null
  if (facts.contains(popup, facts.focusedBefore)) return null
  if (value !== true && value !== null) return value
  return facts.firstTabbable(popup) ?? popup
}

interface ReturnFocusFacts<N> {
  readonly closeType: LayerCloseType
  readonly openType: LayerOpenType
  readonly trigger: N | null
  readonly focusedBefore: N | null
  /**
   * The last element still on the page of those focused as a popup opened
   * (Base UI's last resort, when both of the others are gone).
   */
  readonly remembered: N | null
  /** Whether `node` is still on the page, and not the page itself. */
  readonly isOnPage: (node: N | null) => boolean
}

/**
 * The element focus returns to once the popup closes, or `null`, and
 * whether `finalFocus` named it (explicit: it takes focus wherever focus
 * went meanwhile). By default, the trigger; after a script's open, the
 * element focused before it opened.
 */
export function returnFocusTarget<N>(
  focus: LayerFinalFocus<N>,
  facts: ReturnFocusFacts<N>,
): { readonly target: N | null; readonly explicit: boolean } {
  const explicit = typeof focus !== 'boolean'
  const value =
    typeof focus === 'function'
      ? (focus as (closeType: LayerCloseType) => LayerFocusTarget<N>)(
          facts.closeType,
        )
      : focus
  if (value === undefined || value === false) return { target: null, explicit }
  const trigger = facts.isOnPage(facts.trigger) ? facts.trigger : null
  const before = facts.isOnPage(facts.focusedBefore)
    ? facts.focusedBefore
    : null
  const fallback =
    (facts.openType === null ? (before ?? trigger) : (trigger ?? before)) ??
    facts.remembered
  if (value === true || value === null) return { target: fallback, explicit }
  return { target: value, explicit }
}
