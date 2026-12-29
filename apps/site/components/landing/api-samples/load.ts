import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { highlight } from '../highlight'

/** Each sample's HTML. */
export type ApiSamples = { components: string; data: string }

/** From the app's root, which is where Next runs. */
const DIRECTORY = 'components/landing/api-samples'

/** Lets lines break before a closing tag, and tells each one how far it's set in, so what wraps lines up under it. */
const wrapLines = (html: string) =>
  html
    .replaceAll('&#x3C;/', '<wbr>&#x3C;/')
    .replace(
      /<span class="line">(<span[^>]*>)?( *)/g,
      (all, _, indent: string) =>
        all.replace(
          'class="line"',
          `class="line" style="--indent:${indent.length + 2}ch"`,
        ),
    )

const load = async (name: keyof ApiSamples) => {
  const file = path.join(process.cwd(), DIRECTORY, `${name}.txt`)
  const code = (await readFile(file, 'utf8')).trimEnd()
  return wrapLines(await highlight(code, 'tsx'))
}

/** The two code samples of the Two APIs card. */
export async function loadApiSamples(): Promise<ApiSamples> {
  const [components, data] = await Promise.all([
    load('components'),
    load('data'),
  ])
  return { components, data }
}
