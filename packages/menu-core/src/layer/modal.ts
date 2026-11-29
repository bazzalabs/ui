import type { LayerOpenType } from './focus.js'

/**
 * How a popup opens over the page, for its modal effects: the overlay kinds
 * (design §6.1), with a popover split by its backdrop's cutout.
 * - `popover`: from a trigger it cuts out of its backdrop, so a press there
 *   reaches it (DropdownMenu, Select, a submenu).
 * - `covering-popover`: one whose backdrop covers the whole page (a
 *   ContextMenu at a point, a Combobox from its input).
 * - `anchored`: at a point the member gives (SuggestionMenu), never modal.
 * - `dialog`: over the page (CommandMenu).
 */
export type LayerKind = 'popover' | 'covering-popover' | 'anchored' | 'dialog'

/** A popup's `modal` setting, as its member takes it. */
export type LayerModal = boolean | 'trap-focus'

/**
 * A popup's modal effects (D1), each separately: what the layer's
 * snapshot says is in effect, and what a kind's `modal` asks for.
 */
export interface LayerModalEffects {
  /** Tab wraps inside the popup, and focus moving out doesn't dismiss it. */
  readonly trapFocus: boolean
  /** The page outside the popup is `aria-hidden`. */
  readonly hideOutside: boolean
  /**
   * The page outside the popup carries Base UI's `data-base-ui-inert`
   * marker, which Base UI's own popups read (UI-769 applies it).
   */
  readonly markOutside: boolean
  /** The page's scroll is locked. */
  readonly lockScroll: boolean
  /** A backdrop over the page takes presses outside the popup. */
  readonly blockOutsidePointer: boolean
  /** The backdrop is cut out around the trigger. */
  readonly cutoutTrigger: boolean
}

/** What a layer's modal effects are set to: its kind, and what it asks for. */
export interface LayerModalSettings extends LayerModalEffects {
  /** Its kind's rules for a hover's and a touch's open. @default 'popover' */
  readonly kind: LayerKind
}

/** No modal effect at all. */
export const NO_MODAL_EFFECTS: LayerModalEffects = {
  trapFocus: false,
  hideOutside: false,
  markOutside: false,
  lockScroll: false,
  blockOutsidePointer: false,
  cutoutTrigger: false,
}

/**
 * The modal effects of a `kind` of popup with its `modal` setting, as
 * today's members have them (D1), for its layer's settings:
 * - a popover (`popover`, `covering-popover`): `modal` locks the page's
 *   scroll and puts a backdrop over it, cut out around the trigger for a
 *   `popover`; it neither traps focus nor hides the page. `'trap-focus'`
 *   and `false` do neither.
 * - `anchored`: never modal, whatever `modal` says.
 * - `dialog`: `modal` traps focus, hides the page and locks its scroll,
 *   under a backdrop over it all; `'trap-focus'` traps focus and hides the
 *   page only; `false` does none of it.
 *
 * Every kind marks the page outside it while it's open.
 */
export function modalSettings(
  kind: LayerKind,
  modal: LayerModal,
): LayerModalSettings {
  const settings = { ...NO_MODAL_EFFECTS, kind, markOutside: true }
  if (kind === 'dialog') {
    const traps = modal !== false
    return {
      ...settings,
      trapFocus: traps,
      hideOutside: traps,
      lockScroll: modal === true,
      blockOutsidePointer: modal === true,
    }
  }
  if (kind === 'anchored' || modal !== true) return settings
  return {
    ...settings,
    lockScroll: true,
    blockOutsidePointer: true,
    cutoutTrigger: kind === 'popover',
  }
}

/**
 * Treat a popup with up to this much horizontal gutter, both sides
 * together, as the page's width, as Base UI does: too little room outside
 * it for a reliable swipe.
 */
const VIEWPORT_WIDTH_TOLERANCE = 20

/** What the layer knows of how its popup opened. */
export interface LayerModalOpen {
  readonly openType: LayerOpenType
  /**
   * The popup's width and the page's, measured as it opened by touch;
   * `null` when they couldn't be.
   */
  readonly widths?: { readonly popup: number; readonly page: number } | null
}

/**
 * The modal effects in force once a popup with `settings` opened as `open`
 * says, by its kind's rules (Base UI's):
 * - a popover opened by a hover has none;
 * - a popover opened by touch locks the page's scroll only when it's about
 *   as wide as the page (within 20px), so a swipe outside it can dismiss
 *   it; its backdrop stays.
 *
 * A dialog has neither rule.
 */
export function activeModalEffects(
  settings: LayerModalSettings,
  open: LayerModalOpen,
): LayerModalEffects {
  const effects: LayerModalEffects = {
    trapFocus: settings.trapFocus,
    hideOutside: settings.hideOutside,
    markOutside: settings.markOutside,
    lockScroll: settings.lockScroll,
    blockOutsidePointer: settings.blockOutsidePointer,
    cutoutTrigger: settings.cutoutTrigger,
  }
  if (settings.kind === 'dialog') return effects
  if (open.openType === 'hover') return NO_MODAL_EFFECTS
  if (open.openType !== 'touch' || !effects.lockScroll) return effects
  const widths = open.widths
  const fillsPage =
    !!widths &&
    widths.page > 0 &&
    widths.popup > 0 &&
    widths.popup >= widths.page - VIEWPORT_WIDTH_TOLERANCE
  return fillsPage ? effects : { ...effects, lockScroll: false }
}

/** Whether two sets of effects are the same. */
export function sameModalEffects(
  a: LayerModalEffects,
  b: LayerModalEffects,
): boolean {
  return (
    a.trapFocus === b.trapFocus &&
    a.hideOutside === b.hideOutside &&
    a.markOutside === b.markOutside &&
    a.lockScroll === b.lockScroll &&
    a.blockOutsidePointer === b.blockOutsidePointer &&
    a.cutoutTrigger === b.cutoutTrigger
  )
}
