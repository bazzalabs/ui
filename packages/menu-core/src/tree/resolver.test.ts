import { describe, expect, it, vi } from 'vitest'
import type { AnyNodeDef as NodeDef } from './node-def-map.js'
import { defaultGetResolvedId, resolveNodeDefs } from './resolve.js'
import { createMenuTreeResolver } from './resolver.js'

const item = (value: string, id?: string): NodeDef =>
  ({ kind: 'item', value, id, render: () => null }) as NodeDef

const submenu = (value: string, nodes: NodeDef[], id?: string): NodeDef =>
  ({ kind: 'submenu', value, id, nodes, render: () => null }) as NodeDef

const group = (id: string, nodes: NodeDef[]): NodeDef =>
  ({ kind: 'group', id, nodes }) as NodeDef

/** An item def that counts reads of its `value` (resolution reads it). */
const counted = (value: string) => {
  const counter = { reads: 0 }
  const def = {
    kind: 'item',
    render: () => null,
    get value() {
      counter.reads += 1
      return value
    },
  } as unknown as NodeDef
  return { def, counter }
}

describe('createMenuTreeResolver', () => {
  it('initially resolves nested content and supports both lookups', () => {
    const backlog = item('Backlog')
    const status = submenu('Status', [backlog])
    const resolver = createMenuTreeResolver()

    resolver.setContent([status])

    expect(resolver.rootNodes.map((node) => node.def)).toEqual([status])
    expect(resolver.rootNodes[0]?.children.map((node) => node.def)).toEqual([
      backlog,
    ])
    expect(resolver.getNodeById('status/backlog')?.def).toBe(backlog)
    expect(resolver.getNodeForDef(backlog)).toBe(
      resolver.getNodeById('status/backlog'),
    )
  })

  it('is idempotent when setContent receives the same array', () => {
    const defs = [submenu('Status', [item('Backlog')]), item('Settings')]
    const resolver = createMenuTreeResolver()
    resolver.setContent(defs)
    const before = [...resolver.rootNodes, ...resolver.rootNodes[0]!.children]

    resolver.setContent(defs)

    const after = [...resolver.rootNodes, ...resolver.rootNodes[0]!.children]
    after.forEach((node, index) => {
      expect(node).toBe(before[index])
    })
  })

  it('preserves a same-kind duplicate id when a mixed-kind sibling appears', () => {
    const resolver = createMenuTreeResolver()
    const originalSubmenu = submenu('Sub', [item('Child')], 'x')
    resolver.setContent([item('Old', 'x'), originalSubmenu])
    const submenuNode = resolver.rootNodes[1]!

    // The separator cannot match either existing node (kind mismatch), and
    // must not consume the item candidate for id 'x' — the ref-equal submenu
    // def must still match its surviving instance.
    resolver.setContent([
      { kind: 'separator', id: 'x' } as NodeDef,
      originalSubmenu,
    ])

    expect(resolver.rootNodes[1]!).toBe(submenuNode)
  })

  it('reconciles a fresh content tree by id while swapping defs', () => {
    const oldBacklog = item('Backlog')
    const oldStatus = submenu('Status', [oldBacklog])
    const resolver = createMenuTreeResolver()
    resolver.setContent([oldStatus])
    const oldStatusNode = resolver.rootNodes[0]!
    const oldBacklogNode = oldStatusNode.children[0]!

    const newBacklog = item('Backlog')
    const newStatus = submenu('Status', [newBacklog])
    resolver.setContent([newStatus])

    expect(resolver.rootNodes[0]!).toBe(oldStatusNode)
    expect(oldStatusNode.children[0]!).toBe(oldBacklogNode)
    expect(oldStatusNode.def).toBe(newStatus)
    expect(oldBacklogNode.def).toBe(newBacklog)
    expect(resolver.getNodeForDef(oldBacklog)).toBeUndefined()
    expect(resolver.getNodeForDef(newBacklog)).toBe(oldBacklogNode)
  })

  it('uses the reference fast path for an unchanged subtree', () => {
    const stableChild = item('Stable child')
    const stable = submenu('Stable', [stableChild])
    const resolver = createMenuTreeResolver()
    resolver.setContent([stable, item('Other')])
    const stableNode = resolver.rootNodes[0]!
    const childNode = stableNode.children[0]!
    const freshOther = item('Other')

    resolver.setContent([stable, freshOther])

    expect(resolver.rootNodes[0]!).toBe(stableNode)
    expect(stableNode.children[0]!).toBe(childNode)
    expect(resolver.rootNodes[1]!.def).toBe(freshOther)
  })

  it('adds, removes, and reorders nodes by id', () => {
    const a = item('A')
    const b = item('B')
    const c = item('C')
    const resolver = createMenuTreeResolver()
    resolver.setContent([a, b])
    const aNode = resolver.getNodeForDef(a)!

    const freshA = item('A')
    resolver.setContent([c, freshA])

    expect(resolver.getNodeForDef(b)).toBeUndefined()
    expect(resolver.getNodeById('b')).toBeUndefined()
    expect(resolver.getNodeForDef(a)).toBeUndefined()
    expect(resolver.getNodeForDef(freshA)).toBe(aNode)
    expect(resolver.getNodeForDef(c)).toBe(resolver.rootNodes[0]!)
    expect(
      resolver.rootNodes.map((node) => (node.def as { value: string }).value),
    ).toEqual(['C', 'A'])
    expect(resolver.rootNodes[1]!).toBe(aNode)
    expect(resolver.rootNodes.map((node) => node.index)).toEqual([0, 1])
  })

  it('cascades value renames but preserves explicit-id lineage', () => {
    const oldChild = item('Backlog')
    const old = submenu('Status', [oldChild])
    const resolver = createMenuTreeResolver()
    resolver.setContent([old])
    const oldNode = resolver.rootNodes[0]!

    const renamedChild = item('Backlog')
    resolver.setContent([submenu('Workflow', [renamedChild])])
    expect(resolver.rootNodes[0]!).not.toBe(oldNode)
    expect(resolver.getNodeById('status/backlog')).toBeUndefined()
    expect(resolver.getNodeById('workflow/backlog')?.def).toBe(renamedChild)

    const explicitChild = item('Backlog')
    const explicit = submenu('Status', [explicitChild], 'status-id')
    resolver.setContent([explicit])
    const explicitNode = resolver.rootNodes[0]!
    const renamedExplicit = submenu('Workflow', [item('Backlog')], 'status-id')
    resolver.setContent([renamedExplicit])
    expect(resolver.rootNodes[0]!).toBe(explicitNode)
    expect(explicitNode.definitionPath).toEqual(['status-id'])
    expect(explicitNode.children[0]!.definitionPath).toEqual([
      'status-id',
      'backlog',
    ])
  })

  it('pairwise re-matches duplicate sibling ids', () => {
    const resolver = createMenuTreeResolver()
    const first = item('Same')
    const second = item('Same')
    resolver.setContent([first, second])
    const before = [...resolver.rootNodes]
    const fresh = [item('Same'), item('Same')]
    resolver.setContent(fresh)

    expect(resolver.rootNodes[0]!).toBe(before[0]!)
    expect(resolver.rootNodes[1]!).toBe(before[1]!)
    expect(resolver.getNodeById('same')).toBe(before[0]!)
  })

  it('replaces a node when its kind changes at a stable id', () => {
    const resolver = createMenuTreeResolver()
    resolver.setContent([item('Old', 'x')])
    const oldNode = resolver.rootNodes[0]!
    const replacement = submenu('New', [item('Child')], 'x')
    resolver.setContent([replacement])

    expect(resolver.rootNodes[0]!).not.toBe(oldNode)
    expect(resolver.rootNodes[0]!.kind).toBe('submenu')
    expect(resolver.getNodeById('x')).toBe(resolver.rootNodes[0]!)
  })

  it('does not disturb grafts when a ref-equal node is reordered', () => {
    const status = submenu('Status', [item('Backlog')])
    const resolver = createMenuTreeResolver()
    resolver.setContent([status, item('Other')])
    const statusNode = resolver.rootNodes[0]!
    resolver.graft(statusNode, [statusNode.children[0]!.def, item('Extra')])
    const extraNode = statusNode.children[1]!

    resolver.setContent([item('Other'), status])

    expect(statusNode.index).toBe(1)
    expect(statusNode.children[1]!).toBe(extraNode)
  })

  it('invalidates graft memo after content-driven reconciliation', () => {
    const status = submenu('Status', [item('Backlog')])
    const extra = item('Extra')
    const graftDefs = [(status as { nodes: NodeDef[] }).nodes[0]!, extra]
    const resolver = createMenuTreeResolver()
    resolver.setContent([status])
    const statusNode = resolver.rootNodes[0]!
    resolver.graft(statusNode, graftDefs)
    resolver.setContent([submenu('Status', [item('Backlog')])])
    resolver.graft(resolver.rootNodes[0]!, graftDefs)

    expect(resolver.rootNodes[0]!.children[1]!.id).toBe('status/extra')
    expect(resolver.rootNodes[0]!.children[1]!.def).toBe(extra)
  })

  it('invalidates graft memo after ancestor graft reconciliation', () => {
    const leaf = item('Leaf')
    const extra = item('Extra')
    const a = submenu('A', [submenu('B', [leaf])])
    const resolver = createMenuTreeResolver()
    resolver.setContent([a])
    const aNode = resolver.rootNodes[0]!
    const bNode = aNode.children[0]!
    const graftDefs = [leaf, extra]
    resolver.graft(bNode, graftDefs)
    resolver.graft(aNode, [submenu('B', [leaf])])
    resolver.graft(bNode, graftDefs)

    expect(bNode.children[1]!.id).toBe('a/b/extra')
  })

  it('grafts late children while preserving static children', () => {
    const backlog = item('Backlog')
    const status = submenu('Status', [backlog])
    const inReview = item('In Review')
    const resolver = createMenuTreeResolver()
    resolver.setContent([status])
    const statusNode = resolver.rootNodes[0]!
    const backlogNode = statusNode.children[0]!

    resolver.graft(statusNode, [backlog, inReview])

    expect(statusNode.children[0]!).toBe(backlogNode)
    expect(statusNode.children[1]!).toMatchObject({
      definitionPath: ['status', 'in-review'],
      id: 'status/in-review',
      parent: statusNode,
      depth: statusNode.depth + 1,
    })
    expect(resolver.getNodeById('status/in-review')).toBe(
      statusNode.children[1]!,
    )
  })

  it('keeps grafts through a same-root setContent and trims on fresh content', () => {
    const backlog = item('Backlog')
    const inReview = item('In Review')
    const root = [submenu('Status', [backlog])]
    const resolver = createMenuTreeResolver()
    resolver.setContent(root)
    const statusNode = resolver.rootNodes[0]!
    const graftDefs = [backlog, inReview]
    resolver.graft(statusNode, graftDefs)
    const grafted = statusNode.children[1]!
    const childrenBefore = statusNode.children

    // Same array reference → graft memo fast path (children array untouched).
    resolver.graft(statusNode, graftDefs)
    expect(statusNode.children).toBe(childrenBefore)
    expect(statusNode.children[1]!).toBe(grafted)
    resolver.setContent(root)
    expect(statusNode.children[1]!).toBe(grafted)

    resolver.setContent([submenu('Status', [item('Backlog')])])
    expect(resolver.getNodeById('status/in-review')).toBeUndefined()
    resolver.graft(resolver.rootNodes[0]!, [
      resolver.rootNodes[0]!.children[0]!.def,
      inReview,
    ])
    expect(resolver.rootNodes[0]!.children[1]!).not.toBe(grafted)
    expect(resolver.rootNodes[0]!.children[1]!.id).toBe('status/in-review')
  })

  it('uses the submenu base path when grafting under a transparent group', () => {
    const status = submenu('Status', [group('group', [item('Static')])])
    const late = item('Late')
    const resolver = createMenuTreeResolver()
    resolver.setContent([status])
    const groupNode = resolver.rootNodes[0]!.children[0]!

    resolver.graft(groupNode, [groupNode.children[0]!.def, late])

    expect(groupNode.children[1]!.definitionPath).toEqual(['status', 'late'])
    expect(groupNode.children[1]!.id).toBe('status/late')
  })

  it('returns the same rootNodes array when re-supplied a fresh array of the same defs', () => {
    const a = item('A')
    const b = item('B')
    const resolver = createMenuTreeResolver()
    resolver.setContent([a, b])
    const first = resolver.rootNodes

    resolver.setContent([a, b])

    expect(resolver.rootNodes).toBe(first)
  })

  it('returns the same children array on graft when nothing changed', () => {
    const child = item('Child')
    const resolver = createMenuTreeResolver()
    resolver.setContent([submenu('Parent', [child])])
    const node = resolver.rootNodes[0]!
    resolver.graft(node, [child])
    const kids = node.children

    resolver.graft(node, [child])

    expect(node.children).toBe(kids)
  })

  it('returns a new array when order changes', () => {
    const a = item('A')
    const b = item('B')
    const resolver = createMenuTreeResolver()
    resolver.setContent([a, b])
    const first = resolver.rootNodes

    resolver.setContent([b, a])

    expect(resolver.rootNodes).not.toBe(first)
    expect(resolver.rootNodes.map((node) => node.def)).toEqual([b, a])
  })

  it('returns a new array when a def is swapped for an equivalent one', () => {
    const resolver = createMenuTreeResolver()
    resolver.setContent([item('A')])
    const first = resolver.rootNodes
    const node = first[0]!

    resolver.setContent([item('A')])

    expect(resolver.rootNodes).not.toBe(first)
    expect(resolver.rootNodes[0]!).toBe(node)
  })

  it('returns a new array when a node is added or removed', () => {
    const a = item('A')
    const b = item('B')
    const resolver = createMenuTreeResolver()
    resolver.setContent([a])
    const first = resolver.rootNodes

    resolver.setContent([a, b])
    const second = resolver.rootNodes
    resolver.setContent([a])

    expect(second).not.toBe(first)
    expect(resolver.rootNodes).not.toBe(second)
  })
})

