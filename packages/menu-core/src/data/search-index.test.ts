import { describe, expect, it } from 'vitest'
import { commandScore } from '../text/command-score.js'
import type { AnyMenuNode } from '../tree/menu-node.js'
import type { AnyNodeDef as NodeDef } from '../tree/node-def-map.js'
import { createMenuTreeResolver } from '../tree/resolver.js'
import { filterNodes } from './pipeline.js'
import { rowKeywords } from './score.js'
import type { PipelineDisplayNode } from './types.js'

// The built-in filter narrows a query that extends the last one to the rows
// the last one matched, and keeps each row's prepared text between searches.
// A custom filter does neither, so one that only calls `commandScore` is the
// reference: every search must show the same rows, scores and order.
const reference = (value: string, search: string, keywords?: string[]) =>
  commandScore(value, search, keywords)

function random(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 0x100000000
  }
}

const WORDS = [
  'apple',
  'Apricot',
  'banana',
  'Café',
  'cabbage',
  'date',
  'fig',
  'grape',
  'kiwi',
  'lemon',
  'lime',
  'mango',
  'nectar',
  'olive',
  'pear',
  'plum',
]

function word(next: () => number) {
  return WORDS[Math.floor(next() * WORDS.length)]!
}

function content(next: () => number, depth = 0): NodeDef[] {
  const count = 2 + Math.floor(next() * 5)
  return Array.from({ length: count }, (_, at): NodeDef => {
    const roll = next()
    const value = `${word(next)} ${word(next)} ${at}`
    if (depth < 2 && roll < 0.25) {
      return {
        kind: 'submenu',
        value,
        nodes: content(next, depth + 1),
        render: () => null,
      } as NodeDef
    }
    if (depth < 2 && roll < 0.35) {
      return {
        kind: 'group',
        id: `g${depth}-${at}`,
        nodes: content(next, depth + 1),
      } as NodeDef
    }
    return {
      kind: 'item',
      id: `i${depth}-${at}`,
      value,
      ...(next() < 0.2 ? { keywords: [word(next), ''] } : {}),
      ...(next() < 0.05 ? { forceScore: 0.5 } : {}),
      render: () => null,
    } as NodeDef
  })
}

function shown(nodes: PipelineDisplayNode[]): unknown[] {
  return nodes.map((node) =>
    'items' in node
      ? [
          node.node.id,
          node.items.map((row) => [row.node.id, row.context.search?.score]),
        ]
      : node.kind === 'row'
        ? [
            node.node.id,
            node.context.search?.score,
            node.context.breadcrumbs.length,
          ]
        : [node.kind, node.node.id],
  )
}

describe('the built-in filter’s search index', () => {
  it('shows what an unindexed filter shows as queries grow, shrink and the tree changes', () => {
    for (let seed = 1; seed <= 40; seed += 1) {
      const next = random(seed)
      const resolver = createMenuTreeResolver()
      let defs = content(next)
      resolver.setContent(defs)
      let query = ''
      for (let step = 0; step < 40; step += 1) {
        const roll = next()
        if (roll < 0.5) query += 'aeilmnoprgbc '[Math.floor(next() * 13)]
        else if (roll < 0.65) query = query.slice(0, -1)
        else if (roll < 0.72) query = ''
        else if (roll < 0.8) {
          // New content: fresh defs, the same rows or others.
          defs = next() < 0.5 ? JSON.parse(JSON.stringify(defs)) : content(next)
          resolver.setContent(defs)
        } else if (roll < 0.83) {
          // Renamed rows that keep their ids: the same nodes, new defs.
          const rename = (list: NodeDef[]): NodeDef[] =>
            list.map((def) =>
              def.kind === 'item'
                ? ({ ...def, value: `${word(next)} ${word(next)}` } as NodeDef)
                : 'nodes' in def
                  ? ({
                      ...def,
                      nodes: rename(def.nodes as NodeDef[]),
                    } as NodeDef)
                  : def,
            )
          defs = rename(defs)
          resolver.setContent(defs)
        } else if (roll < 0.92) {
          // A loader's rows grafted under a branch.
          const branch = resolver.rootNodes.find(
            (node) => node.kind === 'submenu',
          )
          if (branch) {
            resolver.graft(branch, [
              ...((branch.def as { nodes: NodeDef[] }).nodes ?? []),
              // The same row each time, with a new def and value: its node
              // stays and its def is swapped in place.
              {
                kind: 'item',
                id: 'loaded',
                value: `${word(next)} loaded`,
                render: () => null,
              } as NodeDef,
            ])
          }
        }
        const options = {
          query,
          nodes: resolver.rootNodes as readonly AnyMenuNode[],
          highlightedId: null,
          deepSearch: true,
          minLength: 2,
        }
        const indexed = filterNodes(options)
        const unindexed = filterNodes({ ...options, filter: reference })
        expect(
          shown(indexed.displayNodes),
          `seed ${seed} step ${step} "${query}"`,
        ).toEqual(shown(unindexed.displayNodes))
      }
    }
  })
})

describe('rowKeywords', () => {
  it('reads keywords as scoring always did', () => {
    expect(rowKeywords(undefined, [])).toBeUndefined()
    expect(rowKeywords(null, [])).toBeUndefined()
    expect(rowKeywords([], [])).toBeUndefined()
    expect(rowKeywords([' a ', ''], ['b'])).toEqual(['a', 'b'])
    // A string spreads by its characters, as `[...keywords]` did.
    expect(rowKeywords('ab' as unknown as string[], [])).toEqual(['a', 'b'])
    expect(rowKeywords(null, ['tree'])).toEqual(['tree'])
  })
})
