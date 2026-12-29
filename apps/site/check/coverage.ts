import { type Menu, menus, namespaceOf } from '../lib/menus'
import type { Api } from './api'
import type { CheckedPage } from './page'
import type { PageProblem } from './samples'

/** What pages leave to the API reference, and why. */
export interface NotTaught {
  readonly reason: string
  readonly names: readonly string[]
}

/**
 * Checks that everything the packages export is explained by a page, waiting in
 * `uncovered`, or left to the API reference. `stale` are the entries of those
 * two lists that have to go.
 */
export function checkCoverage(
  pages: ReadonlyMap<string, CheckedPage>,
  api: Api,
  uncovered: readonly string[],
  notTaught: readonly NotTaught[],
) {
  /** A name as code has it, `DropdownMenu.Item`, or short, `Item`, for each of the menus. */
  const idsOf = (name: string, of: readonly Menu[]) => {
    const names = [name, ...of.map((menu) => `${namespaceOf(menu)}.${name}`)]
    return names.flatMap((name) => api.get(name) ?? [])
  }
  const problems: PageProblem[] = []
  const covered = new Set<string>()
  for (const [page, { meta, covers, code }] of pages)
    for (const { line, name } of covers) {
      const report = (message: string) =>
        problems.push({ page, line, rule: 'covers', message })
      const ids = idsOf(name, meta?.menus ?? [])
      for (const id of ids) covered.add(id)
      const [word = '', owner] = name.split('.').toReversed()
      // The part a prop is of. A part's own name says enough without its menu's.
      const part =
        /^[a-z]/.test(word) &&
        /^[A-Z]/.test(owner ?? '') &&
        !menus.some((menu) => namespaceOf(menu) === owner)
          ? owner
          : undefined
      // `person.id` in a sample says nothing about a prop called `id`, as `Item.id` does.
      const written = part
        ? `(?:(?<!\\.)|(?<=\\b[A-Z]\\w*\\.))\\b${word}\\b`
        : `\\b${word}\\b`
      if (ids.length === 0)
        report(
          `Nothing exports ${name}. Name it as code does, or name its menus: \`menus: [dropdown-menu]\` with \`covers: [Item.keywords]\``,
        )
      else if (!new RegExp(written).test(code))
        report(
          `The page never writes \`${word}\` as code. Explain it, or take it out of covers`,
        )
      else if (part && !new RegExp(`\\b${part}\\b`).test(code))
        report(
          `The page never writes \`${part}\`, which ${word} belongs to. Say so, or take it out of covers`,
        )
    }

  const waiting = new Set(uncovered)
  const left = notTaught.flatMap(({ names }) =>
    names.map((name) => ({ name, ids: idsOf(name, menus) })),
  )
  const reference = new Set(left.flatMap(({ ids }) => ids))
  const ids = new Set(api.values())
  return {
    problems,
    /** What nothing accounts for. */
    missing: [...ids].filter(
      (id) => !covered.has(id) && !waiting.has(id) && !reference.has(id),
    ),
    stale: {
      uncovered: uncovered.filter(
        (id) => !ids.has(id) || covered.has(id) || reference.has(id),
      ),
      notTaught: left
        .filter(
          ({ ids }) => ids.length === 0 || ids.every((id) => covered.has(id)),
        )
        .map(({ name }) => name),
    },
  }
}