describe('duplicate detection', () => {
  const duplicateWarnings = (warn: ReturnType<typeof vi.spyOn>) =>
    warn.mock.calls.filter(([message]: unknown[]) =>
      String(message).startsWith('[PopupMenu] Duplicate Resolved ID'),
    )
  const keyWarnings = (warn: ReturnType<typeof vi.spyOn>) =>
    warn.mock.calls.filter(([message]: unknown[]) =>
      String(message).startsWith('[PopupMenu] Duplicate Definition Key'),
    )

  it('warns once for sibling id-less same-value items', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const resolver = createMenuTreeResolver()

    resolver.setContent([
      item('Duplicate'),
      item('Duplicate'),
      item('Duplicate'),
    ])

    expect(duplicateWarnings(warn)).toHaveLength(1)
    warn.mockRestore()
  })

  it('does not re-warn when the same content is re-supplied', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const resolver = createMenuTreeResolver()
    const content = [item('Stable'), item('Stable')]

    resolver.setContent(content)
    resolver.setContent(content)

    expect(duplicateWarnings(warn)).toHaveLength(1)
    warn.mockRestore()
  })

  it('warns for duplicate explicit ids across different branches', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const resolver = createMenuTreeResolver({ idScope: 'menu' })

    resolver.setContent([
      submenu('Branch A', [item('First', 'branch-shared')]),
      submenu('Branch B', [item('Second', 'branch-shared')]),
    ])

    expect(duplicateWarnings(warn)).toHaveLength(1)
    warn.mockRestore()
  })

  it('warns for duplicate identified separators', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const resolver = createMenuTreeResolver()

    resolver.setContent([
      { kind: 'separator', id: 'separator' },
      { kind: 'separator', id: 'separator' },
    ])

    expect(duplicateWarnings(warn)).toHaveLength(1)
    warn.mockRestore()
  })

  it('warns when a group id collides with an item id', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const resolver = createMenuTreeResolver()

    resolver.setContent([
      group('namespace-shared', []),
      item('Row', 'namespace-shared'),
    ])

    expect(duplicateWarnings(warn)).toHaveLength(1)
    warn.mockRestore()
  })

  it('does not warn for a kind change at a stable id', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const resolver = createMenuTreeResolver()

    resolver.setContent([item('Original', 'stable-kind')])
    resolver.setContent([submenu('Replacement', [], 'stable-kind')])

    expect(duplicateWarnings(warn)).toHaveLength(0)
    warn.mockRestore()
  })

  it('does not warn for a two-call trim-then-regraft handoff', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const resolver = createMenuTreeResolver()
    const originalChild = item('Handoff')
    const branch = submenu('Handoff branch', [originalChild])

    resolver.setContent([branch])
    resolver.setContent([submenu('Handoff branch', [])])
    resolver.graft(resolver.rootNodes[0]!, [originalChild])

    expect(duplicateWarnings(warn)).toHaveLength(0)
    warn.mockRestore()
  })

  it('validates Definition Keys at menu scope but not across surfaces', () => {
    const surfaceWarn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const surfaceResolver = createMenuTreeResolver()
    surfaceResolver.setContent([
      submenu('A', [item('Shared')]),
      submenu('B', [item('Shared')]),
    ])
    expect(keyWarnings(surfaceWarn)).toHaveLength(0)
    surfaceWarn.mockRestore()

    const menuWarn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const menuResolver = createMenuTreeResolver({ idScope: 'menu' })
    menuResolver.setContent([
      submenu('A', [item('Shared')]),
      submenu('B', [item('Shared')]),
    ])
    expect(keyWarnings(menuWarn)).toHaveLength(1)
    menuWarn.mockRestore()
  })

  it('warns independently for duplicate keys in distinct equivalent surfaces', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const resolver = createMenuTreeResolver()
    resolver.setContent([
      submenu('A', [item('Shared'), item('Shared')]),
      submenu('B', [item('Shared'), item('Shared')]),
    ])
    expect(keyWarnings(warn)).toHaveLength(2)
    warn.mockRestore()
  })

  it('warns once for empty Definition Keys and empty Resolved IDs', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const resolver = createMenuTreeResolver({ getResolvedId: () => '' })
    resolver.setContent([item('⚙️'), item('⚙️'), item('⚙️')])

    expect(
      warn.mock.calls.filter(([message]) =>
        String(message).startsWith('[PopupMenu] Empty Definition Key'),
      ),
    ).toHaveLength(1)
    expect(
      warn.mock.calls.filter(([message]) =>
        String(message).startsWith('[PopupMenu] Empty Resolved ID'),
      ),
    ).toHaveLength(1)
    expect(duplicateWarnings(warn)).toHaveLength(1)
    warn.mockRestore()
  })

  it('detects custom Resolved ID collisions across structural nodes', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const resolver = createMenuTreeResolver({ getResolvedId: () => 'shared' })
    resolver.setContent([
      group('group', []),
      { kind: 'separator', id: 'separator' },
    ])
    expect(duplicateWarnings(warn)).toHaveLength(1)
    expect(warn.mock.calls.at(-1)?.[0]).toEqual(
      expect.stringContaining('group and separator'),
    )
    warn.mockRestore()
  })

  it('retires active key holders during reconciliation', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const first = item('Shared')
    const second = item('Shared')
    const third = item('Shared')
    const resolver = createMenuTreeResolver({
      getResolvedId: (node) =>
        node.def === first ? 'a' : node.def === second ? 'b' : 'c',
    })
    resolver.setContent([first, second])
    resolver.setContent([second])
    resolver.setContent([second, third])
    expect(keyWarnings(warn)).toHaveLength(1)
    warn.mockRestore()
  })

  it('is silent in production', () => {
    vi.stubEnv('NODE_ENV', 'production')
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const resolver = createMenuTreeResolver({ getResolvedId: () => '' })
    resolver.setContent([item('⚙️'), item('⚙️')])
    expect(warn).not.toHaveBeenCalled()
    warn.mockRestore()
    vi.unstubAllEnvs()
  })
})

