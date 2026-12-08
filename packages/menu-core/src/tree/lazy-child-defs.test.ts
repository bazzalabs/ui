import { afterEach, describe, expect, it, vi } from 'vitest'
import { collectAsyncSubmenus } from '../data/async.js'
import { getBrowseNodesPreserve } from '../data/browse.js'
import type { AnyMenuNode } from './menu-node.js'
import type { AnyNodeDef as NodeDef } from './node-def-map.js'
import { nodesOf } from './resolve.js'
import { createMenuTreeResolver, type MenuTreeResolver } from './resolver.js'
import {
  authoredDefs,
  HOLDS_ASYNC,
  HOLDS_SUBPAGE,
  hasGraftUnder,
  heldBelow,
  heldUnder,
  isUnread,
  mayHold,
  readAuthoredDefs,
  staticChildrenOf,
} from './subtree.js'

// What the Menu Tree resolves from a branch with `getNodes` (UI-855): the
// same tree and Resolved IDs as from plain arrays, whenever `getNodes` is
// called. The plain-array sequences were recorded on canary (960c4e6d, the
// same on f02aba2b).

afterEach(() => {
  vi.restoreAllMocks()
})

/** mulberry32: a small seeded generator, so each sequence is the same every run. */
function random(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

interface Spec {
  kind: 'item' | 'group' | 'submenu' | 'subpage' | 'tree-item' | 'separator'
  id: string
  children: Spec[]
}

/**
 * A random tree. Some items appear twice (the same spec, so the same def
 * object), in another branch or in the same list (a duplicate key), so
 * lookups have to pick the first registration.
 */
function generate(seed: number): { roots: Spec[]; all: Spec[] } {
  const next = random(seed)
  const all: Spec[] = []
  let count = 0
  const level = (depth: number): Spec[] => {
    const size = 1 + Math.floor(next() * (depth === 0 ? 6 : 4))
    const list: Spec[] = []
    for (let index = 0; index < size && count < 60; index += 1) {
      const roll = next()
      if (roll < 0.1 && all.length > 0) {
        const shared = all[Math.floor(next() * all.length)]!
        if (shared.kind === 'item') {
          list.push(shared)
          continue
        }
      }
      count += 1
      const id = `n${count}`
      let spec: Spec
      if (depth >= 4 || roll < 0.45) spec = { kind: 'item', id, children: [] }
      else if (roll < 0.5) spec = { kind: 'separator', id, children: [] }
      else if (roll < 0.6)
        spec = { kind: 'group', id, children: level(depth + 1) }
      else if (roll < 0.65)
        spec = { kind: 'tree-item', id, children: level(depth + 1) }
      else
        spec = {
          kind: roll < 0.85 ? 'submenu' : 'subpage',
          id,
          children: level(depth + 1),
        }
      all.push(spec)
      list.push(spec)
    }
    return list
  }
  return { roots: level(0), all }
}

/** `mixed`: `getNodes` on every other branch, plain arrays on the rest. */
type Variant = 'plain' | 'getNodes' | 'mixed'

/** One def per spec (shared specs share it); `reads` counts `getNodes` calls. */
let builds = 0
function build(roots: Spec[], variant: Variant, reads: Map<string, number>) {
  builds += 1
  const generation = builds
  const defs = new Map<Spec, NodeDef>()
  const defOf = (spec: Spec): NodeDef => {
    const known = defs.get(spec)
    if (known) return known
    let def: NodeDef
    if (spec.kind === 'separator') def = { kind: 'separator', id: spec.id }
    else if (spec.kind === 'group')
      def = { kind: 'group', id: spec.id, nodes: [] } as unknown as NodeDef
    else
      def = {
        kind: spec.kind,
        id: spec.id,
        value: `Value ${spec.id}`,
        render: () => null,
      } as unknown as NodeDef
    defs.set(spec, def)
    if (spec.kind === 'separator' || spec.kind === 'item') return def
    const branch = spec.kind === 'submenu' || spec.kind === 'subpage'
    const lazy =
      variant === 'getNodes' ||
      (variant === 'mixed' && Number(spec.id.slice(1)) % 2 === 0)
    if (lazy && branch) {
      // Built up front, so a lookup can name any def.
      const built = spec.children.map(defOf)
      ;(def as { getNodes: () => NodeDef[] }).getNodes = () => {
        // Per def object: each build makes new ones.
        const key = `${spec.id}@${generation}`
        reads.set(key, (reads.get(key) ?? 0) + 1)
        return built
      }
    } else {
      ;(def as { nodes: NodeDef[] }).nodes = spec.children.map(defOf)
    }
    return def
  }
  return { content: roots.map(defOf), defs }
}

/** Every node, reading every branch's children. */
function dump(nodes: readonly AnyMenuNode[], out: string[] = []): string[] {
  for (const node of nodes) {
    out.push(
      `${node.id} ${node.kind} [${node.definitionPath.join('/')}] i${node.index} d${node.depth}`,
    )
    dump(node.children, out)
  }
  return out
}

/**
 * A seeded sequence of operations; returns what each one saw. Without
 * `lookups`, a lookup by def records nothing: it finds nothing under a
 * branch whose `getNodes` hasn't been called, by design.
 */
function run(seed: number, variant: Variant, lookups = true) {
  const { roots, all } = generate(seed)
  const next = random(seed * 31 + 7)
  const reads = new Map<string, number>()
  const warnings: string[] = []
  vi.spyOn(console, 'warn').mockImplementation((message: string) => {
    warnings.push(message)
  })
  let built = build(roots, variant, reads)
  // Defs from before the last fresh content: looking them up misses.
  let stale = built
  const resolver: MenuTreeResolver = createMenuTreeResolver()
  resolver.setContent(built.content)
  // Each node by when it was first seen, so both variants name it the same.
  const seen = new Map<AnyMenuNode, number>()
  const name = (node: AnyMenuNode | undefined) => {
    if (!node) return 'none'
    let ordinal = seen.get(node)
    if (ordinal === undefined) {
      ordinal = seen.size
      seen.set(node, ordinal)
    }
    return `#${ordinal} ${node.id} [${node.definitionPath.join('/')}]`
  }
  const record: string[] = []
  const randomNode = () => {
    let list = resolver.rootNodes
    let node: AnyMenuNode | undefined
    while (list.length > 0) {
      node = list[Math.floor(next() * list.length)]!
      if (next() < 0.4) break
      list = node.children
    }
    return node
  }
  for (let step = 0; step < 40; step += 1) {
    const roll = next()
    if (roll < 0.35) {
      const spec = all[Math.floor(next() * all.length)]!
      const from = next() < 0.15 ? stale : built
      const def = from.defs.get(spec)
      if (!lookups) {
        record.push('lookup')
        continue
      }
      record.push(
        `lookup ${from === built ? '' : 'stale '}${spec.id}: ${def ? name(resolver.getNodeForDef(def)) : 'unbuilt'}`,
      )
    } else if (roll < 0.5) {
      const node = randomNode()
      const id = node?.id ?? 'missing'
      record.push(`byId ${id}: ${name(resolver.getNodeById(id))}`)
    } else if (roll < 0.7) {
      const node = randomNode()
      record.push(
        `read ${name(node)}: ${node ? node.children.map(name).join(', ') : '-'}`,
      )
    } else if (roll < 0.8) {
      resolver.setContent([...built.content])
      record.push(
        `resupply the same defs: ${resolver.rootNodes.map(name).join(', ')}`,
      )
    } else if (roll < 0.9) {
      stale = built
      built = build(roots, variant, reads)
      resolver.setContent(built.content)
      record.push(
        `resupply fresh defs: ${resolver.rootNodes.map(name).join(', ')}`,
      )
    } else {
      const node = randomNode()
      if (node && (node.kind === 'submenu' || node.kind === 'subpage')) {
        const own = node.def as { nodes?: NodeDef[]; getNodes?: unknown }
        // A plain branch's own `nodes`, as on canary; `getNodes`' as called.
        const statics = own.getNodes
          ? (readAuthoredDefs(node) as NodeDef[])
          : (own.nodes ?? [])
        const extra = {
          kind: 'item',
          id: `late${step}`,
          value: 'Late',
          render: () => null,
        } as unknown as NodeDef
        resolver.graft(node, [...statics, extra])
        record.push(
          `graft ${name(node)}: ${node.children.map(name).join(', ')}`,
        )
      } else record.push('graft skipped')
    }
  }
  record.push(...dump(resolver.rootNodes))
  return { record, warnings: [...new Set(warnings)].sort(), reads }
}

const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]

