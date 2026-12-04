import type { OpenRequestResult } from '../controllers/open-change.js'
import type { ContainingNode } from '../elements/element-registry.js'
import { REASONS } from '../events/reasons.js'
import { type Clock, realClock } from '../platform/clock.js'
import type {
  LayerEnvironment,
  LayerInput,
  PageSnapshot,
} from './environment.js'
import {
  defaultInitialFocus,
  initialFocusTarget,
  type LayerCloseType,
  type LayerFinalFocus,
  type LayerInitialFocus,
  type LayerOpenType,
  returnFocusTarget,
} from './focus.js'
import {
  FocusOrder,
  type LayerFocusGuard,
  type LayerOuterGuard,
  type LayerOuterGuardElements,
} from './focus-order.js'
import { ARIA_HIDDEN, BASE_UI_MARKER, markOutside } from './mark-outside.js'
import {
  activeModalEffects,
  type LayerModalEffects,
  type LayerModalOpen,
  type LayerModalSettings,
  NO_MODAL_EFFECTS,
  sameModalEffects,
} from './modal.js'
import { OutsidePress, type OutsidePressMode } from './outside-press.js'
import { type LayerStack, layerStackOf, type StackedLayer } from './stack.js'

/** Why a layer asks to be dismissed. */
export type LayerDismissReason =
  | typeof REASONS.outsidePress
  | typeof REASONS.escapeKey
  | typeof REASONS.focusOut

/** A dismissal a layer asks for: its reason, and the event behind it. */
export interface LayerDismissal<E, N = unknown> {
  readonly reason: LayerDismissReason
  readonly event: E
  /**
   * For a focus-out a trigger's focus guard made: that guard, as Base UI's
   * trigger guards tell their close (its `trigger`).
   */
  readonly trigger?: N
  /**
   * For a focus-out: the press outside the layer, in the same task, that
   * moved focus, when no dismissal reported the press yet (it's this one's
   * to report, as the press).
   */
  readonly outsidePress?: E
}

/** What a layer dismisses on; `configure` changes it. */
export interface LayerSettings<E> {
  /**
   * When a press outside dismisses the layer, or `false` when none does.
   * @default 'pointerdown'
   */
  readonly outsidePress: OutsidePressMode | false
  /** Whether `Escape` dismisses it, while it's the topmost layer. @default true */
  readonly escapeKey: boolean
  /** Whether focus moving outside dismisses it. @default true */
  readonly focusOut: boolean
  /**
   * Asks for the dismissal (the menu's open gate), and returns what became
   * of it. Nothing closes the layer but `close()`.
   */
  readonly onDismiss: (dismissal: LayerDismissal<E>) => OpenRequestResult
}

/** Where focus goes as the layer opens and once it closes; `configure` changes it. */
export interface LayerFocusSettings<N> {
  /**
   * Where focus moves as the popup opens (by default, the popup on a
   * touch's open, else its first tabbable element, else the popup).
   */
  readonly initialFocus: LayerInitialFocus<N> | undefined
  /**
   * Where focus returns once its exit completes (by default, the trigger,
   * or after a script's open the element focused before it).
   * @default true
   */
  readonly finalFocus: LayerFinalFocus<N>
  /**
   * Keeps Tab inside the popup (the Dialog kind): its focus guards wrap
   * Tab and Shift+Tab around its tabbable elements, and focus moving out
   * doesn't dismiss it.
   * @default false
   */
  readonly trapFocus: boolean
}

/** What closed the layer, as its popup's menu saw it. */
export interface LayerCloseCause<E> {
  readonly reason?: string | undefined
  readonly event?: E | undefined
}

export interface LayerOptions<N extends ContainingNode<N>, E>
  extends Partial<Omit<LayerSettings<E>, 'onDismiss'>>,
    Partial<LayerFocusSettings<N>>,
    Partial<LayerModalSettings> {
  /**
   * The page the layer runs on, read each time it opens: its popup's
   * document then, which may not exist as the layer is made (rendering on
   * a server).
   */
  readonly environment: () => LayerEnvironment<N, E>
  /** @default realClock */
  readonly clock?: Clock
  /**
   * Whether `target` is inside the layer's own elements (its popup and
   * trigger, as its menu tree registered them). The layers nested in it
   * are inside it too.
   */
  readonly contains: (target: N | null) => boolean
  /**
   * The layer's popup element: a press there starts inside it, and focus
   * moving to an element that holds it doesn't leave it.
   */
  readonly getPopup: () => N | null
  /** Elements outside the layer that don't dismiss it. */
  readonly isExempt?: (target: N | null) => boolean
  /**
   * Elements outside the layer a press on is decided by its click whatever
   * its outside press (a dialog's backdrop part, as Base UI's dialog
   * decides one): the element's own handler takes its `pointerdown`.
   */
  readonly decidedByClick?: (target: N) => boolean
  /**
   * Whether a part of the layer claimed `event`, as the UI framework
   * dispatched it through the part (content the layer portals out).
   */
  readonly claimed?: (event: E) => boolean
  /**
   * Whether something outside the layer claimed `event`'s press for it (a
   * menu tree's part): the press isn't an outside press, but the focus it
   * takes still leaves the layer, as Base UI's dismissal reads it.
   */
  readonly pressClaimed?: (event: E) => boolean
  /**
   * The layer it opens from. Left out, the layer nests in the innermost
   * open layer holding its trigger (`getTrigger`), if any.
   */
  readonly parent?: LayerController<N, E> | null
  readonly getTrigger?: () => N | null
  /**
   * The element positioning the popup, whose width a touch's open measures
   * against the page's (`lockScroll`). Left out, the popup.
   */
  readonly getPositioner?: () => N | null
  /**
   * Its elements beside its popup that its `aria-hidden` leaves alone (its
   * focus guards), as Base UI's focus manager's inside elements. The marker
   * marks them: Base UI's does.
   */
  readonly getInsideElements?: () => readonly (N | null)[]
  /**
   * Whether `target` is in a popup it holds beside its own (a menu tree's
   * submenus, a nested tree's popups): focus leaving one leaves it as from
   * its popup, which only a press outside dismisses, never as from its
   * trigger.
   */
  readonly containsPopups?: (target: N) => boolean
  /**
   * Its focus guards outside the popup (`outerGuard`): not its own
   * elements, but passed over as Tab leaves the popup for the page, and
   * focus moving onto one but the trigger's first doesn't leave it.
   */
  readonly getOuterGuards?: () => LayerOuterGuardElements<N>
  /**
   * Puts the popup's content back in Tab's order, as a guard outside it is
   * about to take focus in (the binding's `keepTabOrder`).
   */
  readonly enableFocusInside?: () => void
  /**
   * Whether a popup the layer doesn't know, inside its own (a consumer's
   * Base UI popover in its popup), is open: an `Escape` is that one's, as
   * Base UI's popup tree gives it to its innermost popup, so the layer
   * leaves it to reach the page. Read as the key comes.
   */
  readonly hasForeignPopupInside?: () => boolean
  readonly onDismiss: LayerSettings<E>['onDismiss']
}

