import { compile as compileMdx, run } from '@mdx-js/mdx'
import { remarkLLMs } from 'fumadocs-core/mdx-plugins/remark-llms'
import { asMarkdown, jsxComponents } from 'fumadocs-core/server'
import type { TOCItemType } from 'fumadocs-core/toc'
import type { Root } from 'mdast'
import type { MDXComponents, MDXContent } from 'mdx/types'
import { notFound } from 'next/navigation'
import type { ComponentType } from 'react'
import * as runtime from 'react/jsx-runtime'
import { tellGuide } from './guides'
import { mdxOptions } from './mdx-options'
import type { Menu } from './menus'
import type { Page } from './source'

interface Content {
  readonly body: MDXContent
  readonly toc: readonly TOCItemType[]
}

interface Compiled extends Content {
  /** What `renderToMarkdown` takes. */
  readonly markdown: ComponentType<{ components: MDXComponents }>
}

/** What `remarkLLMs` imports. Code that runs here can't import, so `run` passes them in. */
const passedIn = { asMarkdown, jsxComponents }

const passIn = () => (tree: Root) => {
  for (const node of tree.children) {
    if (node.type !== 'mdxjsEsm') continue
    const program = node.data?.estree
    if (!program) continue
    program.body = program.body.map((statement) => {
      if (
        statement.type !== 'ImportDeclaration' ||
        statement.source.value !== 'fumadocs-core/server'
      )
        return statement
      return {
        type: 'VariableDeclaration',
        kind: 'const',
        declarations: [
          {
            type: 'VariableDeclarator',
            id: {
              type: 'ObjectPattern',
              properties: statement.specifiers.flatMap((specifier) =>
                specifier.type === 'ImportSpecifier'
                  ? {
                      type: 'Property' as const,
                      kind: 'init' as const,
                      key: specifier.imported,
                      value: specifier.local,
                      computed: false,
                      method: false as const,
                      shorthand: false,
                    }
                  : [],
              ),
            },
            init: {
              type: 'MemberExpression',
              object: { type: 'Identifier', name: 'arguments' },
              property: { type: 'Literal', value: 0 },
              computed: true,
              optional: false,
            },
          },
        ],
      }
    }) as typeof program.body
  }
}

const compiled = new Map<string, Promise<Compiled>>()

/** Compiles a page as the build does the others. A server keeps what it has compiled. */
export function compile(text: string, kind: string): Promise<Compiled> {
  const kept = compiled.get(text)
  if (kept) return kept
  const compiling = (async () => {
    const { remarkPlugins, ...options } = await mdxOptions()
    const code = await compileMdx(
      { value: text, data: { frontmatter: { kind } } },
      {
        ...options,
        outputFormat: 'function-body',
        // As `includeProcessedMarkdown` does for the other pages.
        remarkPlugins: [
          ...(remarkPlugins ?? []),
          [remarkLLMs, { headingIds: false, output: 'function' }],
          passIn,
        ],
      },
    )
    const {
      default: body,
      toc,
      _markdown,
    } = await run(code, { ...runtime, ...passedIn })
    return {
      body,
      toc: toc as Compiled['toc'],
      markdown: _markdown as Compiled['markdown'],
    }
  })()
  compiled.set(text, compiling)
  return compiling
}

/** What a page says, and its outline. A guide says it for one menu. */
export async function contentOf(
  { name, content }: Page,
  menu?: Menu,
): Promise<Content> {
  // The reference has a route of its own.
  if (content.kind === 'reference') notFound()
  const guide = tellGuide(name, menu)
  return guide ? compile(guide.text, content.kind) : content.load()
}
