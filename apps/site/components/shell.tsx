'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  type ReactNode,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { Brand } from './brand'
import { Icon, type IconName } from './icons'
import { Search } from './search'
import { SidebarTree, type TreeHeading, treeSettles } from './sidebar-tree'

export interface SidebarPage {
  readonly name: string
  readonly title: string
  readonly url: string
  /** The address of the tab beside it. */
  readonly tab?: string
  /** What unfolds while that tab is open instead. */
  readonly tabHeadings?: readonly TreeHeading[]
  readonly icon?: IconName
  /** What unfolds under it while it's open. */
  readonly headings: readonly TreeHeading[]
  readonly isPrivate: boolean
  /** The sidebar it opens in place of this one. Its own page is in there. */
  readonly groups?: readonly SidebarGroup[]
}

export interface SidebarGroup {
  /** None for the first list of a component, which is under the component's name. */
  readonly title?: string
  readonly pages: readonly SidebarPage[]
  readonly links: readonly { readonly title: string; readonly url: string }[]
}

interface ShellProps {
  readonly groups: readonly SidebarGroup[]
  /** The id of `main`, which the skip link names. */
  readonly content: string
  readonly children: ReactNode
}

function PageLink({
  page: { title, url, tab, headings, tabHeadings = [], isPrivate },
  onClick,
}: {
  page: SidebarPage
  onClick: () => void
}) {
  const pathname = usePathname()
  return (
    <li>
      <Link
        className="sidebar-link hit-area"
        href={url}
        aria-current={[url, tab].includes(pathname) ? 'page' : undefined}
        onClick={onClick}
      >
        {title}{' '}
        {isPrivate && (
          <>
            <Icon name="lock" className="sidebar-lock" />
            <span className="sr-only">(private)</span>
          </>
        )}
      </Link>
      {headings.length > 0 && (
        <SidebarTree headings={headings} isOpen={pathname === url} />
      )}
      {tabHeadings.length > 0 && (
        <SidebarTree headings={tabHeadings} isOpen={pathname === tab} />
      )}
    </li>
  )
}

const urlsIn = (pages: readonly SidebarPage[]): (string | undefined)[] =>
  pages.flatMap(({ url, tab, groups = [] }) => [
    url,
    tab,
    ...groups.flatMap(({ pages }) => urlsIn(pages)),
  ])

/**
 * Which sidebar shows: the first, or that of the page it's opened from. It
 * follows the open page, but you can go back to the first one from anywhere.
 */
function useLayers(groups: readonly SidebarGroup[]) {
  const pathname = usePathname()
  const layers = groups.flatMap(({ pages }) =>
    pages.filter(({ groups }) => groups),
  )
  const home = layers.find((page) => urlsIn([page]).includes(pathname))
  const [asked, setAsked] = useState<{ layer?: string; from: string }>()
  // Once another page opens, it's that page's again.
  if (asked && asked.from !== pathname) setAsked(undefined)
  const shown = asked ? asked.layer : home?.name
  const box = useRef<HTMLElement>(null)
  const last = useRef(shown)
  const wasAsked = useRef(false)
  useEffect(() => {
    const from = last.current
    last.current = shown
    if (from === shown || !wasAsked.current) return
    wasAsked.current = false
    // What had the focus is in the sidebar that went.
    box.current
      ?.querySelector<HTMLElement>(
        shown
          ? '[data-layer="shown"] .sidebar-back'
          : `[data-opens="${from ?? ''}"]`,
      )
      ?.focus({ preventScroll: true })
  }, [shown])
  const show = (layer?: string) => {
    wasAsked.current = true
    setAsked({ layer, from: pathname })
  }
  return { layers, home: home?.name, shown, show, box }
}

/** A line that opens a sidebar of its own. */
function LayerLink({
  page: { name, title, icon, url },
  isInside,
  onOpen,
}: {
  page: SidebarPage
  isInside: boolean
  onOpen: () => void
}) {
  return (
    <li>
      <Link
        className="sidebar-link hit-area"
        href={url}
        aria-current={isInside ? 'true' : undefined}
        data-opens={name}
        onClick={(event) => {
          if (event.metaKey || event.ctrlKey || event.shiftKey) return
          // You're reading one of its pages, so only its sidebar has to come back.
          if (isInside) event.preventDefault()
          onOpen()
        }}
      >
        {icon && <Icon name={icon} />}
        {title}
        <Icon name="chevron" className="sidebar-next" />
      </Link>
    </li>
  )
}

/** The sidebar and the page. On a phone the sidebar is a menu over the page. */
export function Shell({ groups, content, children }: ShellProps) {
  const pathname = usePathname()
  const list = useId()
  const scroller = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const closeMenu = () => setOpen(false)
  const { layers, home, shown, show, box } = useLayers(groups)
  // biome-ignore lint/correctness/useExhaustiveDependencies: `pathname` decides which link is current.
  useLayoutEffect(() => {
    const link = scroller.current?.querySelector<HTMLElement>(
      '.sidebar-link[aria-current]',
    )
    if (scroller.current && link) return treeSettles(scroller.current, link)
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
  const listOf = (groups: readonly SidebarGroup[]) =>
    groups.map(({ title, pages, links }) => (
      <section key={title ?? ''} className="sidebar-group">
        {title && <h2 className="sidebar-title">{title}</h2>}
        <ul className="sidebar-pages">
          {pages.map((page) =>
            page.groups ? (
              <LayerLink
                key={page.name}
                page={page}
                isInside={page.name === home}
                onOpen={() => show(page.name)}
              />
            ) : (
              <PageLink key={page.name} page={page} onClick={closeMenu} />
            ),
          )}
          {links.map(({ title, url }) => (
            <li key={url}>
              <Link
                className="sidebar-link hit-area"
                href={url}
                aria-current={
                  pathname.startsWith(url.replace(/[^/]*$/, ''))
                    ? 'page'
                    : undefined
                }
                onClick={closeMenu}
              >
                {title}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    ))
  return (
    <>
      <nav className="sidebar" aria-label="Docs" ref={box}>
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
        <Search onPick={closeMenu} />
        <div className="sidebar-layers" id={list}>
          <div
            className="sidebar-list"
            ref={shown ? undefined : scroller}
            data-open={open}
            data-layer={shown ? 'ahead' : 'shown'}
            inert={shown !== undefined}
          >
            {listOf(groups)}
          </div>
          {layers.map(({ name, title, icon, groups = [] }) => (
            <div
              key={name}
              className="sidebar-list"
              ref={shown === name ? scroller : undefined}
              data-open={open}
              data-layer={shown === name ? 'shown' : 'behind'}
              inert={shown !== name}
            >
              <button
                type="button"
                className="sidebar-link sidebar-back hit-area"
                aria-label={`Back from ${title} to all docs`}
                onClick={() => show()}
              >
                <Icon name="chevron" />
                All docs
              </button>
              <h2 className="sidebar-layer">
                {icon && <Icon name={icon} />}
                {title}
              </h2>
              {listOf(groups)}
            </div>
          ))}
        </div>
      </nav>
      <main className="main" id={content} inert={open} tabIndex={-1}>
        {children}
      </main>
    </>
  )
}
