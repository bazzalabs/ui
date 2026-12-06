import { describe, expect, it } from 'vitest'
import type { AnyNodeDef as NodeDef } from '../tree/node-def-map.js'
import { createMenuTreeResolver } from '../tree/resolver.js'
import { filterNodes } from './pipeline.js'
import type { PipelineDisplayNode } from './types.js'

// Containers are merged into the loose rows, which are sorted once: the
// order must be what one stable sort of both by forced order, kind and score
// gave, Containers first on a tie (loose rows first, flattened).

const item = (id: string, value: string, extra: object = {}): NodeDef =>
  ({ kind: 'item', id, value, render: () => null, ...extra }) as NodeDef

const branch = (id: string, value: string): NodeDef =>
  ({
    kind: 'submenu',
    id,
    value,
    nodes: [],
    render: () => null,
  }) as NodeDef

function order(content: NodeDef[], options: object) {
  const resolver = createMenuTreeResolver()
  resolver.setContent(content)
  return filterNodes({
    query: 'apple',
    nodes: resolver.rootNodes,
    highlightedId: null,
    deepSearch: false,
    ...options,
  }).displayNodes.map((node) => node.node.id)
}

describe('search results order', () => {
  it('puts a Container before a loose row it ties with', () => {
    const content = [
      item('loose', 'Apple'),
      { kind: 'group', id: 'fruit', nodes: [item('kept', 'Apple')] } as NodeDef,
    ]
    expect(order(content, {})).toEqual(['fruit', 'loose'])
    // Without `sortGroups`, Containers come first as they are.
    expect(order(content, { sortGroups: false })).toEqual(['fruit', 'loose'])
  })

  it('puts a loose row before a Container it ties with, flattened', () => {
    const content = [
      {
        kind: 'radio-group',
        id: 'size',
        value: 'x',
        nodes: [item('kept', 'Apple', { kind: 'radio-item' })],
      } as NodeDef,
      item('loose', 'Apple'),
    ]
    expect(
      order(content, {
        groupSearchBehavior: 'flatten',
        radioGroupSearchBehavior: 'preserve',
      }),
    ).toEqual(['loose', 'size'])
  })

  it('sorts by forced order, then items before branches, then score', () => {
    const content = [
      branch('trigger', 'Apple'),
      item('weaker', 'Pineapple'),
      item('stronger', 'Apple'),
      item('forced', 'Apple pie', { forceOrder: -1 }),
      {
        kind: 'group',
        id: 'last',
        nodes: [item('late', 'Apple', { forceOrder: 1 })],
      } as NodeDef,
    ]
    expect(order(content, {})).toEqual([
      'forced',
      'stronger',
      'weaker',
      'trigger',
      'last',
    ])
    // Without `sortGroups`, loose rows aren't sorted by kind: a tie keeps
    // the authored order.
    expect(order(content, { sortGroups: false })).toEqual([
      'last',
      'forced',
      'trigger',
      'stronger',
      'weaker',
    ])
  })

  it('orders infinite forced orders and scores', () => {
    const inf = Number.POSITIVE_INFINITY
    const orders = [inf, 0, -inf, inf, 2, -inf, 0, inf, 1, -inf]
    const content = orders.map((forceOrder, at) =>
      item(`r${at}`, 'Apple', { forceOrder }),
    )
    expect(order(content, {})).toEqual([
      'r2',
      'r5',
      'r9',
      'r1',
      'r6',
      'r8',
      'r4',
      'r0',
      'r3',
      'r7',
    ])
    // Rows of one infinite forced order still sort by kind, then score.
    expect(
      order(
        [
          branch('trigger', 'Apple'),
          item('weaker', 'Pineapple', { forceOrder: inf }),
          item('stronger', 'Apple', { forceOrder: inf }),
          { ...branch('far-trigger', 'Apple'), forceOrder: inf } as NodeDef,
        ],
        {},
      ),
    ).toEqual(['trigger', 'stronger', 'weaker', 'far-trigger'])
    // An infinite score sorts first among rows of one forced order.
    expect(
      order(
        [
          item('plain', 'Apple'),
          item('best', 'Apple pie', { forceScore: inf }),
          item('also', 'Apple pie', { forceScore: inf }),
        ],
        {},
      ),
    ).toEqual(['best', 'also', 'plain'])
  })

  it('is one stable sort of Containers and loose rows, on random menus', () => {
    let seed = 833
    const random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      return seed / 0x100000000
    }
    const pick = <T>(values: readonly T[]) =>
      values[Math.floor(random() * values.length)]!
    const words = ['Apple', 'Apple pie', 'Pineapple', 'Crab apple', 'Grape']
    const orders = [
      undefined,
      undefined,
      -1,
      0,
      1,
      2,
      Number.POSITIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
    ]
    let uid = 0
    const row = (): NodeDef => {
      const extra: Record<string, unknown> = {}
      const forceOrder = pick(orders)
      if (forceOrder !== undefined) extra.forceOrder = forceOrder
      if (random() < 0.1)
        extra.forceScore = pick([0.5, 1, Number.POSITIVE_INFINITY])
      if (random() < 0.1) extra.forceOrderMinScore = random()
      const id = `r${uid++}`
      return random() < 0.2
        ? ({ ...branch(id, pick(words)), ...extra } as NodeDef)
        : item(id, pick(words), extra)
    }
    // A Container's key: its rows' lowest forced order, items' kind, its best score.
    const key = (node: PipelineDisplayNode) =>
      'items' in node
        ? [
            node.items.length === 0
              ? 0
              : Math.min(...node.items.map((each) => forcedOrderOf(each))),
            0,
            node.bestScore,
          ]
        : node.kind === 'row'
          ? [
              forcedOrderOf(node),
              node.node.kind === 'submenu' ? 1 : 0,
              node.context.search?.score ?? 0,
            ]
          : [0, 0, 0]
    const forcedOrderOf = (node: {
      node: { def: unknown }
      context: { search: { score: number } | null }
    }) => {
      const def = node.node.def as {
        forceOrder?: number
        forceOrderMinScore?: number
      }
      const score = node.context.search?.score ?? 0
      return def.forceOrderMinScore !== undefined &&
        score < def.forceOrderMinScore
        ? 0
        : (def.forceOrder ?? 0)
    }
    const ascending = (a: number, b: number) => (a < b ? -1 : a > b ? 1 : 0)
    const compare = (a: PipelineDisplayNode, b: PipelineDisplayNode) => {
      const [fa, ka, sa] = key(a) as [number, number, number]
      const [fb, kb, sb] = key(b) as [number, number, number]
      return ascending(fa, fb) || ascending(ka, kb) || ascending(sb, sa)
    }
    for (let round = 0; round < 300; round += 1) {
      const content: NodeDef[] = Array.from(
        { length: 3 + Math.floor(random() * 12) },
        () =>
          random() < 0.2
            ? ({
                kind: 'group',
                id: `g${uid++}`,
                nodes: Array.from(
                  { length: 1 + Math.floor(random() * 4) },
                  row,
                ).filter((each) => each.kind === 'item'),
              } as NodeDef)
            : row(),
      )
      const resolver = createMenuTreeResolver()
      resolver.setContent(content)
      const search = (options: object) =>
        filterNodes({
          query: 'apple',
          nodes: resolver.rootNodes,
          highlightedId: null,
          deepSearch: false,
          ...options,
        }).displayNodes
      // The old order: Containers as found, then loose rows by forced order
      // and score, then everything stably sorted again with kind.
      const expected = [...search({ sortGroups: false })].sort(compare)
      expect(
        search({}).map((node) => node.node.id),
        `round ${round}`,
      ).toEqual(expected.map((node) => node.node.id))
    }
  })
})
