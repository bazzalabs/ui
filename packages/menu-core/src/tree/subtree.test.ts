import { describe, expect, it } from 'vitest'
import type { AnyNodeDef as NodeDef } from './node-def-map.js'
import { encodeDefinitionPathEntry } from './resolve.js'
import { createMenuTreeResolver } from './resolver.js'
import {
  HOLDS_ASYNC,
  HOLDS_SUBPAGE,
  hasGraftUnder,
  heldUnder,
  mayHold,
} from './subtree.js'

const item = (value: string): NodeDef =>
  ({ kind: 'item', value, render: () => null }) as NodeDef

const submenu = (
  value: string,
  nodes: NodeDef[],
  extra: Record<string, unknown> = {},
): NodeDef =>
  ({ kind: 'submenu', value, nodes, render: () => null, ...extra }) as NodeDef

const subpage = (value: string, nodes: NodeDef[]): NodeDef =>
  ({
    kind: 'subpage',
    value,
    nodes,
    renderTrigger: () => null,
    renderContent: () => null,
  }) as NodeDef

const group = (id: string, nodes: NodeDef[]): NodeDef =>
  ({ kind: 'group', id, nodes }) as NodeDef

describe('heldUnder', () => {
  it("reports a def's subpages and async branches at any depth", () => {
    expect(
      heldUnder(submenu('Root', [item('A'), submenu('B', [item('C')])])),
    ).toBe(0)
    expect(
      heldUnder(
        submenu('Root', [group('g', [submenu('B', [subpage('P', [])])])]),
      ),
    ).toBe(HOLDS_SUBPAGE)
    expect(
      heldUnder(
        submenu('Root', [
          submenu('B', [
            submenu('Async', [], { asyncNodes: { type: 'static' } }),
          ]),
        ]),
      ),
    ).toBe(HOLDS_ASYNC)
  })

  it('answers for a new def whose reused children array was changed', () => {
    const shared: NodeDef[] = [item('X')]
    expect(heldUnder(submenu('S', shared))).toBe(0)

    shared.push(submenu('Async', [], { asyncNodes: { type: 'static' } }))
    shared.push(subpage('Page', []))

    expect(heldUnder(submenu('S', shared))).toBe(HOLDS_ASYNC | HOLDS_SUBPAGE)
  })
})

describe('mayHold', () => {
  it("reads a node's defs, and anything grafted under it", () => {
    const leaf = item('Leaf')
    const resolver = createMenuTreeResolver()
    resolver.setContent([submenu('Outer', [submenu('Inner', [leaf])])])
    const outer = resolver.rootNodes[0]!
    const inner = outer.children[0]!

    expect(mayHold(outer, HOLDS_SUBPAGE)).toBe(false)
    expect(hasGraftUnder(outer)).toBe(false)

    // Its own defs again add nothing.
    resolver.graft(inner, [leaf])
    expect(hasGraftUnder(inner)).toBe(false)

    resolver.graft(inner, [leaf, subpage('Late', [])])
    expect(hasGraftUnder(inner)).toBe(true)
    expect(hasGraftUnder(outer)).toBe(true)
    expect(mayHold(outer, HOLDS_SUBPAGE)).toBe(true)
  })
})

describe('encodeDefinitionPathEntry', () => {
  it('returns an entry with nothing to encode as it is', () => {
    const entry = 'plain-entry_1.0~'
    expect(encodeDefinitionPathEntry(entry)).toBe(entry)
    expect(encodeDefinitionPathEntry('a b/c')).toBe('a%0020b%002fc')
  })
})
