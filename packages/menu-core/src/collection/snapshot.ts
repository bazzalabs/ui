import {
  type CollectionSnapshot,
  type ContainerRowMeta,
  type ItemRowMeta,
  isItemRow,
  type RowId,
  type RowMeta,
  type SnapshotInput,
} from './types.js'

/** The Collection of a surface with no rows yet: version 0. */
export const emptyCollection: CollectionSnapshot = {
  version: 0,
  rows: /* @__PURE__ */ new Map(),
  orderedIds: [],
  navOrder: [],
  visible: /* @__PURE__ */ new Set(),
  visibleContainers: /* @__PURE__ */ new Set(),
  scores: /* @__PURE__ */ new Map(),
  visibleItemCount: 0,
}

/**
 * Builds a surface's Collection from what its adapter supplies.
 *
 * A row is visible unless `hidden` names it or its Container (a Container's
 * row id is the id its rows name as `containerId`) is hidden. A
 * `containerId` with no Container row before it doesn't hide anything.
 *
 * `version` is `previous.version + 1`. A build that comes out equal to
 * `previous` (same rows in the same order, same visibility, same scores)
 * returns `previous` itself, so a store can skip notifying on identity and
 * `version` only counts real changes.
 */
export function buildSnapshot(
  input: SnapshotInput,
  previous: CollectionSnapshot = emptyCollection,
): CollectionSnapshot {
  const { hidden, scores: inputScores } = input
  const rows = new Map<RowId, RowMeta>()
  const orderedIds: RowId[] = []
  const visible = new Set<RowId>()
  const scores = new Map<RowId, number>()
  const navOrder: RowId[] = []
  const visibleContainers = new Set<string>()
  let visibleItemCount = 0
  // A Container's row comes before its rows; one with no row hides nothing.
  const hiddenContainers = new Set<string>()

  for (const row of input.rows) {
    if (rows.has(row.id)) continue
    rows.set(row.id, row)
    orderedIds.push(row.id)
    const shows =
      !hidden?.has(row.id) &&
      (row.containerId === undefined || !hiddenContainers.has(row.containerId))
    if (!shows) {
      if (row.kind === 'container') hiddenContainers.add(row.id)
      else if (isItemRow(row)) scores.set(row.id, 0)
      continue
    }
    visible.add(row.id)
    if (row.kind === 'container') visibleContainers.add(row.id)
    else if (isItemRow(row)) {
      scores.set(row.id, inputScores?.get(row.id) ?? 1)
      visibleItemCount += 1
      if (!row.disabled) navOrder.push(row.id)
    }
  }

  if (isUnchanged(previous, rows, orderedIds, visible, scores)) return previous

  return {
    version: previous.version + 1,
    rows,
    orderedIds,
    navOrder,
    visible,
    visibleContainers,
    scores,
    visibleItemCount,
  }
}

function isUnchanged(
  previous: CollectionSnapshot,
  rows: ReadonlyMap<RowId, RowMeta>,
  orderedIds: readonly RowId[],
  visible: ReadonlySet<RowId>,
  scores: ReadonlyMap<RowId, number>,
): boolean {
  if (
    previous.orderedIds.length !== orderedIds.length ||
    previous.visible.size !== visible.size ||
    previous.scores.size !== scores.size
  ) {
    return false
  }
  for (let i = 0; i < orderedIds.length; i++) {
    const id = orderedIds[i]!
    if (previous.orderedIds[i] !== id) return false
    const before = previous.rows.get(id)
    if (!before || !rowMetaEqual(before, rows.get(id)!)) return false
    if (previous.visible.has(id) !== visible.has(id)) return false
    if (previous.scores.get(id) !== scores.get(id)) return false
  }
  return true
}

/** Whether two row metas say the same thing, field by field. */
function rowMetaEqual(a: RowMeta, b: RowMeta): boolean {
  if (a === b) return true
  if (a.id !== b.id || a.kind !== b.kind || a.containerId !== b.containerId) {
    return false
  }
  if (a.kind === 'container') {
    return a.selection === (b as ContainerRowMeta).selection
  }
  if (!isItemRow(a)) return true
  const other = b as ItemRowMeta
  return (
    a.textValue === other.textValue &&
    a.disabled === other.disabled &&
    a.activatable === other.activatable &&
    a.closeOnClick === other.closeOnClick &&
    a.forceOrder === other.forceOrder &&
    a.forceScore === other.forceScore &&
    a.shortcut === other.shortcut &&
    keywordsEqual(a.keywords, other.keywords)
  )
}

function keywordsEqual(
  a: readonly string[] | undefined,
  b: readonly string[] | undefined,
): boolean {
  if (a === b) return true
  if (!a || !b || a.length !== b.length) return false
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false
  }
  return true
}
