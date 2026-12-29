import { existsSync, globSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import {
  byHand,
  generatedFolders,
  unstyleExamples,
} from '../scripts/unstyle-examples'

const examples = join(import.meta.dirname, '../registry/examples')

test('the unstyled examples say what the styled ones do. If not, run `bun run docs:examples`', () => {
  const written = new Map(
    generatedFolders().flatMap((folder) =>
      globSync('*', { cwd: join(examples, 'unstyled', folder) }).map(
        (file): [string, string] => [
          `${folder}/${file}`,
          readFileSync(join(examples, 'unstyled', folder, file), 'utf8'),
        ],
      ),
    ),
  )
  const generated = unstyleExamples()
  expect([...written.keys()].toSorted()).toEqual(
    [...generated.keys()].toSorted(),
  )
  for (const [path, text] of generated)
    expect(written.get(path), path).toBe(text)
})

test.each(Object.keys(byHand))('%s is written by hand', (name) => {
  expect(existsSync(join(examples, 'styled', name, 'index.tsx'))).toBe(true)
  expect(existsSync(join(examples, 'unstyled', name, 'index.tsx'))).toBe(true)
})
