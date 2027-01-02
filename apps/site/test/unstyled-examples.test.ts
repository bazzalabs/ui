import { globSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import { menus } from '../lib/menus'
import { unstyleExamples } from '../scripts/unstyle-examples'

const examples = join(import.meta.dirname, '../registry/examples/unstyled')

test('the unstyled examples of the menus say what the styled ones do. If not, run `bun run docs:examples`', () => {
  const written = globSync(`{${menus.join(',')}}/*/*`, { cwd: examples })
  const generated = unstyleExamples()
  expect(written.toSorted()).toEqual([...generated.keys()].toSorted())
  for (const [path, text] of generated)
    expect(readFileSync(join(examples, path), 'utf8'), path).toBe(text)
})