describe('getResolvedId seam', () => {
  it('custom seam shapes ids', () => {
    const resolver = createMenuTreeResolver({
      getResolvedId: (node) => node.definitionPath.join('.'),
    })
    resolver.setContent([submenu('Status', [item('Backlog')])])

    expect(resolver.getNodeById('status.backlog')).toBeDefined()
    expect(resolver.getNodeById('status/backlog')).toBeUndefined()
  })

  it('matching agrees with the seam', () => {
    const resolver = createMenuTreeResolver({
      getResolvedId: (node) => `x-${node.definitionPath.join('/')}`,
    })
    resolver.setContent([submenu('Status', [item('Backlog')])])
    const statusNode = resolver.rootNodes[0]!
    const backlogNode = statusNode.children[0]!

    resolver.setContent([submenu('Status', [item('Backlog')])])

    expect(resolver.rootNodes[0]!).toBe(statusNode)
    expect(resolver.rootNodes[0]!.children[0]!).toBe(backlogNode)
    expect(resolver.getNodeById('x-status/backlog')).toBe(backlogNode)
  })

  it('seam receives definitional facts', () => {
    const captures: Array<{
      node: Record<string, unknown>
      hasId: boolean
    }> = []
    const resolver = createMenuTreeResolver({
      getResolvedId: (node) => {
        if (node.parent) {
          captures.push({ node: { ...node }, hasId: 'id' in node })
        }
        return node.definitionPath.join('.')
      },
    })
    resolver.setContent([submenu('Status', [item('Backlog')])])
    const capture = captures[0]!
    const parent = resolver.rootNodes[0]!

    expect(capture.node).toMatchObject({
      def: parent.children[0]!.def,
      definitionKey: 'backlog',
      definitionPath: ['status', 'backlog'],
      parent,
      depth: 1,
      index: 0,
    })
    expect(capture.hasId).toBe(false)
  })

  it('index-dependent seam is stable', () => {
    const resolver = createMenuTreeResolver({
      getResolvedId: (node) => `${node.definitionPath.join('.')}#${node.index}`,
    })
    resolver.setContent([item('First'), item('Second')])
    const before = [...resolver.rootNodes]

    expect(resolver.rootNodes.map((node) => node.id)).toEqual([
      'first#0',
      'second#1',
    ])

    resolver.setContent([item('First'), item('Second')])

    expect(resolver.rootNodes[0]!).toBe(before[0]!)
    expect(resolver.rootNodes[1]!).toBe(before[1]!)
  })
})

