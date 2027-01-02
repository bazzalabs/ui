import { cookies } from 'next/headers'
import { cache } from 'react'
import { asMenu, MENU_COOKIE } from './chosen-menu'

/**
 * The menu the guides are told for: the one the reader chose, or whose own page
 * they opened last. `proxy.ts` puts one that an address asks for in the cookie first.
 */
export const chosenMenu = cache(async () =>
  asMenu((await cookies()).get(MENU_COOKIE)?.value),
)