describe('`getNodes` resolves as a plain array does', () => {
  it.each(SEEDS)('seed %i: plain arrays, as recorded on canary', (seed) => {
    const { record, warnings } = run(seed, 'plain')
    expect({ record, warnings }).toMatchSnapshot()
  })

  it.each(
    SEEDS,
  )('seed %i: `getNodes` on every branch sees the same, each called once', (seed) => {
    const plain = run(seed, 'plain', false)
    vi.restoreAllMocks()
    const lazy = run(seed, 'getNodes', false)
    expect(lazy.record).toEqual(plain.record)
    expect(lazy.warnings).toEqual(plain.warnings)
    for (const count of lazy.reads.values()) expect(count).toBe(1)
  })

  it.each(
    SEEDS,
  )('seed %i: `getNodes` on every other branch sees the same', (seed) => {
    const plain = run(seed, 'plain', false)
    vi.restoreAllMocks()
    const mixed = run(seed, 'mixed', false)
    expect(mixed.record).toEqual(plain.record)
    expect(mixed.warnings).toEqual(plain.warnings)
  })
})

const item = (value: string): NodeDef =>
  ({ kind: 'item', value, render: () => null }) as unknown as NodeDef

const submenu = (value: string, nodes: NodeDef[]): NodeDef =>
  ({ kind: 'submenu', value, nodes, render: () => null }) as unknown as NodeDef