describe('lazy branches', () => {
  it("resolves a branch's children when they're first read", () => {
    const { def: child, counter } = counted('Backlog')
    const resolver = createMenuTreeResolver()
    resolver.setContent([submenu('Status', [child]), item('Other')])
    const status = resolver.rootNodes[0]!
    const before = counter.reads

    const children = status.children

    expect(counter.reads).toBeGreaterThan(before)
    expect(children.map((node) => node.def)).toEqual([child])
    expect(children[0]!.id).toBe('status/backlog')
    const resolved = counter.reads
    expect(status.children).toBe(children)
    expect(counter.reads).toBe(resolved)
  })

  it('resolves an unread branch from the defs it has when read', () => {
    const resolver = createMenuTreeResolver()
    resolver.setContent([submenu('Status', [item('Backlog')])])
    const status = resolver.rootNodes[0]!
    const backlog = status.children[0]!

    resolver.setContent([submenu('Status', [item('Backlog')])])
    const latest = item('Backlog')
    resolver.setContent([submenu('Status', [latest, item('Done')])])

    expect(resolver.rootNodes[0]).toBe(status)
    expect(status.children[0]).toBe(backlog)
    expect(backlog.def).toBe(latest)
    expect(status.children.map((node) => node.id)).toEqual([
      'status/backlog',
      'status/done',
    ])
  })

  it("resolves only the branches on an id's path", () => {
    const { def: x, counter: xReads } = counted('X')
    const { def: y, counter: yReads } = counted('Y')
    const resolver = createMenuTreeResolver()
    resolver.setContent([
      submenu('A', [submenu('Inner', [x])]),
      group('g', [submenu('B', [y])]),
    ])
    const before = { x: xReads.reads, y: yReads.reads }

    expect(resolver.getNodeById('a/inner/x')?.def).toBe(x)
    expect(xReads.reads).toBeGreaterThan(before.x)
    expect(yReads.reads).toBe(before.y)
    expect(resolver.getNodeById('b/y')?.def).toBe(y)
    expect(resolver.getNodeById('a/missing')).toBeUndefined()
  })

  it('finds the node for a def under an unread branch', () => {
    const child = item('Child')
    const resolver = createMenuTreeResolver()
    resolver.setContent([submenu('Outer', [submenu('Inner', [child])])])

    const node = resolver.getNodeForDef(child)

    expect(node?.id).toBe('outer/inner/child')
    expect(node?.parent?.parent).toBe(resolver.rootNodes[0])
  })

  it("leaves an unread branch unresolved when it's grafted its own defs", () => {
    const { def: child, counter } = counted('Child')
    const nodes = [child]
    const resolver = createMenuTreeResolver()
    resolver.setContent([submenu('Branch', nodes)])
    const before = counter.reads

    resolver.graft(resolver.rootNodes[0]!, nodes)

    expect(counter.reads).toBe(before)
    expect(resolver.rootNodes[0]!.children[0]!.def).toBe(child)
  })

  it('grafts under a branch that has not resolved yet', () => {
    const backlog = item('Backlog')
    const extra = item('Extra')
    const resolver = createMenuTreeResolver()
    resolver.setContent([submenu('Status', [backlog])])
    const status = resolver.rootNodes[0]!

    resolver.graft(status, [backlog, extra])

    expect(status.children.map((node) => node.def)).toEqual([backlog, extra])
    expect(status.children[1]!.id).toBe('status/extra')
    expect(resolver.getNodeById('status/extra')).toBe(status.children[1])
  })

  it("copies a branch's children when the node is spread", () => {
    const resolver = createMenuTreeResolver()
    resolver.setContent([submenu('Status', [item('Backlog')])])
    const status = resolver.rootNodes[0]!

    const copy = { ...status }

    expect(Object.keys(status)).toContain('children')
    expect(copy.children).toBe(status.children)
    expect(copy.children[0]!.def.kind).toBe('item')
  })

  it('warns about duplicates in an unread branch without resolving it', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { def: first, counter } = counted('Shared')
    const resolver = createMenuTreeResolver()

    resolver.setContent([submenu('A', [first, item('Shared')])])
    const before = counter.reads

    expect(
      warn.mock.calls.filter(([message]) =>
        String(message).startsWith('[PopupMenu] Duplicate Definition Key'),
      ),
    ).toHaveLength(1)
    expect(
      warn.mock.calls.filter(([message]) =>
        String(message).startsWith(
          '[PopupMenu] Duplicate Resolved ID "a/shared"',
        ),
      ),
    ).toHaveLength(1)
    void resolver.rootNodes[0]!.children
    expect(counter.reads).toBeGreaterThan(before)
    warn.mockRestore()
  })

  it.each([
    [
      'a custom getResolvedId',
      {
        getResolvedId: (node: { definitionPath: string[] }) =>
          node.definitionPath.join('.'),
      },
    ],
    ['menu-scoped ids', { idScope: 'menu' as const }],
  ])('resolves the whole tree eagerly with %s', (_, options) => {
    const { def: child, counter } = counted('Backlog')
    const resolver = createMenuTreeResolver(options)
    resolver.setContent([submenu('Status', [child])])
    const before = counter.reads

    expect(resolver.rootNodes[0]!.children[0]!.def).toBe(child)
    expect(counter.reads).toBe(before)
  })

  it('gives every node the id `defaultGetResolvedId` gives it', () => {
    const content = [
      submenu('⚙️', [item('X'), submenu('Deep / er', [item('100%')])]),
      group('g', [submenu('Né', [group('inner', [item('Y')])])]),
      item('Top', 'Top ID!'),
    ]
    const resolver = createMenuTreeResolver()
    resolver.setContent(content)
    const ids = (
      nodes: readonly { id: string; children: readonly unknown[] }[],
    ): unknown[] =>
      nodes.map((node) => [node.id, ids(node.children as typeof nodes)])

    expect(ids(resolver.rootNodes)).toEqual(
      ids(resolveNodeDefs(content, null, [], defaultGetResolvedId)),
    )

    const eager = resolveNodeDefs(content, null, [], defaultGetResolvedId)
    const deepest = eager[0]!.children[1]!.children[0]!
    const fresh = createMenuTreeResolver()
    fresh.setContent(content)
    expect(fresh.getNodeById(deepest.id)?.def).toBe(deepest.def)
  })

  it('looks up a def no node has without resolving a branch, in one pass', () => {
    const counters: { reads: number }[] = []
    const build = () =>
      Array.from({ length: 1000 }, (_, b) =>
        submenu(
          `B${b}`,
          Array.from({ length: 20 }, (_, l) => {
            const { def, counter } = counted(`L${b}-${l}`)
            counters.push(counter)
            return def
          }),
        ),
      )
    const reads = () => counters.reduce((sum, { reads }) => sum + reads, 0)
    const resolver = createMenuTreeResolver()
    resolver.setContent(build())
    const fresh = build()
    const before = reads()

    let misses = 0
    const lookUp = (defs: readonly NodeDef[]) => {
      for (const def of defs) {
        if (!resolver.getNodeForDef(def)) misses += 1
        lookUp((def as { nodes?: NodeDef[] }).nodes ?? [])
      }
    }
    lookUp(fresh)

    expect(misses).toBe(1000 * 21)
    expect(reads()).toBe(before)
  })

  it("resolves only the branches on a def's way when it's under unread ones", () => {
    const leaf = item('Leaf')
    const { def: other, counter } = counted('Other')
    const resolver = createMenuTreeResolver()
    resolver.setContent([
      submenu('A', [submenu('B', [leaf])]),
      submenu('C', [other]),
    ])
    const before = counter.reads

    expect(resolver.getNodeForDef(leaf)?.id).toBe('a/b/leaf')
    expect(resolver.getNodeForDef(leaf)?.id).toBe('a/b/leaf')
    expect(counter.reads).toBe(before)
    expect(resolver.getNodeForDef(other)?.id).toBe('c/other')
  })

  it("checks again only the grafted surface's rows in development", () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { def: elsewhere, counter } = counted('Elsewhere')
    const first = item('Row')
    const resolver = createMenuTreeResolver()
    resolver.setContent([submenu('A', [first]), submenu('B', [elsewhere])])
    const before = counter.reads
    const a = resolver.rootNodes[0]!

    resolver.graft(a, [first, item('Late')])
    resolver.graft(a, [first, item('Row')])
    resolver.graft(a, [first, item('Late')])
    resolver.graft(a, [first, item('Row')])

    expect(counter.reads).toBe(before)
    expect(
      warn.mock.calls.filter(([message]) =>
        String(message).startsWith(
          '[PopupMenu] Duplicate Definition Key "row" in surface "a"',
        ),
      ),
    ).toHaveLength(1)
    expect(
      warn.mock.calls.filter(([message]) =>
        String(message).startsWith('[PopupMenu] Duplicate Resolved ID "a/row"'),
      ),
    ).toHaveLength(1)
    warn.mockRestore()
  })

  it("finds a row grafted under a branch whose ancestor's defs changed", () => {
    const leaf = item('Leaf')
    const loaded = item('Loaded')
    const inner = submenu('Inner', [leaf])
    const resolver = createMenuTreeResolver()
    resolver.setContent([submenu('Outer', [inner])])
    const innerNode = resolver.rootNodes[0]!.children[0]!
    resolver.graft(innerNode, [leaf, loaded])

    resolver.setContent([submenu('Outer', [inner])])

    expect(resolver.getNodeForDef(loaded)?.id).toBe('outer/inner/loaded')
    expect(resolver.getNodeForDef(loaded)?.parent).toBe(innerNode)
  })

  it("doesn't warn when a branch's loaded rows are withdrawn and it comes back", () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const x = item('X')
    const branch = {
      kind: 'submenu',
      value: 'S',
      nodes: [x],
      asyncNodes: {},
      render: () => null,
    } as unknown as NodeDef
    const resolver = createMenuTreeResolver()
    resolver.setContent([branch, item('A')])
    const node = resolver.rootNodes[0]!
    void node.children
    resolver.setContent([branch, item('B')])
    resolver.graft(node, [x, item('Loaded')])
    // Filtered out, its loader's rows withdrawn from the node that left, and
    // back again.
    resolver.setContent([item('B')])
    resolver.graft(node, [x])
    resolver.setContent([branch, item('B')])

    expect(warn).not.toHaveBeenCalled()
    warn.mockRestore()
  })

  it("doesn't warn when a graft lands under a branch checked from its parent's defs", () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const x = item('X')
    const y = item('Y')
    const inner = submenu('B', [x, y])
    const outer = submenu('A', [inner])
    const resolver = createMenuTreeResolver()
    resolver.setContent([outer])
    void resolver.rootNodes[0]!.children
    resolver.setContent([outer, item('Other')])
    resolver.setContent([submenu('A', [inner]), item('Other 2')])
    const innerNode = resolver.rootNodes[0]!.children[0]!

    resolver.graft(innerNode, [x, y, item('Loaded')])
    resolver.graft(innerNode, [x, y])
    resolver.setContent([submenu('A', [inner])])

    expect(warn).not.toHaveBeenCalled()
    warn.mockRestore()
  })
})
