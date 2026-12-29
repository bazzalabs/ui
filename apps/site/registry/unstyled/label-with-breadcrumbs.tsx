import type { BreadcrumbNode } from '@bazza-ui/react/dropdown-menu'
import { ChevronRightIcon } from 'lucide-react'
import * as React from 'react'
import styles from './index.module.css'

/** A row's label, after the menus it is in when a search found it in a submenu. */
export function LabelWithBreadcrumbs({
  label,
  breadcrumbs = [],
}: {
  label: React.ReactNode
  breadcrumbs?: BreadcrumbNode[]
}) {
  return (
    <span className={styles.Label}>
      {breadcrumbs.map((menu) => (
        <React.Fragment key={menu.id ?? menu.value}>
          <span className={styles.LabelPath}>{menu.value}</span>
          <ChevronRightIcon />
        </React.Fragment>
      ))}
      <span className={styles.LabelText}>{label}</span>
    </span>
  )
}