describe('when a plain `nodes` is read (as on canary)', () => {
  it('a new array assigned to the same def after its node was made is not seen until the def is supplied again', () => {
    const backlog = item('Backlog')
    const done = item('Done')
    const status = {
      kind: 'submenu',
      value: 'Status',
      nodes: [backlog],
      render: () => null,
    } as unknown as NodeDef & { nodes: NodeDef[] }
    const content = [status]
    const resolver = createMenuTreeResolver()
    resolver.setContent(content)

    status.nodes = [done]

    // The array as the node was made.
    expect(resolver.rootNodes[0]!.children.map((node) => node.def)).toEqual([
      backlog,
    ])
    // The same content array again changes nothing.
    resolver.setContent(content)
    expect(resolver.rootNodes[0]!.children.map((node) => node.def)).toEqual([
      backlog,
    ])
    // Supplied again in a new array, the same def isn't read again either.
    resolver.setContent([status])
    expect(resolver.rootNodes[0]!.children.map((node) => node.def)).toEqual([
      backlog,
    ])
  })

  it('an array edited in place before the branch is read shows the edit', () => {
    const backlog = item('Backlog')
    const done = item('Done')
    const nodes = [backlog]
    const status = {
      kind: 'submenu',
      value: 'Status',
      nodes,
      render: () => null,
    } as unknown as NodeDef
    const resolver = createMenuTreeResolver()
    resolver.setContent([status])

    nodes.push(done)

    expect(resolver.rootNodes[0]!.children.map((node) => node.def)).toEqual([
      backlog,
      done,
    ])
  })

  it('an array edited in place after the branch is read is not seen', () => {
    const backlog = item('Backlog')
    const done = item('Done')
    const nodes = [backlog]
    const status = {
      kind: 'submenu',
      value: 'Status',
      nodes,
      render: () => null,
    } as unknown as NodeDef
    const resolver = createMenuTreeResolver()
    resolver.setContent([status])
    expect(resolver.rootNodes[0]!.children).toHaveLength(1)

    nodes.push(done)

    expect(resolver.rootNodes[0]!.children.map((node) => node.def)).toEqual([
      backlog,
    ])
  })
})

/** A submenu (or subpage) def with a `getNodes` that counts its calls. */
function lazyBranch(
  value: string,
  children: () => NodeDef[],
  kind: 'submenu' | 'subpage' = 'submenu',
  extra: Record<string, unknown> = {},
) {
  const counter = { calls: 0 }
  const def = {
    kind,
    value,
    render: () => null,
    ...extra,
    getNodes: () => {
      counter.calls += 1
      return children()
    },
  } as unknown as NodeDef
  return { def, counter }
}

const page = (value: string, nodes: NodeDef[]): NodeDef =>
  ({ kind: 'subpage', value, nodes, render: () => null }) as unknown as NodeDef

const remote = (value: string): NodeDef =>
  ({
    kind: 'submenu',
    value,
    render: () => null,
    nodes: [],
    asyncNodes: { type: 'static', Loader: () => null },
  }) as unknown as NodeDef

