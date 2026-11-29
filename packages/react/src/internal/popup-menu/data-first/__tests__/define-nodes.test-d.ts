// Type-level tests, checked by `bun run type-check` (the `.test-d.ts` suffix
// keeps this file in packages/react's tsconfig). `defineNodes` checks each
// node against the def of its own kind: each `@ts-expect-error` below sits on
// the field its kind doesn't have, and fails the type check if that field
// stops being an error. Each data-first member namespace exports this same
// function (`define-nodes.test.ts`).
import type * as React from 'react'
import { expectTypeOf } from 'vitest'
import { defineNodes } from '../define-nodes.js'
import type {
  DataSurfaceProps,
  ItemRenderParams,
  LinkItemRenderParams,
  LoaderComponentProps,
  NodeDef,
  SubpageContentRenderParams,
} from '../types.js'

const render = () => null
declare const Loader: React.ComponentType<LoaderComponentProps>
declare const cond: boolean

// ----------------------------------------------------------------------------
// A field its kind doesn't have, per kind
// ----------------------------------------------------------------------------

defineNodes([
  {
    kind: 'item',
    value: 'Copy',
    render,
    // @ts-expect-error `href` is a link item's
    href: '/copy',
  },
])

defineNodes([
  {
    kind: 'link-item',
    value: 'Docs',
    href: '/docs',
    render,
    // @ts-expect-error `nodes` is a tree item's
    nodes: [],
  },
])

defineNodes([
  {
    kind: 'tree-item',
    value: 'src',
    render,
    // @ts-expect-error a tree item has no `shortcut`
    shortcut: 's',
  },
])

defineNodes([
  {
    kind: 'radio-group',
    id: 'size',
    nodes: [
      {
        kind: 'radio-item',
        value: 'small',
        render,
        // @ts-expect-error `checked` is a checkbox item's
        checked: true,
      },
    ],
  },
])

defineNodes([
  {
    kind: 'checkbox-item',
    value: 'bold',
    render,
    // @ts-expect-error a checkbox item has `onCheckedChange`, not `onSelect`
    onSelect: () => {},
  },
])

defineNodes([
  {
    kind: 'submenu',
    value: 'More',
    render,
    // @ts-expect-error `renderTrigger` is a subpage's
    renderTrigger: render,
  },
])

defineNodes([
  {
    kind: 'subpage',
    value: 'Assign',
    renderTrigger: render,
    renderContent: render,
    // @ts-expect-error a subpage renders with `renderTrigger` and `renderContent`
    render,
  },
])

defineNodes([
  {
    kind: 'separator',
    id: 'separator',
    // @ts-expect-error a separator has no `value`
    value: 'separator',
  },
])

defineNodes([
  {
    kind: 'group',
    id: 'actions',
    nodes: [],
    // @ts-expect-error a group has no `value`
    value: 'actions',
  },
])

defineNodes([
  {
    kind: 'radio-group',
    id: 'size',
    nodes: [],
    // @ts-expect-error a radio group has `onValueChange`, not `onCheckedChange`
    onCheckedChange: () => {},
  },
])

defineNodes([
  {
    kind: 'checkbox-group',
    id: 'styles',
    value: [],
    nodes: [],
    // @ts-expect-error a checkbox group has `value`, not `checked`
    checked: true,
  },
])

// A branch's loader, against the config of its own `type`
defineNodes([
  {
    kind: 'submenu',
    value: 'Recent',
    render,
    asyncNodes: {
      type: 'static',
      Loader,
      // @ts-expect-error `minQueryLength` is a query loader's
      minQueryLength: 2,
    },
  },
])

// A kind that doesn't exist, and a missing required field
defineNodes([
  {
    // @ts-expect-error no `itemz` kind
    kind: 'itemz',
    value: 'Copy',
    render,
  },
])
// @ts-expect-error an item needs `render`
defineNodes([{ kind: 'item', value: 'Copy' }])

// ----------------------------------------------------------------------------
// Nested containers
// ----------------------------------------------------------------------------

defineNodes([
  {
    kind: 'subpage',
    value: 'Settings',
    renderTrigger: render,
    renderContent: render,
    nodes: [
      {
        kind: 'submenu',
        value: 'Theme',
        render,
        nodes: [
          {
            kind: 'group',
            id: 'modes',
            nodes: [
              {
                kind: 'separator',
                id: 'divider',
                // @ts-expect-error a separator has no `value`
                value: 'divider',
              },
            ],
          },
        ],
      },
    ],
  },
])

defineNodes([
  {
    kind: 'tree-item',
    value: 'src',
    render,
    nodes: [
      {
        kind: 'item',
        value: 'index.ts',
        render,
        // @ts-expect-error `href` is a link item's
        href: '/src/index.ts',
      },
    ],
  },
])

defineNodes([
  {
    kind: 'checkbox-group',
    id: 'styles',
    value: [],
    nodes: [
      {
        // @ts-expect-error a checkbox group holds checkbox items only
        kind: 'radio-item',
        value: 'bold',
        render,
      },
    ],
  },
])

// ----------------------------------------------------------------------------
// Optional and placeholder paths
// ----------------------------------------------------------------------------

// A query loader's `placeholderNodes`
defineNodes([
  {
    kind: 'submenu',
    value: 'People',
    render,
    asyncNodes: {
      type: 'query',
      Loader,
      placeholderNodes: [
        {
          kind: 'item',
          value: 'Loading',
          render,
          // @ts-expect-error `href` is a link item's
          href: '/',
        },
      ],
    },
  },
])

