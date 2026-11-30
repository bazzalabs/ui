import type { OpenRequestResult } from '../controllers/open-change.js'
import type { ContainingNode } from '../elements/element-registry.js'
import type { LayerEnvironment } from './environment.js'

/** One of the focus guards around the popup: just before it, or just after. */
export type LayerFocusGuard = 'start' | 'end'

/**
 * A focus guard outside the popup, as Base UI renders them for a popup
 * that doesn't trap focus: just before and just after its trigger, and
 * just before and just after where its portal is rendered.
 */
export type LayerOuterGuard =
  | 'before-trigger'
  | 'after-trigger'
  | 'before-portal'
  | 'after-portal'

/** The layer's guards outside its popup, those on the page. */
export type LayerOuterGuardElements<N> = {
  readonly [Guard in LayerOuterGuard]?: N | null
}

/**
 * The guards outside the popup that focus is still the popup's on, as
 * Base UI's focus manager relates them: all but the one before the
 * trigger (focus moving there leaves it).
 */
const RELATED_GUARDS = [
  'after-trigger',
  'before-portal',
  'after-portal',
] as const

/** What the focus order needs of its layer. */
export interface FocusOrderHost<N extends ContainingNode<N>, E> {
  /** The page it opened on, kept once it closes: `null` until it opens. */
  environment(): LayerEnvironment<N, E> | null
  isOpen(): boolean
  trapFocus(): boolean
  /** Whether focus leaving dismisses it (`focusOut`). */
  focusOut(): boolean
  popup(): N | null
  trigger(): N | null
  /** Inside the layer, or a layer nested in it. */
  contains(target: N | null): boolean
  /** Inside its own elements (its popup, its trigger, its own guards). */
  containsOwn(target: N | null): boolean
  /** Its own focus guards, beside its popup. */
  insideElements(): readonly (N | null)[]
  outerGuards(): LayerOuterGuardElements<N>
  /** Puts the popup's content back in Tab's order, before focus enters it. */
  enableFocusInside(): void
  /**
   * Asks for a `focus-out` dismissal: from the trigger's focus guard that
   * took focus (`guard`), as Base UI's trigger guards tell it, or none.
   */
  dismiss(event: E, guard?: N): OpenRequestResult
  /** The focus order of the layer it's nested in, while it's open. */
  parent(): FocusOrder<N, E> | null
  /** A guard moved focus as the popup exits: that wins over its return. */
  movedFocus(): void
}

/**
 * A layer's focus order, as Base UI's focus guards give it: where Tab and
 * Shift+Tab go as focus reaches one of the guards around the popup, or one
 * outside it, and Tab from the trigger into it. The guards act while the
 * popup is on the page, open or exiting, as Base UI's: closed, a dismissal
 * they ask for changes nothing of where focus goes, and the focus they move
 * wins over the layer's focus return.
 */
export class FocusOrder<N extends ContainingNode<N>, E> {
  readonly #host: FocusOrderHost<N, E>

  constructor(host: FocusOrderHost<N, E>) {
    this.#host = host
  }

  /** Inside the layer, or a layer nested in it. */
  contains(target: N | null): boolean {
    return this.#host.contains(target)
  }

  /**
   * Whether `target` is one of the guards outside the popup that focus is
   * still the popup's on (a move there isn't a focus-out), as Base UI's.
   */
  isRelatedGuard(target: N | null): boolean {
    if (target === null) return false
    const guards = this.#host.outerGuards()
    return RELATED_GUARDS.some((guard) => guards[guard] === target)
  }

