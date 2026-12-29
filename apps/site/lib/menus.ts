export const menuNames = {
  'dropdown-menu': 'Dropdown Menu',
  'command-menu': 'Command Menu',
  'suggestion-menu': 'Suggestion Menu',
  select: 'Select',
  'context-menu': 'Context Menu',
  combobox: 'Combobox',
} as const
export type Menu = keyof typeof menuNames
export const menus = Object.keys(menuNames) as [Menu, ...Menu[]]

/** What a menu's parts are under in code: `DropdownMenu`. */
export const namespaceOf = (menu: Menu) => menuNames[menu].replace(' ', '')

/** The two forms a menu comes in: a styled file you own, and the package under it. */
export const looks = ['styled', 'unstyled'] as const
export type Look = (typeof looks)[number]

/** Where `shadcn add` puts a menu's styled file in the reader's app. The one place that knows. */
export const styledFile = (menu: Menu) => `components/ui/${menu}-preview`

/** Turns the import of a styled menu into that of the unstyled one, wherever code has it. */
export function toUnstyled(code: string): string {
  return menus.reduce(
    (text, menu) =>
      text.replaceAll(
        new RegExp(`(['"])@/${styledFile(menu)}\\1`, 'g'),
        `$1@bazza-ui/react/${menu}$1`,
      ),
    code,
  )
}