export interface LayerSnapshot {
  readonly open: boolean
  /** The last layer of its page to open, of those open: `Escape` is its. */
  readonly topmost: boolean
  /**
   * The modal effects in force (`modalSettings`, by its kind's rules for
   * how it opened, `activeModalEffects`), none while it's closed, but its
   * backdrop, which stays while the popup exits, until `exitComplete`.
   */
  readonly modal: LayerModalEffects
}

/**
 * A popup's layer (design §6.1): what dismisses it while it's open (a press
 * outside, `Escape` while it's the topmost layer of the page, focus moving
 * outside), each reported as a dismissal with its reason, for the menu's
 * gate to decide. It knows its page through a `LayerEnvironment`.
 */
export interface LayerController<N extends ContainingNode<N>, E> {
  /**
   * The popup opened (`openType`: how; empty when unknown): the layer joins
   * its page's stack, listens, and moves focus into the popup on the next
   * frame (`initialFocus`).
   */
  open(openType?: LayerOpenType): void
  /**
   * The popup closed: the layer leaves the stack, and stops listening.
   * `cause` is what closed it, for where focus returns; left out, the
   * dismissal it last asked for that went through.
   */
  close(cause?: LayerCloseCause<E>): void
  /**
   * The popup's exit completed (it unmounted): the backdrop kept while it
   * exited goes (`modal`), and focus returns (`finalFocus`), unless it
   * moved elsewhere since, as Base UI's popups have it. Both settle in a
   * microtask, so the close may come in the same commit, before or after
   * (a child popup's unmount runs first). After a key with a default
   * action or a press that closed it (Enter on a row, an outside press on
   * `pointerdown`), it returns on the next frame instead, once the rest of
   * that input is over: the key's default action (Enter would press the
   * trigger), the press's `mousedown` (which moves focus). Escape has none:
   * it returns in the microtask.
   */
  exitComplete(): void
  /**
   * The popup's elements may have changed since it opened (one mounted a
   * commit later, as a portal that finds its container in a layout effect
   * does): re-reads what its modal effects measure (a touch's open), and
   * tells of a change. Reads nothing again while the element is the same.
   * A popup that landed in another document since it opened (a portal into
   * an iframe a commit later) takes the layer there: its listeners, its
   * stack and the page it moves focus on.
   */
  measure(): void
  /**
   * How the open popup counts as opened now, for its modal effects: a
   * click on the trigger of a popup a hover opened keeps it open as a
   * click's, with a modal popover's lock and backdrop (Base UI's popover
   * follows its latest open reason), and focus moves in as it would have
   * as it opened (Base UI's focus manager, off for a hover's open, comes
   * on). From any other open type, focus doesn't move.
   */
  updateOpenType(openType: LayerOpenType): void
  /**
   * The open popup's trigger changed from `previous` (a root's active
   * trigger moving while it stays open), as Base UI's focus manager, whose
   * return effect runs again for its new reference: focus returns to where
   * it would have gone had the popup closed then (the previous trigger, by
   * default), if it's inside the popup, or on nothing; and what's focused
   * now is the element focused before it opened, from then on. Nothing
   * while a hover's open lasts (Base UI's focus manager is off).
   */
  triggerChanged(previous: N | null): void
  /**
   * Tab reached one of the focus guards around the popup (`start`, just
   * before it; `end`, just after it), from `from` (the element focus left),
   * as Base UI's portal focus guards have it. Leaving the popup (or a
   * layer nested in it), focus goes, from `start`, back to the trigger, and
   * the popup stays open; from `end`, to the tabbable element after the
   * trigger (else the page's first), and the layer asks to be dismissed
   * (`focus-out`). With `trapFocus`, the guards wrap instead. Reached from
   * outside the popup (Tab from the page's last element, or from an anchor
   * just before the guards), focus passes the popup by, and it stays open.
   * The guards are the layer's own elements (`contains`).
   */
  focusGuard(guard: LayerFocusGuard, event: E, from: N | null): void
  /**
   * Focus reached one of its guards outside the popup (`node`), from
   * `from`, as Base UI's trigger and portal guards take it:
   * - `before-trigger` (Tab onto it from the page before, or Shift+Tab off
   *   the trigger): the layer asks to be dismissed (`focus-out`), and focus
   *   goes back to the tabbable element before it;
   * - `after-trigger` and `before-portal`: from the page, into the popup's
   *   first tabbable element; from inside the popup, on past it
   *   (`after-trigger`, as Tab leaves it at its end) or back before the
   *   trigger (`before-portal`);
   * - `after-portal`: from the page (Shift+Tab from the element after
   *   them), into the popup's last tabbable element; from inside it, on
   *   past it, as Tab leaves it at its end.
   *
   * The trigger's guards stay while the popup exits: the one before it
   * acts then too (focus leaving the trigger for it may have closed the
   * popup first). Tab leaving the popup at its end asks to be dismissed;
   * when that's canceled, focus wraps to the popup's first tabbable element, as Base
   * UI's guards take it round. Put the popup's content back in Tab's order
   * before (`keepTabOrder`'s `enable`, in the binding).
   */
  outerGuard(guard: LayerOuterGuard, node: N, event: E, from: N | null): void
  /**
   * Tab from the trigger while the popup is open: focus moves to the
   * popup's first tabbable element, as Base UI's guards take it. Returns
   * whether it moved (the caller then prevents the key's own move). Not for
   * an anchor that keeps focus outside the popup (a combobox's input): Tab
   * from there leaves, and dismisses as focus leaves it.
   */
  tabIntoPopup(): boolean
  /**
   * Whether Tab has nowhere to go: the focus is trapped and the popup has
   * no tabbable element (the caller then prevents it).
   */
  holdsTab(): boolean
  configure(
    settings: Partial<LayerSettings<E>> &
      Partial<LayerFocusSettings<N>> &
      Partial<LayerModalSettings>,
  ): void
  /**
   * Reads an event the environment doesn't report itself. A popup's own
   * key handler feeds it its keys before they reach the document: an
   * `Escape` the layer dismisses for stops there, so an overlay the layer
   * is in (a dialog) doesn't hear it too; the environment's report of the
   * same key later is ignored. Returns whether the layer asked to be
   * dismissed for it.
   */
  handle(input: LayerInput<N, E>): boolean
  /** Whether `target` is inside the layer, or a layer nested in it. */
  contains(target: N | null): boolean
  /**
   * Whether a layer nested in it is open, as Base UI's floating tree has
   * an open child node (a hover's safe polygon closes nothing then).
   */
  hasNestedOpen(): boolean
  /** The layer it opened from, while it's open. */
  readonly parent: LayerController<N, E> | null
  getSnapshot(): LayerSnapshot
  /**
   * Whether a press outside that dismissed it is still going on
   * (`LayerEnvironment.holdPress`): its cover, kept while the popup exits,
   * takes that press's input until it's over, rather than going inert at
   * once (UI-803). Told to subscribers as it changes.
   */
  holdsPress(): boolean
  /** Told once per change of the snapshot. */
  subscribe(listener: () => void): () => void
  dispose(): void
}

