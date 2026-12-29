import { readFile } from 'node:fs/promises'
import { createHighlights } from 'fumadocs-core/highlight/highlights'
import { asMarkdown } from 'fumadocs-core/server'
import { toHtml } from 'hast-util-to-html'
import { Fragment, type ReactNode } from 'react'
import { readFocus } from '@/lib/code-lines'
import type { Tier } from '@/lib/page-format'
import { getExampleEntry } from '@/registry/__index__'
import { ExampleView } from './old-example-view'
import { CodeBlock } from './prose'

/** An example's files, with the imports a reader has once they installed the component. */
const readFiles = (paths: readonly string[]) =>
  Promise.all(
    paths.map(async (path) => ({
      name: path.slice(path.lastIndexOf('/') + 1),
      // Read while the page is built, so the files needn't ship with the server.
      source: readFocus(
        await readFile(/* turbopackIgnore: true */ path, 'utf8'),
      )
        .code.replaceAll('@/registry/ui/', '@/components/ui/')
        .replaceAll('@/registry/examples/', '@/components/examples/')
        .trimEnd(),
    })),
  )

const highlights = createHighlights()

/** Highlighted as one string: as elements, an example's code is several times the size of its page. */
async function highlight(source: string, lang: string) {
  await highlights.loadLanguage(lang)
  return toHtml(highlights.codeToHast(source, { lang, structure: 'inline' }))
}

export interface ExampleProps {
  /** `<component>-<example>`, as in `registry/__index__.tsx`. */
  readonly name: string
  /** The page's tier, whose version of the example shows when it has its own. */
  readonly tier?: Tier
  /** The part of the code that matters, shown until a reader opens the rest. */
  readonly children?: ReactNode
}

/** A live example with its code under it. */
export async function Example({ name, tier, children }: ExampleProps) {
  const isMarkdown = asMarkdown()
  const example = getExampleEntry(name, tier)
  if (!example) throw new Error(`registry/__index__.tsx has no "${name}"`)
  const files = await readFiles(example.files)
  if (isMarkdown)
    return files.map(({ name, source }) => (
      <Fragment key={name}>
        {files.length > 1 && (
          <p>
            <code>{name}</code>
          </p>
        )}
        <pre data-lang={name.slice(name.lastIndexOf('.') + 1)}>{source}</pre>
      </Fragment>
    ))
  return (
    <ExampleView
      name={name}
      tier={tier}
      brief={children}
      files={
        await Promise.all(
          files.map(async ({ name: file, source }) => ({
            name: file,
            code: (
              <CodeBlock title={files.length > 1 ? undefined : file}>
                <code
                  className="md-code"
                  // biome-ignore lint/security/noDangerouslySetInnerHtml: our own source, highlighted
                  dangerouslySetInnerHTML={{
                    __html: await highlight(
                      source,
                      file.slice(file.lastIndexOf('.') + 1),
                    ),
                  }}
                />
              </CodeBlock>
            ),
          })),
        )
      }
    />
  )
}
