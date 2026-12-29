import { Fragment, type ReactNode } from 'react'
import { ThemeSwitch } from './theme-switch'

/** Where the page is, and what a reader can do with it. */
export const Topbar = ({
  trail,
  children,
}: {
  trail: readonly string[]
  children?: ReactNode
}) => (
  <header className="topbar">
    <p className="breadcrumb">
      {[...new Set(trail)].map((step, index) => (
        <Fragment key={step}>
          {index > 0 && <span aria-hidden="true">/</span>}
          <span>{step}</span>
        </Fragment>
      ))}
    </p>
    <div className="bar-actions">
      {children}
      <ThemeSwitch />
    </div>
  </header>
)