export function createLayer<N extends ContainingNode<N>, E>(
  options: LayerOptions<N, E>,
): LayerController<N, E> {
  return new Layer(options)
}

const CLOSED: LayerSnapshot = {
  open: false,
  topmost: false,
  modal: NO_MODAL_EFFECTS,
}

/** How focus returns once a close's exit completes. */
interface PendingReturn {
  readonly closeType: LayerCloseType
  readonly openType: LayerOpenType
  /**
   * A key with a default action (not Escape) or a press closed it: that
   * action, or the press's `mousedown`, is still to come.
   */
  readonly afterInput: boolean
}

class Layer<N extends ContainingNode<N>, E>
  implements LayerController<N, E>, StackedLayer<N>
{
  readonly #options: LayerOptions<N, E>
  // The page it opened on, and its stack (until it opens again)
  #environment: LayerEnvironment<N, E> | null = null
  #stack: LayerStack<N> | null = null
  readonly #clock: Clock
  readonly #press: OutsidePress<N, E>
  readonly #focusOrder: FocusOrder<N, E>
  readonly #listeners = new Set<() => void>()
  #settings: LayerSettings<E> &
    LayerFocusSettings<N> &
    Omit<LayerModalSettings, 'trapFocus'>
  #snapshot = CLOSED
  /** The press it holds its cover through (`holdsPress`), if any. */
  #heldPress: { stop: () => void } | null = null
  /** How it last opened, for its modal effects' rules. */
  #modalOpen: LayerModalOpen = { openType: '' }
  /** The element a touch's open measured, its widths in `#modalOpen`. */
  #measured: N | null = null
  /**
   * The marks it put outside its popup (`markOutside`, `hideOutside`), their
   * element and which they are.
   */
  #marks: {
    node: N
    marker: boolean
    hidden: boolean
    release: () => void
  } | null = null
  /** Counts what it told its listeners. */
  #told = 0
  // Focus: how it opened, what had focus then, the frame that moves focus
  // in, the last pointer or key seen, the dismissal it last asked for that
  // went through, and the return a completed exit makes
  #openType: LayerOpenType = ''
  #focusedBefore: N | null = null
  #initialFrame: unknown
  #lastInteraction: LayerCloseType = ''
  #lastDismissal: LayerCloseCause<E> | null = null
  #pendingReturn: PendingReturn | null = null
  /** Counts opens and closes: a step the open queued checks it's still due. */
  #openSeq = 0
  /** The layers nested in it, as it closed (focus there hasn't left it). */
  #nestedAtClose: StackedLayer<N>[] = []
  /** The layers nested in it that closed while it was open (one commit may close a child first). */
  #closedNested = new Set<Layer<N, E>>()
  /** Counts its opens: an exit belongs to the open it was reported in. */
  #cycle = 0
  /** The frame a return waits for after a key or a press closed it. */
  #exitFrame: unknown = null
  #parent: Layer<N, E> | null = null
  /**
   * The layer it was nested in as it closed, while its popup exits: its
   * guards still take focus out through it.
   */
  #closedParent: Layer<N, E> | null = null
  #page: PageSnapshot<N> | null = null
  #stopListening = () => {}
  /** A key it closes on as it reaches the document (`#atDocument`). */
  #keyToDocument: { readonly event: E; readonly dismiss: () => void } | null =
    null
  #pendingFocusOut = new Set<() => void>()
  /** The focus moves read, once each (the page and an element report them). */
  #focusMoves = new WeakSet<object>()

  constructor(options: LayerOptions<N, E>) {
    this.#options = options
    this.#clock = options.clock ?? realClock
    this.#settings = {
      outsidePress: options.outsidePress ?? 'pointerdown',
      escapeKey: options.escapeKey ?? true,
      focusOut: options.focusOut ?? true,
      onDismiss: options.onDismiss,
      initialFocus: options.initialFocus,
      finalFocus: options.finalFocus ?? true,
      trapFocus: options.trapFocus ?? false,
      kind: options.kind ?? 'popover',
      hideOutside: options.hideOutside ?? false,
      markOutside: options.markOutside ?? false,
      lockScroll: options.lockScroll ?? false,
      blockOutsidePointer: options.blockOutsidePointer ?? false,
      cutoutTrigger: options.cutoutTrigger ?? false,
    }
    const layer = this
    this.#press = new OutsidePress<N, E>({
      // Read only while open
      get environment() {
        const environment = layer.#environment
        if (!environment) throw new Error('The layer has never opened')
        return environment
      },
      clock: this.#clock,
      mode: () => this.#settings.outsidePress,
      isOpen: () => this.#snapshot.open,
      containsOwn: (target) => this.containsOwn(target),
      containsPopup: (target) =>
        this.#options.getPopup()?.contains(target) ?? false,
      contains: (target) => this.contains(target),
      isExempt: (target) => this.#isExempt(target),
      decidedByClick: (target) =>
        target !== null && (this.#options.decidedByClick?.(target) ?? false),
      claimed: (event) =>
        (this.#options.claimed?.(event) ?? false) ||
        (this.#options.pressClaimed?.(event) ?? false),
      page: () => this.#page,
      dismiss: (event) => {
        const result = this.#dismiss({ reason: REASONS.outsidePress, event })
        if (result === 'applied' || result === 'controlled') {
          this.#holdPress(event)
        }
      },
    })
    this.#focusOrder = new FocusOrder<N, E>({
      // The page it opened on, kept as its popup exits
      environment: () => this.#environment,
      isOpen: () => this.#snapshot.open,
      trapFocus: () => this.#settings.trapFocus,
      focusOut: () => this.#settings.focusOut,
      popup: () => this.#options.getPopup(),
      trigger: () => this.#options.getTrigger?.() ?? null,
      contains: (target) => this.contains(target),
      containsOwn: (target) => this.containsOwn(target),
      insideElements: () => this.#options.getInsideElements?.() ?? [],
      outerGuards: () => this.#options.getOuterGuards?.() ?? {},
      enableFocusInside: () => this.#options.enableFocusInside?.(),
      dismiss: (event, guard) =>
        this.#dismiss({ reason: REASONS.focusOut, event, trigger: guard }),
      parent: () => {
        const parent = this.#parent ?? this.#closedParent
        return parent ? parent.#focusOrder : null
      },
      // The guard's move stands: no return to the trigger after it
      movedFocus: () => {
        this.#pendingReturn = null
        this.#cancelExitFrame()
      },
    })
  }

  get parent(): Layer<N, E> | null {
    return this.#parent
  }

  open(openType: LayerOpenType = ''): void {
    if (this.#snapshot.open) return
    const environment = this.#options.environment()
    const stack = layerStackOf<N>(environment.scope)
    this.#environment = environment
    this.#stack = stack
    const { parent, getTrigger } = this.#options
    this.#closedParent = null
    this.#parent =
      parent !== undefined
        ? (parent as Layer<N, E> | null)
        : (stack.holding(getTrigger?.() ?? null) as Layer<N, E> | null)
    this.#page = environment.snapshotPage()
    this.#press.reset()
    this.#releasePress()
    this.#modalOpen = { openType, widths: null }
    this.#measure(environment, true)
    this.#snapshot = { open: true, topmost: false, modal: this.#activeModal() }
    const told = this.#told
    stack.push(this)
    this.#syncMarks()
    // Opened under a layer nested in it: still news
    if (this.#told === told) this.#emit()
    this.#stopListening = this.#listen(environment)
    this.#moveFocusIn(environment, openType)
  }

  close(cause?: LayerCloseCause<E>): void {
    if (!this.#snapshot.open) return
    this.#openSeq += 1
    this.#clock.cancelFrame(this.#initialFrame)
    this.#cancelExitFrame()
    this.#pendingReturn = this.#returnsFocus(cause ?? this.#lastDismissal)
    this.#nestedAtClose = [
      ...(this.#stack?.nestedIn(this) ?? []),
      ...this.#closedNested,
    ]
    // The layers it's nested in keep it, should they close in this commit
    for (let parent = this.#parent; parent; parent = parent.#parent) {
      parent.#closedNested.add(this)
    }
    this.#stopListening()
    this.#stopListening = () => {}
    this.#press.reset()
    for (const cancel of this.#pendingFocusOut) cancel()
    this.#pendingFocusOut.clear()
    this.#page?.release()
    this.#page = null
    // Its backdrop stays while the popup exits
    const { blockOutsidePointer, cutoutTrigger } = this.#snapshot.modal
    this.#snapshot = {
      open: false,
      topmost: false,
      modal: blockOutsidePointer
        ? { ...NO_MODAL_EFFECTS, blockOutsidePointer, cutoutTrigger }
        : NO_MODAL_EFFECTS,
    }
    this.#syncMarks()
    this.#stack?.remove(this)
    this.#closedParent = this.#parent
    this.#parent = null
    this.#emit()
  }

  configure(
    settings: Partial<LayerSettings<E>> &
      Partial<LayerFocusSettings<N>> &
      Partial<LayerModalSettings>,
  ): void {
    this.#settings = { ...this.#settings, ...settings }
    // `lockScroll` may have come on since it measured
    this.#updateModal(true)
  }

  measure(): void {
    this.#follow()
    this.#updateModal(false)
  }

  /**
   * Moves the open layer to the page its popup is on now, when that's
   * another document than the one it opened on (its popup portaled into an
   * iframe a commit late), as Base UI's listeners follow their popup's
   * document: it listens there, joins that page's stack, and moves focus
   * on it. Its marks follow its elements already.
   */
  #follow(): void {
    const current = this.#environment
    if (!this.#snapshot.open || !current) return
    const environment = this.#options.environment()
    if (environment.scope === current.scope) return
    this.#stopListening()
    this.#stack?.remove(this)
    this.#page?.release()
    this.#press.reset()
    // A focus move still waiting on its dispatch was the old page's
    for (const cancel of this.#pendingFocusOut) cancel()
    this.#pendingFocusOut.clear()
    this.#environment = environment
    const stack = layerStackOf<N>(environment.scope)
    this.#stack = stack
    this.#page = environment.snapshotPage()
    stack.push(this)
    this.#stopListening = this.#listen(environment)
  }

  #listen(environment: LayerEnvironment<N, E>): () => void {
    const stop = environment.listen((input) => {
      this.handle(input)
    })
    const stopAtDocument = environment.listenAtDocument((event) =>
      this.#atDocument(event),
    )
    return () => {
      stop()
      stopAtDocument()
      this.#keyToDocument = null
    }
  }

  updateOpenType(openType: LayerOpenType): void {
    if (!this.#snapshot.open || openType === this.#modalOpen.openType) return
    const wasHover = this.#modalOpen.openType === 'hover'
    this.#modalOpen = { openType, widths: null }
    this.#measured = null
    this.#updateModal(true)
    // Base UI's focus manager, off while a hover's open lasted, comes on
    // and moves focus in: its content back in Tab's order first (taken out
    // as focus left it for the trigger), so focus goes to its first
    // tabbable, as on an open
    const environment = this.#environment
    if (!wasHover || !environment) return
    this.#options.enableFocusInside?.()
    this.#moveFocusIn(environment, openType, true)
  }

  /** Re-reads its modal effects while open (measuring again, with `force`). */
  #updateModal(force: boolean): void {
    const environment = this.#environment
    if (!this.#snapshot.open || !environment) return
    this.#measure(environment, force)
    const modal = this.#activeModal()
    const changed = modal !== this.#snapshot.modal
    if (changed) this.#snapshot = { ...this.#snapshot, modal }
    // Its element may have changed (mounted a commit late), or the marks
    // come on or gone
    this.#syncMarks()
    if (changed) this.#emit()
  }

  /** The element its marks go outside: its positioner, else its popup. */
  #markedElement(): N | null {
    return this.#options.getPositioner?.() ?? this.#options.getPopup()
  }

  /**
   * Puts its marks outside its popup while open with `markOutside` or
   * `hideOutside` in force, as Base UI's focus manager does from the
   * popup's element (and again when that element changes, or the effects
   * do), leaving alone the portals nested in its own and the layers nested
   * in it that are open then; takes them off otherwise. Once marked, a
   * layer nested in it that opens later marks its own. Base UI's two passes
   * leave alone different elements: `aria-hidden` also leaves alone its
   * inside elements (its focus guards) and the page's live regions, and
   * hides its trigger like the rest.
   */
  #syncMarks(): void {
    const environment = this.#environment
    const { open, modal } = this.#snapshot
    const node =
      open && (modal.markOutside || modal.hideOutside)
        ? this.#markedElement()
        : null
    const current = this.#marks
    if (
      node &&
      current?.node === node &&
      current.marker === modal.markOutside &&
      current.hidden === modal.hideOutside
    ) {
      return
    }
    this.#marks = null
    if (node && environment) {
      const nested = (this.#stack?.nestedIn(this) ?? []).map((layer) =>
        (layer as Layer<N, E>).#markedElement(),
      )
      // As Base UI's: the portals nested in its own, open or not
      const inside = [node, ...environment.nestedPortals(node), ...nested]
      const releases: Array<() => void> = []
      if (modal.markOutside) {
        releases.push(markOutside(environment, inside, BASE_UI_MARKER))
      }
      if (modal.hideOutside) {
        const root = environment.markRoot(node)
        const live = root ? environment.withAttribute(root, 'aria-live') : []
        const own = this.#options.getInsideElements?.() ?? []
        releases.push(
          markOutside(environment, [...inside, ...own, ...live], ARIA_HIDDEN),
        )
      }
      this.#marks = {
        node,
        marker: modal.markOutside,
        hidden: modal.hideOutside,
        release: () => {
          for (const release of releases) release()
        },
      }
    }
    // After the new marks: an element marked by both keeps its mark
    current?.release()
  }

  /**
   * Measures the popup (its positioner, if it has one) against the page,
   * for a touch's open with `lockScroll`, as Base UI does each time its
   * element changes: again with `force`.
   */
  #measure(environment: LayerEnvironment<N, E>, force: boolean): void {
    const { openType, widths } = this.#modalOpen
    if (openType !== 'touch' || !this.#settings.lockScroll) return
    const node = this.#markedElement()
    if (!force && node === this.#measured && widths) return
    this.#measured = node
    this.#modalOpen = { openType, widths: environment.widthOnPage(node) }
  }

  /** The modal effects in force while open: the same object while they are. */
  #activeModal(): LayerModalEffects {
    const active = activeModalEffects(this.#settings, this.#modalOpen)
    // The layer's focus handling follows its setting (a hover's open too)
    const modal = { ...active, trapFocus: this.#settings.trapFocus }
    return sameModalEffects(modal, this.#snapshot.modal)
      ? this.#snapshot.modal
      : sameModalEffects(modal, NO_MODAL_EFFECTS)
        ? NO_MODAL_EFFECTS
        : modal
  }

  exitComplete(): void {
    const cycle = this.#cycle
    this.#environment?.queueMicrotask(() => this.#settleExit(cycle))
  }

  /** Settles the exit reported in open `cycle`, if it's still this one's. */
  #settleExit(cycle: number): void {
    if (this.#snapshot.open || cycle !== this.#cycle) return
    // Its popup is gone, and its guards with it
    this.#closedParent = null
    // The backdrop kept while it exited goes
    if (this.#snapshot.modal !== NO_MODAL_EFFECTS) {
      this.#snapshot = { ...this.#snapshot, modal: NO_MODAL_EFFECTS }
      this.#emit()
    }
    const pending = this.#pendingReturn
    if (!pending) return
    // Already waiting for its frame (an exit reported twice)
    if (this.#exitFrame !== null) return
    if (pending.afterInput) {
      // The rest of the input that closed it, in its task: return after it
      this.#exitFrame = this.#clock.requestFrame(() => {
        this.#exitFrame = null
        if (this.#pendingReturn !== pending || cycle !== this.#cycle) return
        this.#finishExit(pending)
      })
      return
    }
    this.#finishExit(pending)
  }

  #finishExit(pending: PendingReturn): void {
    this.#pendingReturn = null
    const environment = this.#environment
    if (environment) this.#returnFocus(environment, pending)
  }

  #cancelExitFrame(): void {
    if (this.#exitFrame === null) return
    this.#clock.cancelFrame(this.#exitFrame)
    this.#exitFrame = null
  }

  triggerChanged(previous: N | null): void {
    const environment = this.#environment
    if (!this.#snapshot.open || !environment) return
    if (this.#modalOpen.openType === 'hover') return
    const pending: PendingReturn = {
      closeType: '',
      openType: this.#openType,
      afterInput: false,
    }
    const focusedBefore = this.#focusedBefore
    // Read as the change happens, as Base UI's cleanup reads it before it
    // queues its return
    const now = environment.activeElement()
    // Inside its popup, or a layer nested in it, as Base UI's floating
    // tree (its triggers aren't)
    const inside =
      now !== null &&
      (!!this.#options.getPopup()?.contains(now) ||
        (this.#stack?.nestedIn(this) ?? []).some((layer) =>
          layer.containsOwn(now),
        ))
    this.#focusedBefore = now
    if (now) environment.rememberFocus(now)
    const seq = this.#openSeq
    const cycle = this.#cycle
    environment.queueMicrotask(() => {
      // Closed, or opened again, meanwhile: that's its own return
      if (seq !== this.#openSeq || cycle !== this.#cycle) return
      if (!this.#snapshot.open) return
      this.#returnFocus(environment, pending, {
        previous,
        focusedBefore,
        active: now,
        inside,
      })
    })
  }

  #returnFocus(
    environment: LayerEnvironment<N, E>,
    pending: PendingReturn,
    // As it was as its trigger changed (`triggerChanged`): the trigger and
    // the element focused before, what was focused then and whether it was
    // inside
    before?: {
      previous: N | null
      focusedBefore: N | null
      active: N | null
      inside: boolean
    },
  ) {
    const { target, explicit } = returnFocusTarget(this.#settings.finalFocus, {
      ...pending,
      trigger: before
        ? before.previous
        : (this.#options.getTrigger?.() ?? null),
      focusedBefore: before ? before.focusedBefore : this.#focusedBefore,
      remembered: environment.lastFocused(),
      isOnPage: (node) => environment.isOnPage(node),
    })
    if (target === null) return
    // The element, if it's tabbable, else its first tabbable element
    const returnTo = environment.firstTabbable(target, { self: true }) ?? target
    const active = before ? before.active : environment.activeElement()
    // Focus that moved somewhere else meanwhile stays there, unless
    // `finalFocus` named where it goes: inside the popup, or a layer nested
    // in it, it hasn't moved
    const inside = before
      ? before.inside
      : active !== null &&
        (!!this.#options.getPopup()?.contains(active) ||
          this.#nestedAtClose.some((layer) => layer.containsOwn(active)))
    const moved = active !== returnTo && environment.isOnPage(active) && !inside
    if (!explicit && moved) return
    environment.focus(returnTo, {
      preventScroll: true,
      focusVisible: pending.closeType === 'keyboard',
    })
  }

  handle(input: LayerInput<N, E>): boolean {
    if (!this.#snapshot.open) return false
    if (input.type === 'pointerdown') {
      this.#lastInteraction = (input.pointerType ||
        'keyboard') as LayerCloseType
    } else if (input.type === 'keydown') {
      this.#lastInteraction = 'keyboard'
    }
    switch (input.type) {
      case 'keydown':
        return this.#keyDown(input)
      case 'focusout':
        this.#focusOut(input)
        return false
      default:
        this.#press.handle(input)
        return false
    }
  }

  containsOwn(target: N | null): boolean {
    return target !== null && this.#options.contains(target)
  }

  contains(target: N | null): boolean {
    return this.#snapshot.open && this.#stack
      ? this.#stack.contains(this, target)
      : this.containsOwn(target)
  }

  hasNestedOpen(): boolean {
    return (this.#stack?.nestedIn(this).length ?? 0) > 0
  }

  restack(): void {
    const topmost = this.#stack?.topmost() === this
    if (topmost === this.#snapshot.topmost) return
    this.#snapshot = { ...this.#snapshot, topmost }
    this.#emit()
  }

  getSnapshot(): LayerSnapshot {
    return this.#snapshot
  }

  subscribe(listener: () => void): () => void {
    this.#listeners.add(listener)
    return () => {
      this.#listeners.delete(listener)
    }
  }

  focusGuard(guard: LayerFocusGuard, event: E, from: N | null): void {
    this.#focusOrder.focusGuard(guard, event, from)
  }

  outerGuard(guard: LayerOuterGuard, node: N, event: E, from: N | null): void {
    this.#focusOrder.outerGuard(guard, node, event, from)
  }

  tabIntoPopup(): boolean {
    // A hover's open has Base UI's focus manager off: Tab from the trigger
    // goes on through the page
    if (this.#modalOpen.openType === 'hover') return false
    return this.#focusOrder.tabIntoPopup()
  }

  holdsTab(): boolean {
    return this.#focusOrder.holdsTab()
  }

  dispose(): void {
    this.close()
    this.#press.reset()
    this.#releasePress()
    this.#listeners.clear()
  }

  holdsPress(): boolean {
    return this.#heldPress !== null
  }

  /**
   * Holds its cover through the press that dismissed it, if its page
   * follows that press (`holdPress`), until it's over.
   */
  #holdPress(event: E): void {
    const environment = this.#environment
    if (!environment) return
    this.#releasePress()
    const held = { stop: () => {} }
    const stop = environment.holdPress(event, () => {
      if (this.#heldPress !== held) return
      this.#heldPress = null
      this.#emit()
    })
    if (!stop) return
    held.stop = stop
    this.#heldPress = held
    this.#emit()
  }

  /** Stops holding its cover through a press, if it is (no news). */
  #releasePress(): void {
    this.#heldPress?.stop()
    this.#heldPress = null
  }

  #keyDown(input: Extract<LayerInput<N, E>, { type: 'keydown' }>): boolean {
    if (input.key !== 'Escape') return false
    // An IME's Escape ends its composition; an overlay inside the layer
    // closed on it already
    if (input.composing || input.handled) return false
    const stack = this.#stack
    const environment = this.#environment
    if (!stack || !environment) return false
    const topmost = stack.topmost()
    if (topmost !== this) {
      // Fed to this layer while one nested in it is on top (focus on a
      // submenu's trigger, in this popup): the key is the nested one's,
      // which stops it before the document, whether this one takes
      // Escape or not
      return topmost !== null && stack.nests(topmost, this)
        ? (topmost as Layer<N, E>).handle(input)
        : false
    }
    if (!this.#settings.escapeKey) return false
    // A popup it doesn't know, inside its own, takes the key: on to the page
    if (this.#options.hasForeignPopupInside?.()) return false
    if (!stack.consume(input.event)) return false
    const dismiss = () => {
      const result = this.#dismiss({
        reason: REASONS.escapeKey,
        event: input.event,
      })
      // As Base UI's popups do with a key they close on: what's further up
      // (a dialog the menu is in) keeps it
      if (result !== 'canceled' && result !== 'refused') {
        environment.preventDefault(input.event)
        environment.stopPropagation(input.event)
      }
    }
    if (!input.propagates) {
      dismiss()
      return true
    }
    // One whose Base UI handler a handler before skipped goes on up, and
    // closes it as it reaches the document, as Base UI's dismissal there
    // does (`#atDocument`): after the handlers on its way (one that stops
    // it keeps it open) and the document's listeners from before its open
    // (a dialog the menu is in, closing on it, closes the menu with it)
    this.#keyToDocument = { event: input.event, dismiss }
    return true
  }

  #atDocument(event: E): void {
    const key = this.#keyToDocument
    if (key?.event !== event) return
    this.#keyToDocument = null
    if (this.#snapshot.open && this.#settings.escapeKey) key.dismiss()
  }

  /** Whether `node` holds `popup`, or a shadow host it's in. */
  #holdsAcrossShadows(
    environment: LayerEnvironment<N, E>,
    node: N,
    popup: N,
  ): boolean {
    for (let at: N | null = popup; at; at = environment.shadowHost(at)) {
      if (node.contains(at)) return true
    }
    return false
  }

  #focusOut(input: Extract<LayerInput<N, E>, { type: 'focusout' }>): void {
    // Focus leaving the layer, or a layer nested in it (portaled out of it)
    if (!this.#settings.focusOut || this.#settings.trapFocus) return
    // A hover's open has Base UI's focus manager off: focus leaving doesn't
    // dismiss it
    if (this.#modalOpen.openType === 'hover') return
    if (!this.contains(input.target)) return
    // A dialog's focus manager hears its own elements alone, as Base UI's
    // (a dialog is in no floating tree): focus leaving a layer nested in it
    // is that layer's to dismiss on, and a press outside both is its own
    if (this.#settings.kind === 'dialog' && !this.containsOwn(input.target)) {
      return
    }
    const { event: move } = input
    if (typeof move === 'object' && move !== null) {
      if (this.#focusMoves.has(move)) return
      this.#focusMoves.add(move)
    }
    // Focus leaving the popup (or a layer nested in it, or its own focus
    // guards beside it) leaves it only under a pointer pressed outside: a
    // script's or the keyboard's move doesn't dismiss, as Base UI's
    // portaled popups have it (Tab out of the popup is its focus guards',
    // which dismiss themselves). From its trigger, any move does.
    const popup = this.#options.getPopup()
    const fromPopup =
      !this.containsOwn(input.target) ||
      !!popup?.contains(input.target) ||
      (input.target !== null &&
        (this.#options.containsPopups?.(input.target) ?? false)) ||
      (this.#options.getInsideElements?.() ?? []).includes(input.target)
    if (fromPopup && !this.#press.pointerDownOutside) return
    const { relatedTarget, event } = input
    const environment = this.#environment
    if (!environment) return
    // Decided once the move is over: what took focus may claim it first
    const cancel = environment.afterDispatch(event, () => {
      this.#pendingFocusOut.delete(cancel)
      if (!this.#snapshot.open || !this.#settings.focusOut) return
      // Focus going nowhere (a press on nothing focusable) stays a press's
      // to dismiss
      if (relatedTarget === null || this.contains(relatedTarget)) return
      // Focus going back to the element that had it as the latest popup
      // opened (Base UI's stack of them, `lastFocused`) doesn't dismiss, as
      // Base UI's focus manager has it, modal or not
      if (relatedTarget === environment.lastFocused()) return
      // Its guards outside the popup but the trigger's first are related
      // to it, as Base UI's focus manager has them: they move focus on
      if (this.#focusOrder.isRelatedGuard(relatedTarget)) return
      // An element holding the popup is related to it, as Base UI has it,
      // across shadow roots too: focus moving into a popup in one reads as
      // its host
      if (
        popup &&
        this.#holdsAcrossShadows(environment, relatedTarget, popup)
      ) {
        return
      }
      if (this.#isExempt(relatedTarget)) return
      const press = this.#press.thisTask
      // A dialog leaves the focus move of a press on a click trigger to that
      // press's click, as Base UI's focus manager does: an outside press
      if (this.#settings.kind === 'dialog' && press?.onClickTrigger) return
      // Content the layer portals out, which its press claimed (an ancestor
      // may have stopped the press before its decision); a press claimed
      // from outside the layer (`pressClaimed`) leaves it
      if (
        press &&
        ((press.claimed && !this.#options.pressClaimed?.(press.event)) ||
          this.#options.claimed?.(press.event))
      ) {
        return
      }
      if (press && !press.reported) {
        press.reported = true
        this.#dismiss({
          reason: REASONS.focusOut,
          event,
          outsidePress: press.event,
        })
        return
      }
      this.#dismiss({ reason: REASONS.focusOut, event })
    })
    this.#pendingFocusOut.add(cancel)
  }

  #isExempt(target: N | null): boolean {
    return target !== null && (this.#options.isExempt?.(target) ?? false)
  }

  #dismiss(dismissal: LayerDismissal<E, N>): OpenRequestResult {
    const result = this.#settings.onDismiss(dismissal)
    if (result === 'applied' || result === 'controlled') {
      this.#lastDismissal = dismissal
    }
    return result
  }

  /**
   * Moves focus into the popup as it opens, as Base UI's focus manager
   * does: where it goes is read in a microtask (after state its layout
   * effects set, such as a `tabIndex`), and focus moves on the next frame,
   * unless the layer closed, or focus moved inside it meanwhile.
   */
  #moveFocusIn(
    environment: LayerEnvironment<N, E>,
    openType: LayerOpenType,
    upgrade = false,
  ) {
    this.#cycle += 1
    this.#cancelExitFrame()
    this.#openType = openType
    this.#lastInteraction = ''
    this.#lastDismissal = null
    this.#pendingReturn = null
    this.#nestedAtClose = []
    this.#closedNested.clear()
    const focusedBefore = environment.activeElement()
    this.#focusedBefore = focusedBefore
    if (focusedBefore) environment.rememberFocus(focusedBefore)
    const seq = this.#openSeq
    environment.queueMicrotask(() => {
      if (seq !== this.#openSeq || !this.#snapshot.open) return
      const popup = this.#options.getPopup()
      const contains = (container: N, node: N | null) =>
        container.contains(node)
      // The page it's on now: its popup may have landed in another
      // document since it opened
      const page = this.#environment ?? environment
      // An open a hover started, upgraded: focus the member moved into the
      // popup, or into a popup of its tree (a submenu's), meanwhile stays
      if (upgrade) {
        const active = page.activeElement()
        if (
          (popup && contains(popup, active)) ||
          (active !== null && (this.#options.containsPopups?.(active) ?? false))
        ) {
          return
        }
      }
      const target = initialFocusTarget(
        this.#settings.initialFocus ?? defaultInitialFocus(popup),
        {
          openType,
          popup,
          focusedBefore,
          contains,
          firstTabbable: (container) => page.firstTabbable(container),
        },
      )
      if (target === null) return
      this.#initialFrame = this.#clock.requestFrame(() => {
        if (seq !== this.#openSeq || !this.#snapshot.open) return
        const now = this.#environment ?? page
        const active = now.activeElement()
        if (active !== target && popup && contains(popup, active)) return
        now.focus(target, { preventScroll: target === popup })
      })
    })
  }

  /**
   * How focus returns once this close's exit completes, or `null` when it
   * doesn't: after a focus-out (focus went where it went), a pointer
   * leaving a hover-opened popup, or an outside press where returning focus
   * would scroll the page. A hover's open closed some other way (Escape, a
   * row's press) returns it, as Base UI has it.
   */
  #returnsFocus(cause: LayerCloseCause<E> | null): PendingReturn | null {
    const environment = this.#environment
    if (!environment) return null
    const { reason, event } = cause ?? {}
    const eventType = (event as { type?: string } | undefined)?.type
    if (reason === REASONS.focusOut) return null
    if (reason === REASONS.triggerHover && eventType === 'mouseleave') {
      return null
    }
    if (
      reason === REASONS.outsidePress &&
      !(event !== undefined && environment.isVirtualPress(event)) &&
      !environment.supportsPreventScroll()
    ) {
      return null
    }
    const closeType =
      event === undefined
        ? this.#lastInteraction
        : environment.interactionType(event, this.#lastInteraction)
    // Escape has no default action to wait for: it returns at once, as
    // Base UI's does
    const byEscape =
      reason === REASONS.escapeKey ||
      (event as { key?: string } | undefined)?.key === 'Escape'
    return {
      closeType,
      openType: this.#openType,
      afterInput:
        (eventType === 'keydown' && !byEscape) ||
        eventType === 'pointerdown' ||
        eventType === 'mousedown' ||
        eventType === 'touchstart',
    }
  }

  #emit(): void {
    this.#told += 1
    for (const listener of [...this.#listeners]) listener()
  }
}
