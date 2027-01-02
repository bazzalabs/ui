import { readFileSync } from 'node:fs'
import { join } from 'node:path'

export const content = join(process.cwd(), 'content')

/** Text without the frontmatter of its file. */
export const bodyOf = (file: string) =>
  readFileSync(join(content, file), 'utf8').replace(/^---\n[\s\S]*?\n---\n/, '')
