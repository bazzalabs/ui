import {
  type RehypeCodeOptions,
  rehypeCodeDefaultOptions,
} from 'fumadocs-core/mdx-plugins'
import { applyMdxPreset } from 'fumadocs-mdx/config'
import type { Code, Root } from 'mdast'
import type {
  MdxJsxAttributeValueExpression,
  MdxJsxFlowElement,
} from 'mdast-util-mdx-jsx'
import { visit } from 'unist-util-visit'
import { IN_BOTH_LOOKS, importInBothLooks } from './code-lines'
import { fillVariables } from './config'
import type { Tier } from './page-format'
import { remarkLooks } from './remark-looks'

const remarkVariables = () => (tree: Root) => {
  visit(tree, 'code', (node: Code) => {
    node.value = fillVariables(node.value)
  })
}

const onlyFor: Readonly<Record<string, Tier>> = {
  ComponentOnly: 'components',
  PrimitiveOnly: 'primitives',
}

/** The expression `props.tier === '<tier>'`, as MDX needs it: its text, and that text parsed. */
const isTier = (tier: Tier): MdxJsxAttributeValueExpression => ({
  type: 'mdxJsxAttributeValueExpression',
  value: `props.tier === '${tier}'`,
  data: {
    estree: {
      type: 'Program',
      sourceType: 'module',
      body: [
        {
          type: 'ExpressionStatement',
          expression: {
            type: 'BinaryExpression',
            operator: '===',
            left: {
              type: 'MemberExpression',
              object: { type: 'Identifier', name: 'props' },
              property: { type: 'Identifier', name: 'tier' },
              computed: false,
              optional: false,
            },
            right: { type: 'Literal', value: tier },
          },
        },
      ],
    },
  },
})

/**
 * Makes `<ComponentOnly>` and `<PrimitiveOnly>` branches on the page's `tier`,
 * which the page's text, outline and markdown all follow.
 */
const remarkTiers = () => (tree: Root) => {
  visit(tree, 'mdxJsxFlowElement', (node: MdxJsxFlowElement) => {
    const tier = node.name && onlyFor[node.name]
    if (!tier) return
    node.name = 'show'
    node.attributes = [
      { type: 'mdxJsxAttribute', name: 'when', value: isTier(tier) },
    ]
  })
}

type Transformer = NonNullable<RehypeCodeOptions['transformers']>[number]

/** Marks the lines a code block names after its language, as in ` ```ts {2, 6-11} `. */
const namedLines: Transformer = {
  name: 'named-lines',
  line(node, line) {
    const lines = /\{([\d\s,-]+)\}/.exec(this.options.meta?.__raw ?? '')?.[1]
    const named = lines?.split(',').some((range) => {
      const [from = 0, to = from] = range.split('-').map(Number)
      return line >= from && line <= to
    })
    if (named) this.addClassToHast(node, 'highlighted')
  },
}

/** Shows the import of each look, where `remarkLooks` left its mark. */
const lookLines: Transformer = {
  name: 'look-lines',
  code(node) {
    if (this.options.meta?.__raw?.includes(IN_BOTH_LOOKS))
      importInBothLooks(node)
  },
}

/** How every page and changelog entry is compiled. */
export const mdxOptions = applyMdxPreset({
  remarkPlugins: (preset) => [
    remarkTiers,
    remarkLooks,
    remarkVariables,
    ...preset,
  ],
  remarkNpmOptions: { persist: { id: 'package-manager' } },
  rehypeCodeOptions: {
    transformers: [
      ...(rehypeCodeDefaultOptions.transformers ?? []),
      namedLines,
      lookLines,
    ],
  },
})