describe('`getNodes`', () => {
  it('is called when its branch resolves, once, not as its node is made', () => {
    const backlog = item('Backlog')
    const { def, counter } = lazyBranch('Status', () => [backlog])
    const resolver = createMenuTreeResolver()

    resolver.setContent([def])
    const status = resolver.rootNodes[0]!
    expect(counter.calls).toBe(0)
    expect(isUnread(status)).toBe(true)
    expect(nodesOf(def)).toEqual([])
    expect(mayHold(status, HOLDS_SUBPAGE | HOLDS_ASYNC)).toBe(false)

    expect(status.children.map((node) => node.def)).toEqual([backlog])
    expect(status.children[0]!.id).toBe('status/backlog')
    expect(counter.calls).toBe(1)
    expect(isUnread(status)).toBe(false)
    expect(resolver.getNodeById('status/backlog')?.def).toBe(backlog)
    expect(counter.calls).toBe(1)
  })

  it('is not called by spreading its def', () => {
    const { def, counter } = lazyBranch('Status', () => [item('A')])
    const copy = { ...def }
    expect(counter.calls).toBe(0)
    expect(typeof (copy as { getNodes?: unknown }).getNodes).toBe('function')
  })

  it('is called by `getNodeById` only for the branch the id is under', () => {
    const a = lazyBranch('A', () => [item('One')])
    const b = lazyBranch('B', () => [item('Two')])
    const resolver = createMenuTreeResolver()
    resolver.setContent([a.def, b.def])
    expect(resolver.getNodeById('b/two')?.id).toBe('b/two')
    expect(a.counter.calls).toBe(0)
    expect(b.counter.calls).toBe(1)
  })

  it('is never called by `getNodeForDef`: a def under an unread branch is found once it is read', () => {
    const backlog = item('Backlog')
    const deep = item('Deep')
    const inner = lazyBranch('Inner', () => [deep])
    const a = lazyBranch('A', () => [backlog, inner.def])
    const settings = item('Settings')
    const resolver = createMenuTreeResolver()
    resolver.setContent([settings, a.def])

    expect(resolver.getNodeForDef(settings)?.id).toBe('settings')
    expect(resolver.getNodeForDef(a.def)?.id).toBe('a')
    expect(resolver.getNodeForDef(backlog)).toBeUndefined()
    expect(a.counter.calls).toBe(0)

    void resolver.rootNodes[1]!.children
    expect(resolver.getNodeForDef(backlog)?.id).toBe('a/backlog')
    expect(resolver.getNodeForDef(inner.def)?.id).toBe('a/inner')
    expect(resolver.getNodeForDef(deep)).toBeUndefined()
    expect(inner.counter.calls).toBe(0)
  })

  it('wins over `nodes`, with a warning in development', () => {
    const warnings: string[] = []
    vi.spyOn(console, 'warn').mockImplementation((message: string) => {
      warnings.push(message)
    })
    const lazyRow = item('Lazy')
    const { def } = lazyBranch('Status', () => [lazyRow], 'submenu', {
      id: 'status',
      nodes: [page('Ignored', [])],
    })
    const resolver = createMenuTreeResolver()
    resolver.setContent([def])
    const status = resolver.rootNodes[0]!
    expect(nodesOf(def)).toEqual([])
    expect(mayHold(status, HOLDS_SUBPAGE)).toBe(false)
    expect(status.children.map((node) => node.def)).toEqual([lazyRow])
    expect(staticChildrenOf(status).map((node) => node.def)).toEqual([lazyRow])
    resolver.setContent([def, item('Other')])
    expect(warnings).toEqual([
      '[PopupMenu] The submenu "status" has both `nodes` and `getNodes`: `getNodes` is used, and `nodes` ignored.',
    ])
  })

  it('that returns new defs on every call is called once per def object, and every reader sees what it returned', () => {
    let calls = 0
    const def = {
      kind: 'submenu',
      value: 'Status',
      render: () => null,
      getNodes: () => {
        calls += 1
        return [item('Backlog'), item('Done')]
      },
    } as unknown as NodeDef
    const resolver = createMenuTreeResolver()
    resolver.setContent([def])
    const status = resolver.rootNodes[0]!

    const children = status.children
    expect(staticChildrenOf(status)).toEqual(children)
    expect(readAuthoredDefs(status)).toEqual(children.map((node) => node.def))
    expect(collectAsyncSubmenus(resolver.rootNodes)).toEqual([])
    resolver.graft(status, [...readAuthoredDefs(status), item('Late')])
    expect(status.children.map((node) => node.id)).toEqual([
      'status/backlog',
      'status/done',
      'status/late',
    ])
    expect(staticChildrenOf(status).map((node) => node.id)).toEqual([
      'status/backlog',
      'status/done',
    ])
    resolver.setContent([def])
    expect(calls).toBe(1)
  })

  it('of a new def object that replaces a resolved one is called when the branch next resolves', () => {
    const backlog = item('Backlog')
    const done = item('Done')
    const first = lazyBranch('Status', () => [backlog])
    const resolver = createMenuTreeResolver()
    resolver.setContent([first.def])
    const status = resolver.rootNodes[0]!
    expect(status.children).toHaveLength(1)

    const second = lazyBranch('Status', () => [backlog, done])
    resolver.setContent([second.def])

    expect(resolver.rootNodes[0]).toBe(status)
    expect(second.counter.calls).toBe(0)
    expect(isUnread(status)).toBe(true)
    expect(status.children.map((node) => node.def)).toEqual([backlog, done])
    expect(second.counter.calls).toBe(1)
    expect(first.counter.calls).toBe(1)
  })

  it('holds a subpage or an async branch for walks once called, two levels down, and says so (`reveals`)', () => {
    const inner = lazyBranch('Inner', () => [
      page('Settings', [item('A')]),
      remote('Remote'),
    ])
    const outer = lazyBranch('Outer', () => [inner.def, item('B')])
    const plain = submenu('Plain', [outer.def])
    const resolver = createMenuTreeResolver()
    resolver.setContent([plain])
    const plainNode = resolver.rootNodes[0]!

    expect(heldBelow(plainNode)).toBe(0)
    const outerNode = plainNode.children[0]!
    expect(outer.counter.calls).toBe(0)

    // Outer holds only a `getNodes` branch that hasn't been called.
    expect(outerNode.children).toHaveLength(2)
    expect(resolver.reveals).toBe(0)
    expect(mayHold(outerNode, HOLDS_SUBPAGE | HOLDS_ASYNC)).toBe(false)
    expect(collectAsyncSubmenus(resolver.rootNodes)).toEqual([])
    expect(inner.counter.calls).toBe(0)

    // Calling Inner's reveals what it holds to it and every node above it.
    expect(outerNode.children[0]!.children).toHaveLength(2)
    expect(resolver.reveals).toBe(1)
    for (const node of [outerNode.children[0]!, outerNode, plainNode]) {
      expect(mayHold(node, HOLDS_SUBPAGE)).toBe(true)
      expect(mayHold(node, HOLDS_ASYNC)).toBe(true)
    }
    expect(
      collectAsyncSubmenus(resolver.rootNodes).map((info) => info.id),
    ).toEqual(['plain/outer/inner/remote'])
  })

  it('that holds no subpage or async branch is no reveal', () => {
    const { def } = lazyBranch('Status', () => [item('A'), submenu('S', [])])
    const resolver = createMenuTreeResolver()
    resolver.setContent([def])
    expect(resolver.rootNodes[0]!.children).toHaveLength(2)
    expect(resolver.reveals).toBe(0)
  })

  it('is called by a graft under its branch, once', () => {
    const backlog = item('Backlog')
    const late = item('Late')
    const { def, counter } = lazyBranch('Status', () => [backlog])
    const resolver = createMenuTreeResolver()
    resolver.setContent([def])
    const status = resolver.rootNodes[0]!

    resolver.graft(status, [backlog, late])

    expect(counter.calls).toBe(1)
    expect(status.children.map((node) => node.def)).toEqual([backlog, late])
    expect(mayHold(status, HOLDS_SUBPAGE)).toBe(true)
  })

  it('is called with its node in a tree that resolves eagerly', () => {
    const inner = lazyBranch('Inner', () => [page('Settings', [])])
    const resolver = createMenuTreeResolver({ idScope: 'menu' })
    resolver.setContent([inner.def])
    expect(inner.counter.calls).toBe(1)
    expect(isUnread(resolver.rootNodes[0]!)).toBe(false)
    expect(resolver.rootNodes[0]!.children[0]!.id).toBe('settings')
    expect(mayHold(resolver.rootNodes[0]!, HOLDS_SUBPAGE)).toBe(true)
  })

  it('is checked in development when it is called, not before', () => {
    const warnings: string[] = []
    vi.spyOn(console, 'warn').mockImplementation((message: string) => {
      warnings.push(message)
    })
    const inner = lazyBranch('Inner', () => [item('Twin'), item('Twin')])
    const outer = lazyBranch('Outer', () => [inner.def])
    const resolver = createMenuTreeResolver()
    resolver.setContent([outer.def])
    expect(outer.counter.calls + inner.counter.calls).toBe(0)

    expect(resolver.rootNodes[0]!.children).toHaveLength(1)
    expect(inner.counter.calls).toBe(0)
    expect(warnings).toEqual([])

    expect(resolver.rootNodes[0]!.children[0]!.children).toHaveLength(2)
    expect(warnings).toEqual([
      '[PopupMenu] Duplicate Definition Key "twin" in surface "outer/inner"; item and item definitions conflict.',
      '[PopupMenu] Duplicate Resolved ID "outer/inner/twin" in menu scope; item and item definitions conflict.',
    ])
  })

  it('called in one tree leaves the same def unread in another', () => {
    const move = lazyBranch('Move', () => [
      remote('Remote'),
      page('Settings', []),
    ])
    const content = [move.def]
    const first = createMenuTreeResolver()
    first.setContent(content)
    expect(first.rootNodes[0]!.children).toHaveLength(2)
    expect(move.counter.calls).toBe(1)

    const second = createMenuTreeResolver()
    second.setContent(content)
    const node = second.rootNodes[0]!
    expect(isUnread(node)).toBe(true)
    expect(mayHold(node, HOLDS_ASYNC | HOLDS_SUBPAGE)).toBe(false)
    expect(heldUnder(move.def)).toBe(0)
    expect(collectAsyncSubmenus(second.rootNodes)).toEqual([])
    expect(second.reveals).toBe(0)

    // Called for this tree too.
    expect(node.children).toHaveLength(2)
    expect(move.counter.calls).toBe(2)
    expect(
      collectAsyncSubmenus(second.rootNodes).map((info) => info.id),
    ).toEqual(['move/remote'])
  })

  it('under two parents in one tree: each node is unread until it resolves, and `getNodes` is called once', () => {
    const shared = lazyBranch('Shared', () => [page('Settings', [])])
    const a = submenu('A', [shared.def])
    const b = submenu('B', [shared.def])
    const resolver = createMenuTreeResolver()
    resolver.setContent([a, b])
    const underA = resolver.rootNodes[0]!.children[0]!
    const underB = resolver.rootNodes[1]!.children[0]!

    expect(underA.children).toHaveLength(1)
    expect(resolver.reveals).toBe(1)
    expect(mayHold(resolver.rootNodes[0]!, HOLDS_SUBPAGE)).toBe(true)
    expect(isUnread(underB)).toBe(true)
    expect(mayHold(underB, HOLDS_SUBPAGE)).toBe(false)
    expect(mayHold(resolver.rootNodes[1]!, HOLDS_SUBPAGE)).toBe(false)

    expect(underB.children[0]!.id).toBe('b/shared/settings')
    expect(shared.counter.calls).toBe(1)
    expect(resolver.reveals).toBe(2)
    expect(mayHold(resolver.rootNodes[1]!, HOLDS_SUBPAGE)).toBe(true)
  })

  it('tells reveal listeners in a microtask, once for the calls of a task', async () => {
    const a = lazyBranch('A', () => [page('One', [])])
    const b = lazyBranch('B', () => [page('Two', [])])
    const c = lazyBranch('C', () => [item('Plain')])
    const resolver = createMenuTreeResolver()
    let calls = 0
    resolver.subscribeReveals(() => {
      calls += 1
    })
    resolver.setContent([a.def, b.def, c.def])

    for (const node of resolver.rootNodes) void node.children
    expect(calls).toBe(0)
    await Promise.resolve()
    expect(calls).toBe(1)
    expect(resolver.reveals).toBe(2)
  })
})

