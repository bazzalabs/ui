import { embedSource } from 'fumadocs-core/mdx-plugins/stringifier'
import type { PhrasingContent, Root, RootContent } from 'mdast'
import type { MdxJsxFlowElement, MdxJsxTextElement } from 'mdast-util-mdx-jsx'
import type { Processor } from 'unified'
import { visit } from 'unist-util-visit'
import { IN_BOTH_LOOKS } from './code-lines'
import { type Menu, menus, namespaceOf, styledFile, toUnstyled } from './menus'

/** What `<Install menu="…" />` stands for, on the page and in its markdown. */
function installing(menu: Menu) {
  const styled = `import { ${namespaceOf(menu)} } from '@/${styledFile(menu)}'`
  return `<Styled>

Add the styled menu to your project. It goes in \`${styledFile(menu)}.tsx\`, and it's yours to change:

\`\`\`npm
npx shadcn@latest add {{REGISTRY_URL}}/r/${menu}
\`\`\`

Then import it:

\`\`\`tsx
${styled}
\`\`\`

</Styled>

<Unstyled>

Add the package to your project:

\`\`\`npm
npm install @bazza-ui/react{{RELEASE_CHANNEL}}
\`\`\`

Then import the menu:

\`\`\`tsx
${toUnstyled(styled)}
\`\`\`

</Unstyled>`
}

const isPhrasing = (node: RootContent): node is PhrasingContent =>
  /^(?:text|inlineCode|strong|emphasis|link|break|mdxJsxTextElement)$/.test(
    node.type,
  )

const isForOneLook = ({ name }: MdxJsxFlowElement | MdxJsxTextElement) =>
  name === 'Styled' || name === 'Unstyled'

/** Writes out what a page says apart for each look: its imports, `<Install>`, `<Styled>` and `<Unstyled>`. */
export function remarkLooks(this: Processor) {
  return (tree: Root, file: Parameters<typeof embedSource>[0]) => {
    const { frontmatter } = file.data as { frontmatter?: { kind?: string } }
    if (!frontmatter?.kind) return
    visit(tree, (node, index, parent) => {
      if (node.type === 'code' && toUnstyled(node.value) !== node.value)
        node.meta = `${node.meta ?? ''} ${IN_BOTH_LOOKS}`
      if (node.type === 'mdxJsxTextElement' && isForOneLook(node))
        node.attributes.push({ type: 'mdxJsxAttribute', name: 'inline' })
      if (node.type !== 'mdxJsxFlowElement') return
      // Written on a single line, it has words without a paragraph around them.
      const words = (node.children as RootContent[]).filter(isPhrasing)
      if (isForOneLook(node) && words.length === node.children.length)
        node.children = [{ type: 'paragraph', children: words }]
      if (node.name !== 'Install' || !parent || index === undefined) return
      const [attribute] = node.attributes
      const menu = menus.find((menu) => menu === attribute?.value)
      if (!menu)
        throw new Error(`<Install menu="${attribute?.value}" /> names no menu`)
      const source = installing(menu)
      const { children } = this.parse(source) as Root
      embedSource(file, node, source, children)
      parent.children.splice(index, 1, ...children)
      // Its imports are each for one look already.
      return index + children.length
    })
  }
}
