import { codeNames, entries, type Reference } from '../lib/reference'

/** Every name of something a page can explain, with the one it's listed under: a function may have two. */
export type Api = ReadonlyMap<string, string>

export const apiOf = (reference: Reference): Api =>
  new Map(
    entries.flatMap((page) => {
      const entry = reference[page.name]
      return entry
        ? codeNames(page, entry).map(({ name, listed }) => [name, listed])
        : []
    }),
  )
