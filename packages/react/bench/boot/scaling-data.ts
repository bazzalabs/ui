/**
 * `deep-search-scaling`'s trees: about 50,000 leaves in three shapes, so a
 * root deep search's cost can be told apart by breadth, depth and leaf count.
 * Synthetic, with no app logic: branches are "Group 3.7.1", leaves "Leaf 123",
 * five of them "Leaf zulu …" (the narrow search; nothing else has a z), and
 * every leaf matches the broad one ("l", "le", "lea"; no branch has an l).
 */

export const SHAPES = ['wide', 'balanced', 'deep'] as const
export type Shape = (typeof SHAPES)[number]

interface ShapeSpec {
  /** Branches at each level, from the root's; their count is the depth. */
  readonly fan: readonly number[]
  /** Leaves in each deepest branch. */
  readonly leaves: number
}

export const SHAPE_SPECS: Readonly<Record<Shape, ShapeSpec>> = {
  // 1,000 sibling branches of 50 leaves, depth 1: 50,000 leaves.
  wide: { fan: [1000], leaves: 50 },
  // 15 × 15 × 15 branches of 15 leaves, depth 3: 50,625 leaves.
  balanced: { fan: [15, 15, 15], leaves: 15 },
  // 2 branches at each of 8 levels, 195 leaves at the bottom: 49,920 leaves.
  deep: { fan: [2, 2, 2, 2, 2, 2, 2, 2], leaves: 195 },
}

export interface ScaleNode {
  readonly id: string
  readonly label: string
  /** A branch's nodes; none for a leaf. */
  readonly nodes?: readonly ScaleNode[]
}

/** The narrow search's leaves: 5, spread across the tree. */
const ZULU = 5

export function scalingTree(shape: Shape): readonly ScaleNode[] {
  const spec = SHAPE_SPECS[shape]
  const total =
    spec.fan.reduce((product, fan) => product * fan, 1) * spec.leaves
  const every = Math.floor(total / ZULU)
  let leaf = 0
  const level = (depth: number, path: string): ScaleNode[] => {
    const fan = spec.fan[depth]
    if (fan === undefined) {
      return Array.from({ length: spec.leaves }, () => {
        leaf++
        const zulu = leaf % every === Math.floor(every / 2)
        return {
          id: `leaf-${leaf}`,
          label: zulu ? `Leaf zulu ${leaf}` : `Leaf ${leaf}`,
        }
      })
    }
    return Array.from({ length: fan }, (_, index) => {
      const at = `${path}${path ? '.' : ''}${index + 1}`
      return {
        id: `group-${at}`,
        label: `Group ${at}`,
        nodes: level(depth + 1, at),
      }
    })
  }
  return level(0, '')
}
