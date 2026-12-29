/** Writes `.types/reference.json`, which the API reference is made of: `bun run docs:type-gen`. */

import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { compile } from '../check/project'
import {
  formatted,
  readReference,
  referenceFile,
  referenceSource,
} from '../check/reference'

const file = resolve(import.meta.dirname, '../.types/reference.json')
const reference = await formatted(
  compile(new Map([[referenceFile, referenceSource]]), readReference),
)
writeFileSync(file, `${JSON.stringify(reference, null, 2)}\n`)
console.log(`Wrote ${file}`)
