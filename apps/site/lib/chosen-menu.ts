import type { Menu } from './menus'

/** The choice's name in an address, `?menu=select`. */
export const MENU = 'menu'
/** Where a browser keeps it. Has a prefix, since every port of a host shares its cookies. */
export const MENU_COOKIE = 'docs-menu'
/** How long it does, in seconds: a year. */
export const REMEMBERED = 60 * 60 * 24 * 365

/** The menus in the order of the sidebar. Without a choice, a guide is about the first. */
export const inSidebar: readonly Menu[] = [
  'dropdown-menu',
  'context-menu',
  'command-menu',
  'suggestion-menu',
  'select',
  'combobox',
]

export const asMenu = (value: string | null | undefined): Menu | undefined =>
  inSidebar.find((menu) => menu === value)

/** A guide's address, for one menu. */
export const urlFor = (url: string, menu: Menu, anchor = '') =>
  `${url}?${MENU}=${menu}${anchor && `#${anchor}`}`
