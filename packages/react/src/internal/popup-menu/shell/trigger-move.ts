// ============================================================================
// An open popup asked to open from another of its triggers (a click on a
// second trigger, a hover that moves it, the handle's `open` with another
// id): Base UI's popover tells its consumer of that open change, and its
// cancel keeps the popup where it is. Our own popover root marks the
// details it asks with (`markTriggerMove`), so a menu root, whose `open`
// doesn't change, still tells its consumer (`isTriggerMove`).
// ============================================================================

const moves = /* @__PURE__ */ new WeakSet<object>()

/** Marks `details` as a move of the open popup to another trigger. */
export function markTriggerMove(details: object): void {
  moves.add(details)
}

/** Whether `details` asks the open popup to move to another trigger. */
export function isTriggerMove(details: object): boolean {
  return moves.has(details)
}
