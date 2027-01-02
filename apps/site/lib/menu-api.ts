import { type Menu, menus, namespaceOf } from './menus'
import { codeNames } from './reference'
import { placesOn, referencePage } from './reference-data'

/** Everything a menu has, by the name code has for it: `DropdownMenu.Item.keywords`. */
const names = new Map(
  menus.map((menu) => {
    const page = referencePage(menu)
    return [
      menu,
      new Set(
        page
          ? [
              ...codeNames(page, page.entry).map(({ name }) => name),
              ...placesOn(page).keys(),
            ]
          : [],
      ),
    ]
  }),
)

/** Props that go to a part's element, so every part that has one takes them. */
const isNative = (prop: string) =>
  /^(?:aria-|data-|on[A-Z])|^(?:key|ref|id|tabIndex|placeholder|href|children)$/.test(
    prop,
  )

/** Whether a menu has a part, a prop or a function: `Item.keywords`, `commandScore`. */
export function has(menu: Menu, name: string): boolean {
  const known = names.get(menu)
  const full = `${namespaceOf(menu)}.${name}`
  if (known?.has(full) || known?.has(name)) return true
  const [part = '', prop] = name.split('.')
  const section = referencePage(menu)?.entry.parts.find(
    (section) => section.name === part,
  )
  if (!prop || !section?.part) return false
  // A callback of ours is in the data. One that isn't goes to the element.
  const isOurs =
    /^on[A-Z]/.test(prop) &&
    menus.some((other) =>
      names.get(other)?.has(`${namespaceOf(other)}.${name}`),
    )
  return (
    section.part.shared.includes(prop) ||
    (section.part.native && !isOurs && isNative(prop))
  )
}