describe('a branch whose def is replaced at the same id', () => {
  /** What the branch shows and holds, read after the replacement. */
  const seen = (resolver: MenuTreeResolver) => {
    const [node] = resolver.rootNodes
    return {
      static: staticChildrenOf(node!).map(
        (child) => (child.def as { value?: string }).value,
      ),
      actual: node!.children.map(
        (child) => (child.def as { value?: string }).value,
      ),
      holdsPage: mayHold(node!, HOLDS_SUBPAGE),
    }
  }
  const NEW = {
    static: ['New', 'Settings'],
    actual: ['New', 'Settings'],
    holdsPage: true,
  }

  it.each([
    true,
    false,
  ])('`getNodes` to plain `nodes` (old one called: %s)', (called) => {
    const resolver = createMenuTreeResolver()
    resolver.setContent([
      lazyBranch('Filter', () => [item('Old')], 'submenu', { id: 'branch' })
        .def,
    ])
    if (called) staticChildrenOf(resolver.rootNodes[0]!)
    resolver.setContent(
      [submenu('Filter', [item('New'), page('Settings', [])])].map((def) =>
        Object.assign(def, { id: 'branch' }),
      ),
    )
    expect(seen(resolver)).toEqual(NEW)
  })

  it.each([
    true,
    false,
  ])('plain `nodes` to `getNodes` (old one read: %s)', (read) => {
    const resolver = createMenuTreeResolver()
    resolver.setContent([
      Object.assign(submenu('Filter', [item('Old'), page('Old page', [])]), {
        id: 'branch',
      }),
    ])
    if (read) staticChildrenOf(resolver.rootNodes[0]!)
    const next = lazyBranch(
      'Filter',
      () => [item('New'), page('Settings', [])],
      'submenu',
      { id: 'branch' },
    )
    resolver.setContent([next.def])
    const node = resolver.rootNodes[0]!
    expect(isUnread(node)).toBe(true)
    // Its old `nodes` held a page: it keeps counting it until it's read.
    expect(mayHold(node, HOLDS_SUBPAGE)).toBe(true)
    expect(next.counter.calls).toBe(0)
    expect(seen(resolver)).toEqual(NEW)
    expect(next.counter.calls).toBe(1)
  })

  it.each([
    true,
    false,
  ])('`getNodes` to a new `getNodes` (old one called: %s)', (called) => {
    const resolver = createMenuTreeResolver()
    const old = lazyBranch(
      'Filter',
      () => [item('Old'), page('Old page', [])],
      'submenu',
      { id: 'branch' },
    )
    resolver.setContent([old.def])
    if (called) staticChildrenOf(resolver.rootNodes[0]!)
    const next = lazyBranch(
      'Filter',
      () => [item('New'), page('Settings', [])],
      'submenu',
      { id: 'branch' },
    )
    resolver.setContent([next.def])
    // Read before, it keeps counting what it held; never read, nothing.
    expect(mayHold(resolver.rootNodes[0]!, HOLDS_SUBPAGE)).toBe(called)
    expect(next.counter.calls).toBe(0)
    expect(seen(resolver)).toEqual(NEW)
    expect(old.counter.calls).toBe(called ? 1 : 0)
    expect(next.counter.calls).toBe(1)
  })
})

