import { searchIndex } from '@/lib/search-index'

export const dynamic = 'force-static'

/** What the search looks through. The browser gets it once, when someone first opens the search. */
export const GET = async () => Response.json(await searchIndex())
