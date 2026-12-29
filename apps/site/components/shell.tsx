'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { type ReactNode, useEffect, useId, useRef, useState } from 'react'
import { menus } from '@/lib/menus'
import { Brand } from './brand'
import { Icon, type IconName } from './icons'
import { MenuIcon } from './menu-icons'

/** The icon beside a page in the sidebar, by the page's name in `nav.ts`. A menu has its own, and a reference page that of its subject. */
const icons: Readonly<Record<string, IconName>> = {
  introduction: 'book',
  'getting-started': 'steps',
  feedback: 'message',
  'video-player': 'video',
}

export interface SidebarPage {
  readonly name: string
  readonly title: string
  /** One address, or one for each tier. */
  readonly urls: readonly string[]
  readonly isPrivate: boolean
  /** The pages under it, which show while it or one of them is open. */
  readonly under: readonly SidebarPage[]
}

interface Section {
  readonly title: string
  readonly pages: readonly SidebarPage[]
  readonly links: readonly { readonly title: string; readonly url: string }[]
}

interface ShellProps {
  readonly sections: readonly Section[]
  /** The id of `main`, which the skip link names. */
  readonly content: string
  readonly children: ReactNode
}

function PageIcon({ name: page }: { name: string }) {
  const name = page.replace('reference/', '')
  const menu = menus.find((menu) => menu === name)
  return menu ? (
    <MenuIcon menu={menu} size={16} />
  ) : (
    <Icon name={icons[name] ?? 'file'} />
  )
}

/** A page's link, to the tier the reader is in when it has that one. */
function PageLink({
  page: { name, title, urls, isPrivate, under },
  isUnder = false,
  onClick,
}: {
  page: SidebarPage
  isUnder?: boolean
  onClick: () => void
}) {
  const pathname = usePathname()
  const [, , tier] = pathname.split('/')
  const url = urls.find((url) => url.startsWith(`/docs/${tier}/`)) ?? urls[0]
  const isOpen = [...urls, ...under.flatMap((page) => page.urls)].includes(
    pathname,
  )
  return (
    <li>
      <Link
        className="sidebar-link"
        href={url ?? ''}
        aria-current={urls.includes(pathname) ? 'page' : undefined}
        data-under={isUnder || undefined}
        onClick={onClick}
      >
        {!isUnder && <PageIcon name={name} />}
        {title}{' '}
        {isPrivate && (
          <>
            <Icon name="lock" className="sidebar-lock" />
            <span className="sr-only">(private)</span>
          </>
        )}
      </Link>
      {isOpen && under.length > 0 && (
        <ul className="sidebar-pages">
          {under.map((page) => (
            <PageLink key={page.name} page={page} isUnder onClick={onClick} />
          ))}
        </ul>
      )}
    </li>
  )
}

/** The sidebar and the page. On a phone the sidebar is a menu over the page. */
export function Shell({ sections, content, children }: ShellProps) {
  const pathname = usePathname()
  const list = useId()
  const scroller = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const closeMenu = () => setOpen(false)
  // Bring the open page's link into view when it's further down the list.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `pathname` decides which link is current.
  useEffect(() => {
    const box = scroller.current
    const link = box?.querySelector<HTMLElement>('[aria-current]')
    if (!box || !link) return
    const list = box.getBoundingClientRect()
    const { top, bottom } = link.getBoundingClientRect()
    if (top < list.top || bottom > list.bottom - 80)
      box.scrollTop += top - list.top - list.height / 2
  }, [pathname])
  useEffect(() => {
    if (!open) return
    const close = () => setOpen(false)
    const onKey = ({ key }: KeyboardEvent) => {
      if (key !== 'Escape') return
      close()
      // The focused link is about to be hidden.
      button.current?.focus()
    }
    const wide = matchMedia('(min-width: 60rem)')
    document.documentElement.classList.add('menu-open')
    addEventListener('keydown', onKey)
    wide.addEventListener('change', close)
    return () => {
      document.documentElement.classList.remove('menu-open')
      removeEventListener('keydown', onKey)
      wide.removeEventListener('change', close)
    }
  }, [open])
  return (
    <>
      <nav className="sidebar" aria-label="Docs">
        <div className="sidebar-head">
          <Brand onClick={closeMenu} />
          <button
            type="button"
            className="menu-button"
            ref={button}
            aria-label="Menu"
            aria-expanded={open}
            aria-controls={list}
            onClick={() => setOpen(!open)}
          >
            <span className="menu-line" />
            <span className="menu-line" />
          </button>
        </div>
        <div className="sidebar-list" ref={scroller} id={list} data-open={open}>
          {sections.map(({ title, pages, links }) => (
            <section key={title} className="sidebar-group">
              <h2 className="sidebar-title">{title}</h2>
              <ul className="sidebar-pages">
                {pages.map((page) => (
                  <PageLink key={page.name} page={page} onClick={closeMenu} />
                ))}
                {links.map(({ title, url }) => (
                  <li key={url}>
                    <Link
                      className="sidebar-link"
                      href={url}
                      aria-current={
                        pathname.startsWith(url.replace(/[^/]*$/, ''))
                          ? 'page'
                          : undefined
                      }
                      onClick={closeMenu}
                    >
                      <Icon name="clock" />
                      {title}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </nav>
      <main className="main" id={content} inert={open} tabIndex={-1}>
        {children}
      </main>
    </>
  )
}