describe('a read `getNodes` branch under a parent whose def is replaced (opus-1 probe1)', () => {
  const plainItem = (id: string) =>
    ({ kind: 'item', id, value: id, render: () => null }) as unknown as NodeDef
  const def = (kind: string, id: string, extra: object) =>
    ({
      kind,
      id,
      value: id,
      render: () => null,
      ...extra,
    }) as unknown as NodeDef

  it('an async loader under the same read submenu inside a new group stays collected', () => {
    let calls = 0
    const remoteDef = def('submenu', 'remote', {
      nodes: [plainItem('s')],
      asyncNodes: { type: 'static', Loader: () => null, loadStrategy: 'eager' },
    })
    const filter = def('submenu', 'filter', {
      getNodes: () => {
        calls += 1
        return [remoteDef]
      },
    })
    const make = () => [def('group', 'g', { nodes: [filter] })]
    const resolver = createMenuTreeResolver()
    resolver.setContent(make())
    const g = resolver.rootNodes[0]!
    void g.children[0]!.children
    const before = collectAsyncSubmenus(resolver.rootNodes).map((i) => i.id)
    expect(before).toEqual(['filter/remote'])

    resolver.setContent(make())

    expect(resolver.rootNodes[0]).toBe(g)
    expect(collectAsyncSubmenus(resolver.rootNodes).map((i) => i.id)).toEqual(
      before,
    )
    expect(mayHold(g, HOLDS_ASYNC)).toBe(true)
    expect(calls).toBe(1)
  })

  it('a subpage under the same read submenu inside a new subpage is still held', () => {
    const leaf = def('subpage', 'leaf', { nodes: [plainItem('x')] })
    const mid = def('submenu', 'mid', { getNodes: () => [leaf] })
    const make = () => [def('subpage', 'outer', { nodes: [mid] })]
    const resolver = createMenuTreeResolver()
    resolver.setContent(make())
    const outer = resolver.rootNodes[0]!
    void outer.children[0]!.children
    expect(mayHold(outer, HOLDS_SUBPAGE)).toBe(true)

    resolver.setContent(make())

    expect(mayHold(outer, HOLDS_SUBPAGE)).toBe(true)
    expect(mayHold(outer.children[0]!, HOLDS_SUBPAGE)).toBe(true)
  })
})

