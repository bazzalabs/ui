import {
  type RehypeCodeOptions,
  rehypeCodeDefaultOptions,
} from 'fumadocs-core/mdx-plugins'
import { applyMdxPreset } from 'fumadocs-mdx/config'
import type { Code, Root } from 'mdast'
import { visit } from 'unist-util-visit'
import { IN_BOTH_LOOKS, importInBothLooks } from './code-lines'
import { fillVariables } from './config'
import { remarkLooks } from './remark-looks'

const remarkVariables = () => (tree: Root) => {
  visit(tree, 'code', (node: Code) => {
    node.value = fillVariables(node.value)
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
  remarkPlugins: (preset) => [remarkLooks, remarkVariables, ...preset],
  remarkNpmOptions: { persist: { id: 'package-manager' } },
  rehypeCodeOptions: {
    transformers: [
      ...(rehypeCodeDefaultOptions.transformers ?? []),
      namedLines,
      lookLines,
    ],
  },
})