  /**
   * Tab reached one of the focus guards around the popup (`start`, just
   * before it; `end`, just after it), from `from` (the element focus left).
   * Leaving the popup (or a layer nested in it), focus goes, from `start`,
   * back to the trigger; from `end`, past the popup (`leaveAtEnd`). With
   * `trapFocus`, the guards wrap instead. Reached from outside the popup,
   * focus passes it by.
   */
  focusGuard(guard: LayerFocusGuard, event: E, from: N | null): void {
    const host = this.#host
    const environment = host.environment()
    if (!environment) return
    const popup = host.popup()
    if (host.trapFocus()) {
      const tabbables = popup ? environment.tabbables(popup) : []
      this.#focus(
        environment,
        guard === 'start' ? tabbables.at(-1) : tabbables[0],
      )
      return
    }
    // From inside the popup, or a layer nested in it (not its trigger, an
    // anchor or a guard of its own)
    const leaving =
      from !== null &&
      host.contains(from) &&
      (!host.containsOwn(from) || !!popup?.contains(from))
    if (!leaving) {
      // Passing by, from before the popup or after it: on, past it, or to
      // the page itself when nothing's there
      const past = popup
        ? environment.tabbableAround(popup, guard === 'start' ? 1 : -1, (n) =>
            this.#passedOver(n),
          )
        : null
      if (past) this.#focus(environment, past)
      else environment.blur()
      return
    }
    if (guard === 'start') {
      // As Base UI's start guard: an explicit focus return still follows
      this.#focus(environment, host.trigger(), false)
      return
    }
    // Base UI's end guard hands focus on to the guard after the trigger,
    // which closes the popup telling itself
    this.leaveAtEnd(event, host.outerGuards()['after-trigger'] ?? undefined)
  }

  /** Whether it keeps Tab inside its popup. */
  trapsFocus(): boolean {
    return this.#host.trapFocus()
  }

  /**
   * Tab past a nested popup's end that leaves this one's content, while it
   * traps focus: round to its first tabbable element (or the popup), as
   * its end guard takes it, with no dismissal.
   */
  wrapToStart(): void {
    const host = this.#host
    const environment = host.environment()
    const popup = host.popup()
    if (!environment || !popup) return
    this.#focus(environment, environment.tabbables(popup)[0] ?? popup)
  }

  /**
   * Focus reached one of its guards outside the popup (`node`), from
   * `from`, as Base UI's trigger and portal guards take it:
   * - `before-trigger` (Tab onto it from the page before, or Shift+Tab off
   *   the trigger): it asks to be dismissed (`focus-out`), and focus goes
   *   back to the tabbable element before it;
   * - `after-trigger` and `before-portal`: from the page, into the popup's
   *   first tabbable element; from inside the popup, on past it
   *   (`after-trigger`, as Tab leaves it at its end) or back before the
   *   trigger (`before-portal`);
   * - `after-portal`: from the page (Shift+Tab from the element after
   *   them), into the popup's last tabbable element; from inside it, on
   *   past it.
   *
   * Into a popup with nothing tabbable, focus leaves it at its end
   * instead, as Base UI's guards take it.
   */
  outerGuard(guard: LayerOuterGuard, node: N, event: E, from: N | null): void {
    const host = this.#host
    const environment = host.environment()
    if (!environment || host.trapFocus()) return
    const skip = (target: N) => this.#passedOver(target)
    if (guard === 'before-trigger') {
      // Base UI's trigger's guard: whichever way focus came, the popup
      // closes and focus goes back before it (asked once closed too: focus
      // leaving the trigger for it may have closed the popup first)
      this.#dismiss(event, node)
      const before = environment.tabbableAround(node, -1, skip)
      if (before) this.#focus(environment, before)
      else environment.blur()
      return
    }
    const popup = host.popup()
    // From inside the popup, a layer nested in it, or its own guards
    const leaving =
      from !== null &&
      host.contains(from) &&
      (!host.containsOwn(from) ||
        !!popup?.contains(from) ||
        host.insideElements().includes(from))
    if (!leaving) {
      // Only a guard that takes focus in puts its content back in order
      host.enableFocusInside()
      const tabbables = popup ? environment.tabbables(popup) : []
      const target = guard === 'after-portal' ? tabbables.at(-1) : tabbables[0]
      if (target) this.#focus(environment, target)
      else this.leaveAtEnd(event)
      return
    }
    if (guard === 'before-portal') {
      const trigger = host.trigger()
      const before = trigger
        ? environment.tabbableAround(trigger, -1, skip)
        : null
      if (before) this.#focus(environment, before)
      else environment.blur()
      return
    }
    // Base UI's guard after the trigger tells the close it made
    this.leaveAtEnd(event, guard === 'after-trigger' ? node : undefined)
  }

  /**
   * Tab leaving the popup at its end: it asks to be dismissed, and focus
   * goes past its own content (and the layers nested in it) to the element
   * after its trigger, round to the page's start when nothing follows. When
   * that element isn't inside the layer it's nested in (or there's none),
   * focus leaves that one at its end too, as Base UI's nested popups' Tab
   * does. When the dismissal is canceled, focus wraps to the popup's first
   * tabbable element instead, as Base UI's guards take it round.
   */
  leaveAtEnd(event: E, guard?: N): void {
    const host = this.#host
    const environment = host.environment()
    if (!environment) return
    const popup = host.popup()
    const result = this.#dismiss(event, guard)
    if (result === 'canceled' || result === 'refused') {
      this.#focus(
        environment,
        popup ? (environment.firstTabbable(popup) ?? popup) : null,
      )
      return
    }
    const trigger = host.trigger()
    if (!trigger) return
    const skip = (node: N) => this.#passedOver(node)
    const next = environment.tabbableAround(trigger, 1, skip)
    const parent = host.parent()
    if (parent && (next === null || !parent.contains(next))) {
      // A parent that traps focus keeps it, as its end guard would
      if (parent.trapsFocus()) parent.wrapToStart()
      else parent.leaveAtEnd(event)
      return
    }
    // Past the popup, as Base UI's end guard takes it: that beats a
    // return of focus, an explicit one too
    this.#focus(
      environment,
      next ??
        environment.tabbableAround(trigger, 1, skip, { wrap: true }) ??
        trigger,
      true,
    )
  }

  /**
   * Tab from the trigger while the popup is open: focus moves to the
   * popup's first tabbable element, as Base UI's guards take it. Returns
   * whether it moved (the caller then prevents the key's own move).
   */
  tabIntoPopup(): boolean {
    const host = this.#host
    const environment = host.environment()
    const popup = host.popup()
    if (!environment || !host.isOpen() || !popup) return false
    const first = environment.firstTabbable(popup)
    if (!first) return false
    this.#focus(environment, first)
    return true
  }

  /**
   * Whether Tab has nowhere to go: the focus is trapped and the popup has
   * no tabbable element (the caller then prevents it).
   */
  holdsTab(): boolean {
    const host = this.#host
    const environment = host.environment()
    const popup = host.popup()
    if (!environment || !host.isOpen() || !host.trapFocus()) return false
    return !popup || environment.tabbables(popup).length === 0
  }

  /**
   * A `focus-out` dismissal. Once closed, as its popup exits, it's still
   * asked for, as Base UI's guards ask while they're on the page, and
   * reads as gone through whatever becomes of it: the popup is closing.
   */
  #dismiss(event: E, guard?: N): OpenRequestResult {
    const host = this.#host
    if (!host.focusOut()) return 'applied'
    const result = host.dismiss(event, guard)
    return host.isOpen() ? result : 'applied'
  }

  /**
   * Moves focus to `node`. As its popup exits, a move that `beatsReturn`
   * (Tab past its end, as Base UI's end guard prevents its return) wins
   * over the layer's focus return; the others leave it to follow, as Base
   * UI's other guards do.
   */
  #focus(
    environment: LayerEnvironment<N, E>,
    node: N | null | undefined,
    beatsReturn = false,
  ) {
    if (!node) return
    environment.focus(node, { preventScroll: false })
    if (beatsReturn && !this.#host.isOpen()) this.#host.movedFocus()
  }

  /** What Tab passes over leaving the popup: its own, and its outer guards. */
  #passedOver(node: N): boolean {
    const host = this.#host
    // Its popup's content, or a layer nested in it: not its triggers, which
    // Tab reaches as Base UI's guards take it (only the positioner's
    // content is passed over)
    if (host.popup()?.contains(node)) return true
    if (host.contains(node) && !host.containsOwn(node)) return true
    // Its own focus guards, inside and out
    if (host.insideElements().includes(node)) return true
    const guards = host.outerGuards()
    return Object.values(guards).includes(node)
  }
}