describe('a tree item over an unread `getNodes` submenu (opus-1 probe5)', () => {
  it('browses without calling it, and shows it has children', () => {
    let calls = 0
    const sub = {
      kind: 'submenu',
      id: 's',
      value: 's',
      render: () => null,
      getNodes: () => {
        calls += 1
        return [item('x')]
      },
    } as unknown as NodeDef
    const tree = {
      kind: 'tree-item',
      id: 't',
      value: 't',
      render: () => null,
      nodes: [sub],
    } as unknown as NodeDef
    const resolver = createMenuTreeResolver()
    resolver.setContent([tree])
    const browsed = getBrowseNodesPreserve(resolver.rootNodes, null)
    expect(calls).toBe(0)
    const row = browsed.find(
      (node) => node.kind === 'row' && node.node.def === sub,
    ) as { context: { tree: { hasChildren: boolean } } } | undefined
    expect(row?.context.tree.hasChildren).toBe(true)
  })
})

describe('a loader’s rows for an unread `getNodes` branch', () => {
  it('wait without reading it, and join its defs, after them, when it is read', () => {
    const { def, counter } = lazyBranch('Status', () => [item('Backlog')])
    const resolver = createMenuTreeResolver()
    resolver.setContent([def])
    const status = resolver.rootNodes[0]!
    resolver.deferGraft(status, [item('Remote')])
    expect(counter.calls).toBe(0)
    expect(hasGraftUnder(status)).toBe(false)

    expect(status.children.map((node) => node.id)).toEqual([
      'status/backlog',
      'status/remote',
    ])
    expect(staticChildrenOf(status).map((node) => node.id)).toEqual([
      'status/backlog',
    ])
    expect(hasGraftUnder(status)).toBe(true)
    expect(counter.calls).toBe(1)
  })

  it('withdrawn before it is read, are not grafted', () => {
    const { def } = lazyBranch('Status', () => [item('Backlog')])
    const resolver = createMenuTreeResolver()
    resolver.setContent([def])
    const status = resolver.rootNodes[0]!
    resolver.deferGraft(status, [item('Remote')])
    resolver.deferGraft(status, null)
    expect(status.children.map((node) => node.id)).toEqual(['status/backlog'])
  })
})

