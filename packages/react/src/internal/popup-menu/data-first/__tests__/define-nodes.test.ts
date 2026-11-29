import { describe, expect, it } from 'vitest'
import { Combobox } from '../../../../combobox/index.js'
import { CommandMenu } from '../../../../command-menu/index.js'
import { ContextMenu } from '../../../../context-menu/index.js'
import { DropdownMenu } from '../../../../dropdown-menu/index.js'
import { SuggestionMenu } from '../../../../suggestion-menu/index.js'
import { defineNodes } from '../define-nodes.js'

// The type checks are in `define-nodes.test-d.ts`; at runtime `defineNodes`
// is the identity.
describe('defineNodes', () => {
  it('returns its argument as it is', () => {
    const nodes = [
      { kind: 'item' as const, value: 'Copy', render: () => null },
      { kind: 'separator' as const, id: 'separator' },
    ]

    expect(defineNodes(nodes)).toBe(nodes)
    expect(nodes).toEqual([
      { kind: 'item', value: 'Copy', render: expect.any(Function) },
      { kind: 'separator', id: 'separator' },
    ])
  })

  it('is the same function on each data-first member namespace', () => {
    for (const member of [
      DropdownMenu,
      ContextMenu,
      CommandMenu,
      SuggestionMenu,
      Combobox,
    ]) {
      expect(member.defineNodes).toBe(defineNodes)
    }
  })
})