// `nodes` that may be `undefined`
defineNodes([
  {
    kind: 'submenu',
    value: 'More',
    render,
    // @ts-expect-error `href` is a link item's, in `nodes` set or not
    nodes: cond
      ? [{ kind: 'item', value: 'Copy', render, href: '/' }]
      : undefined,
  },
])

// `asyncNodes` that may be `undefined`
defineNodes([
  {
    kind: 'submenu',
    value: 'Recent',
    render,
    // @ts-expect-error `minQueryLength` is a query loader's, set or not
    asyncNodes: cond
      ? { type: 'static', Loader, minQueryLength: 2 }
      : undefined,
  },
])

// ----------------------------------------------------------------------------
// Two kinds from one expression (a ternary, a `.map()`)
// ----------------------------------------------------------------------------

// TypeScript adds `href?: undefined` to the item: that's no extra field
const mixed = defineNodes([
  cond
    ? {
        kind: 'item',
        value: 'Copy',
        render: (params) => {
          expectTypeOf(params).toEqualTypeOf<ItemRenderParams>()
          return null
        },
      }
    : { kind: 'link-item', value: 'Docs', href: '/docs', render },
])
expectTypeOf(mixed).toExtend<NodeDef[]>()
defineNodes(
  ['Copy', 'Docs'].map((value) =>
    value === 'Copy'
      ? {
          kind: 'item' as const,
          value,
          render: ({ props }: ItemRenderParams) => props.id,
        }
      : {
          kind: 'link-item' as const,
          value,
          href: '/docs',
          render: ({ props }: LinkItemRenderParams) => props.id,
        },
  ),
)

// A real extra field still fails
defineNodes([
  // @ts-expect-error an item has no `nodes`
  cond
    ? { kind: 'item', value: 'Copy', render, nodes: [] }
    : { kind: 'link-item', value: 'Docs', href: '/docs', render },
])
defineNodes(
  // @ts-expect-error a mapped item with a tree item's `nodes`
  ['Copy', 'Docs'].map((value) =>
    value === 'Copy'
      ? { kind: 'item' as const, value, render, nodes: [] }
      : { kind: 'link-item' as const, value, href: '/docs', render },
  ),
)
// …and one a conditional spread may set (`string | undefined`)
defineNodes([
  // @ts-expect-error `href` is a link item's, set or not
  {
    kind: 'item',
    value: 'Copy',
    render,
    ...(cond ? { href: '/copy' } : {}),
  },
])

// ----------------------------------------------------------------------------
// A correct tree
// ----------------------------------------------------------------------------

const nodes = defineNodes([
  {
    kind: 'item',
    id: 'copy',
    value: 'Copy',
    render: (params) => {
      expectTypeOf(params).toEqualTypeOf<ItemRenderParams>()
      return null
    },
  },
  { kind: 'separator', id: 'separator' },
  {
    kind: 'group',
    id: 'more',
    label: 'More',
    nodes: [
      { kind: 'link-item', value: 'Docs', href: '/docs', render },
      {
        kind: 'subpage',
        value: 'Assign',
        asyncNodes: { type: 'query', Loader, minQueryLength: 1 },
        renderTrigger: render,
        renderContent: (params) => {
          expectTypeOf(params).toEqualTypeOf<SubpageContentRenderParams>()
          return null
        },
      },
    ],
  },
  {
    kind: 'radio-group',
    id: 'size',
    value: 'small',
    nodes: [{ kind: 'radio-item', value: 'small', render }],
  },
  {
    kind: 'checkbox-group',
    id: 'styles',
    value: ['bold'],
    nodes: [{ kind: 'checkbox-item', value: 'bold', render }],
  },
])

// Its literal types are kept
expectTypeOf(nodes[0].id).toEqualTypeOf<'copy'>()
expectTypeOf(nodes[0].value).toEqualTypeOf<'Copy'>()
expectTypeOf(nodes[1].kind).toEqualTypeOf<'separator'>()
expectTypeOf(nodes[2].nodes[0].href).toEqualTypeOf<'/docs'>()

// It's `content`, and nests in another def's `nodes`
expectTypeOf(nodes).toExtend<NonNullable<DataSurfaceProps['content']>>()
expectTypeOf(nodes).toExtend<NodeDef[]>()
defineNodes([{ kind: 'group', id: 'outer', nodes }])

// Defs typed as the union already, and defs a `.map()` builds
declare const wide: NodeDef[]
expectTypeOf(defineNodes(wide)).toEqualTypeOf<NodeDef[]>()
const mapped = defineNodes(
  ['Copy', 'Paste'].map((value) => ({ kind: 'item' as const, value, render })),
)
expectTypeOf(mapped).toEqualTypeOf<
  { kind: 'item'; value: string; render: () => null }[]
>()
defineNodes(
  // @ts-expect-error a mapped item with a link item's `href`
  ['Copy', 'Paste'].map((value) => ({
    kind: 'item' as const,
    value,
    render,
    href: '/',
  })),
)

// The result is a literal tuple: annotate it `NodeDef[]` when the array
// changes later
const growing: NodeDef[] = defineNodes([{ kind: 'separator', id: 'first' }])
growing.push({ kind: 'separator', id: 'second' })
const fixed = defineNodes([{ kind: 'separator', id: 'first' }])
// @ts-expect-error a literal tuple takes no more nodes
fixed.push({ kind: 'separator', id: 'second' })
