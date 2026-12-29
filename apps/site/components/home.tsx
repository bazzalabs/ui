import { asMarkdown } from 'fumadocs-core/server'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { type Menu, menuNames } from '@/lib/menus'
import { Icon, type IconName } from './icons'
import { MenuIcon } from './menu-icons'

/** What each menu is for, in a line, in the sidebar's order. */
const uses: readonly (readonly [Menu, string])[] = [
  ['dropdown-menu', 'Actions behind a button'],
  ['context-menu', 'Actions on a right-click'],
  ['command-menu', 'Run anything in your app'],
  ['suggestion-menu', 'Suggestions as you type “@” or “/”'],
  ['select', 'Pick from a list'],
  ['combobox', 'Type to find a value'],
]

export const HomeCards = ({ children }: { children: ReactNode }) =>
  asMarkdown() ? children : <div className="home-cards">{children}</div>

/** A component of bazza/ui, on the first page of the docs. */
export function HomeCard({
  title,
  url,
  icon,
  children,
}: {
  title: string
  /** Its first page. */
  url: string
  icon: IconName
  children: ReactNode
}) {
  if (asMarkdown())
    return (
      <>
        <h2>
          <a href={url}>{title}</a>
        </h2>
        {children}
      </>
    )
  return (
    <section className="home-card">
      <h2 className="home-title">
        <Link className="home-link" href={url}>
          <Icon name={icon} />
          {title}
          <Icon name="chevron" />
        </Link>
      </h2>
      {children}
    </section>
  )
}

/** The six menus, each with what it's for. */
export function HomeMenus() {
  const links = uses.map(([menu, use]) => ({
    menu,
    use,
    title: menuNames[menu],
    url: `/docs/${menu}`,
  }))
  if (asMarkdown())
    return (
      <ul>
        {links.map(({ title, url, use }) => (
          <li key={url}>
            <a href={url}>{title}</a>: {use}
          </li>
        ))}
      </ul>
    )
  return (
    <ul className="home-menus">
      {links.map(({ menu, use, title, url }) => (
        <li key={menu}>
          <Link className="home-menu" href={url}>
            <MenuIcon menu={menu} size={20} />
            <span>
              <span className="home-name">{title}</span>
              <span className="home-use">{use}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}
