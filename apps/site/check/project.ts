import { existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { API, type Project } from 'typescript/unstable/sync'
import { type Menu, menus, styledFile } from '../lib/menus'

const site = resolve(import.meta.dirname, '..')
const packages = resolve(site, '../../packages')

/** Where the files we make up are. The folder doesn't exist: the compiler is told what it holds. */
export const MADE_UP = join(site, '.docs-check')

const styledSource = (menu: Menu) => join(site, `registry/ui/${menu}/index.tsx`)
export const hasStyledFile = (menu: Menu) => existsSync(styledSource(menu))

/** The packages as this repo has them, unbuilt, and installed components where an app has them. */
const paths = {
  '@bazza-ui/react/*': [join(packages, 'react/src/*/index.ts')],
  '@bazza-ui/filters': [join(packages, 'filters/src/index.ts')],
  '@bazza-ui/filters/tanstack-table': [
    join(packages, 'filters/src/integrations/tanstack-table/index.ts'),
  ],
  ...Object.fromEntries(
    menus.map((menu) => [`@/${styledFile(menu)}`, [styledSource(menu)]]),
  ),
  '@/components/ui/filter': [join(site, 'registry/ui/filter/index.ts')],
  '@/components/ui/filter/*': [join(site, 'registry/ui/filter/*')],
  '@/*': [join(site, '*')],
}

/** Compiles files that aren't on disk, each named by its path in `MADE_UP`, and hands the project to `read`. */
export function compile<Result>(
  files: ReadonlyMap<string, string>,
  read: (project: Project) => Result,
): Result {
  const config = join(MADE_UP, 'tsconfig.json')
  const texts = new Map(
    [...files].map(([name, text]) => [join(MADE_UP, name), text]),
  )
  texts.set(
    config,
    JSON.stringify({
      extends: '@bazza-ui/typescript-config/nextjs.json',
      files: [...texts.keys()],
      compilerOptions: {
        jsx: 'react-jsx',
        types: ['node'],
        noUncheckedIndexedAccess: false,
        paths,
      },
    }),
  )
  const folders = new Set<string>()
  for (const file of texts.keys())
    for (let at = dirname(file); at.startsWith(MADE_UP); at = dirname(at))
      folders.add(at)
  const ours = (path: string) => path.startsWith(MADE_UP)

  const api = new API({
    cwd: site,
    fs: {
      readFile: (path) => (ours(path) ? (texts.get(path) ?? null) : undefined),
      fileExists: (path) => (ours(path) ? texts.has(path) : undefined),
      directoryExists: (path) => (ours(path) ? folders.has(path) : undefined),
      realpath: (path) => (ours(path) ? path : undefined),
    },
  })
  try {
    const project = api
      .updateSnapshot({ openProjects: [config] })
      .getProject(config)
    if (!project) throw new Error(`The compiler didn't open ${config}`)
    return read(project)
  } finally {
    api.close()
  }
}