describe('a read branch replaced by a new `getNodes` def, with loaded rows under it', () => {
  it('counts what its loaded rows hold: leaf rows hold nothing, so a walk leaves it unread', () => {
    const status = lazyBranch('Status', () => [item('Backlog')])
    const resolver = createMenuTreeResolver()
    resolver.setContent([status.def])
    const node = resolver.rootNodes[0]!
    resolver.graft(node, [...readAuthoredDefs(node), item('Remote')])
    expect(mayHold(node, HOLDS_SUBPAGE)).toBe(true)

    const next = lazyBranch('Status', () => [item('Backlog')])
    resolver.setContent([next.def])
    expect(mayHold(node, HOLDS_SUBPAGE | HOLDS_ASYNC)).toBe(false)
    expect(next.counter.calls).toBe(0)
  })

  it('a loaded row that holds a page keeps it counted', () => {
    const status = lazyBranch('Status', () => [item('Backlog')])
    const resolver = createMenuTreeResolver()
    resolver.setContent([status.def])
    const node = resolver.rootNodes[0]!
    resolver.graft(node, [...readAuthoredDefs(node), page('Remote page', [])])

    const next = lazyBranch('Status', () => [item('Backlog')])
    resolver.setContent([next.def])
    expect(mayHold(node, HOLDS_SUBPAGE)).toBe(true)
    expect(mayHold(node, HOLDS_ASYNC)).toBe(false)
  })
})

describe('round 2 of 8f908f1e', () => {
  it('rows a loader brought for an unread branch go when its def drops the loader (opus-1 probe7)', () => {
    const loader = { type: 'static', Loader: () => null }
    const resolver = createMenuTreeResolver()
    resolver.setContent([
      lazyBranch('S', () => [item('A')], 'submenu', { asyncNodes: loader }).def,
    ])
    const s = resolver.rootNodes[0]!
    resolver.deferGraft(s, [item('Loaded')])

    resolver.setContent([lazyBranch('S', () => [item('A')]).def])

    expect(s.children.map((node) => node.id)).toEqual(['s/a'])
    expect(hasGraftUnder(s)).toBe(false)
  })

  it('rows a loader brought wait through a new def with the same loader', () => {
    const loader = { type: 'static', Loader: () => null }
    const make = () =>
      lazyBranch('S', () => [item('A')], 'submenu', { asyncNodes: loader }).def
    const resolver = createMenuTreeResolver()
    resolver.setContent([make()])
    const s = resolver.rootNodes[0]!
    resolver.deferGraft(s, [item('Loaded')])

    resolver.setContent([make()])

    expect(s.children.map((node) => node.id)).toEqual(['s/a', 's/loaded'])
  })

  it('`authoredDefs` never reads a branch; `readAuthoredDefs` reads it', () => {
    const { def, counter } = lazyBranch('S', () => [item('A')])
    const resolver = createMenuTreeResolver()
    resolver.setContent([def])
    const s = resolver.rootNodes[0]!
    expect(authoredDefs(s)).toBeUndefined()
    expect(counter.calls).toBe(0)
    expect(readAuthoredDefs(s).map((d) => d.kind)).toEqual(['item'])
    expect(counter.calls).toBe(1)
    expect(authoredDefs(s)).toBe(readAuthoredDefs(s))
  })
})
