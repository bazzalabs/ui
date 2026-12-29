'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { type ReactNode, useEffect, useId, useRef, useState } from 'react'
import { Brand } from './brand'
import { Icon, type IconName } from './icons'

/** The icon beside a page in the sidebar, by the page's name in `nav.ts`. */
const icons: Readonly<Record<string, IconName>> = {
  introduction: 'book',
  'getting-started': 'steps',
}

interface Section {
  readonly title: string
  readonly pages: readonly {
    readonly name: string
    readonly url: string
    readonly title: string
  }[]
}

interface ShellProps {
  readonly sections: readonly Section[]
  /** The id of `main`, which the skip link names. */
  readonly content: string
  readonly children: ReactNode
}

/** The sidebar and the page. On a phone the sidebar is a menu over the page. */
export function Shell({ sections, content, children }: ShellProps) {
  const pathname = usePathname()
  const list = useId()
  const scroller = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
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
          <Brand onClick={() => setOpen(false)} />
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
          {sections.map(({ title, pages }) => (
            <section key={title} className="sidebar-group">
              <h2 className="sidebar-title">{title}</h2>
              <ul className="sidebar-pages">
                {pages.map(({ name, url, title }) => (
                  <li key={name}>
                    <Link
                      className="sidebar-link"
                      href={url}
                      aria-current={url === pathname ? 'page' : undefined}
                      onClick={() => setOpen(false)}
                    >
                      <Icon name={icons[name] ?? 'file'} />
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
