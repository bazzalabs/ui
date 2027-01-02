import Link from 'next/link'
import type { ReactNode } from 'react'
import { ThemeSwitch } from './theme-switch'

/** Where the page is, and what a reader can do with it. */
export const Topbar = ({
  parent,
  title,
  children,
}: {
  /** What the page is part of. */
  parent?: { readonly title: string; readonly url: string }
  title: string
  children?: ReactNode
}) => (
  <header className="topbar">
    <p className="breadcrumb">
      {parent && (
        <>
          <Link className="breadcrumb-link" href={parent.url}>
            {parent.title}
          </Link>
          <span aria-hidden="true">/</span>
        </>
      )}
      <span>{title}</span>
    </p>
    <div className="bar-actions">
      {children}
      <ThemeSwitch />
    </div>
  </header>
)
