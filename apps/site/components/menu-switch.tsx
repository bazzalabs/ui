'use client'

import { Select } from '@bazza-ui/react/select'
import { usePathname, useRouter } from 'next/navigation'
import {
  createContext,
  type ReactNode,
  startTransition,
  use,
  useEffect,
  useOptimistic,
  useRef,
  useTransition,
} from 'react'
import {
  asMenu,
  inSidebar,
  MENU,
  MENU_COOKIE,
  REMEMBERED,
} from '@/lib/chosen-menu'
import { type Menu, menuNames } from '@/lib/menus'
import { Icon } from './icons'
import { useKeepPlace } from './keep-place'

const name = 'Component this page is about'

const keep = (menu: Menu) => {
  // biome-ignore lint/suspicious/noDocumentCookie: Firefox and Safari got `cookieStore` only lately
  document.cookie = `${MENU_COOKIE}=${menu}; path=/; max-age=${REMEMBERED}`
}

const kept = () =>
  asMenu(
    document.cookie
      .split('; ')
      .find((cookie) => cookie.startsWith(`${MENU_COOKIE}=`))
      ?.split('=')[1],
  )

/** The menu whose headings the sidebar has. */
const InSidebar = createContext<Menu | undefined>(undefined)

export const SidebarFor = ({
  menu,
  children,
}: {
  menu?: Menu
  children: ReactNode
}) => <InSidebar value={menu}>{children}</InSidebar>

/** Makes the guides follow the menu whose own page you're on. */
export function FollowMenu({ menu }: { menu: Menu }) {
  const router = useRouter()
  const sidebar = use(InSidebar)
  const asked = useRef(false)
  useEffect(() => {
    keep(menu)
    if (sidebar === menu || asked.current) return
    asked.current = true
    startTransition(() => router.refresh())
  }, [menu, sidebar, router])
  return null
}

/**
 * Chooses the menu a guide is about. `shown` is the one it's about now, which
 * isn't the one you chose when that has nothing of this.
 */
export function MenuSwitch({
  shown,
  chosen,
  offered,
}: {
  shown: Menu
  chosen?: Menu
  offered: readonly Menu[]
}) {
  const router = useRouter()
  const path = usePathname()
  const [, start] = useTransition()
  const [value, show] = useOptimistic(shown)
  const leave = useKeepPlace(shown, path)
  const sidebar = use(InSidebar)
  const asked = useRef<Menu>(undefined)

  // The sidebar stays from the page before, and a page you go back to can be
  // from before you chose another menu. Asks once, in case nothing is kept.
  useEffect(() => {
    const now = asMenu(new URLSearchParams(location.search).get(MENU)) ?? kept()
    if (!now || asked.current === now) return
    if (now === chosen && chosen === sidebar) return
    asked.current = now
    start(() => router.refresh())
  }, [chosen, sidebar, router])

  const change = (menu: Menu) => {
    leave()
    keep(menu)
    asked.current = undefined
    const url = new URL(location.href)
    url.searchParams.set(MENU, menu)
    history.replaceState(null, '', url)
    start(() => {
      show(menu)
      router.refresh()
    })
  }

  return (
    <Select.Root
      value={value}
      items={inSidebar.map((menu) => ({
        value: menu,
        label: menuNames[menu],
      }))}
      modal={false}
    >
      <Select.Trigger className="bar-button menu-switch" aria-label={name}>
        <Select.Value />
        <Icon name="chevron" />
      </Select.Trigger>
      <Select.Portal className="site">
        <Select.Positioner
          className="menu-switch-place"
          // The bar stays at the top as the page scrolls.
          positionMethod="fixed"
          align="end"
          sideOffset={8}
          alignItemWithTrigger={false}
        >
          <Select.Popup className="menu-switch-popup" aria-label={name}>
            <Select.Surface autoHighlightFirst="selected">
              <Select.List className="menu-switch-list" label={name}>
                {inSidebar.map((menu) => (
                  <Select.Item
                    key={menu}
                    value={menu}
                    className="menu-switch-item"
                    disabled={!offered.includes(menu)}
                    // `onValueChange` skips the menu that's shown, which you
                    // may not have chosen yet.
                    onSelect={() => {
                      if (menu !== value || menu !== (chosen ?? shown))
                        change(menu)
                    }}
                  >
                    <Select.ItemLabel />
                    {offered.includes(menu) ? (
                      <Select.ItemIndicator>
                        <Icon name="check" />
                      </Select.ItemIndicator>
                    ) : (
                      <span className="menu-switch-none">
                        Doesn't have this
                      </span>
                    )}
                  </Select.Item>
                ))}
              </Select.List>
            </Select.Surface>
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  )
}
