import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export const menuNames = {
  'dropdown-menu': 'Dropdown Menu',
  'command-menu': 'Command Menu',
  'suggestion-menu': 'Suggestion Menu',
  select: 'Select',
  'context-menu': 'Context Menu',
  combobox: 'Combobox',
} as const
export type Menu = keyof typeof menuNames
export const menus = Object.keys(menuNames) as Menu[]

/** Drawn for 16, 20 and 24px. */
const drawings: Record<Menu, ReactNode> = {
  'dropdown-menu': (
    <>
      <path d="M3 3h8" />
      <rect x="3" y="8" width="18" height="14" rx="2" />
      <path d="M7 13h10" />
      <path d="M7 17h6" />
    </>
  ),
  'command-menu': (
    <>
      <rect x="2" y="3" width="20" height="18" rx="2" />
      <circle cx="9" cy="10" r="3" />
      <path d="m14 15-2.88-2.88" />
      <path d="M16 8h2" />
    </>
  ),
  'suggestion-menu': (
    <>
      <path d="m3 11 5-9" />
      <path d="M12 7h7a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2v-4" />
      <path d="M12 12h5" />
      <path d="M11 16h6" />
    </>
  ),
  select: (
    <>
      <path d="M3 3h8" />
      <rect x="3" y="8" width="18" height="14" rx="2" />
      <path d="m8 15 3 3 5-5" />
    </>
  ),
  'context-menu': (
    <>
      <path d="M6.939 3.976L9.712 5.085A1 1 0 0 1 9.722 6.938L7.75 7.75L6.938 9.722A1 1 0 0 1 5.085 9.712L2.867 4.166A1 1 0 0 1 4.166 2.867Z" />
      <path d="M16 7h3a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2v-3" />
      <path d="M12 12h5" />
      <path d="M11 16h6" />
    </>
  ),
  combobox: (
    <>
      <path d="M3 3h1a2 2 0 0 1 2 2V19a2 2 0 0 1-2 2h-1" />
      <path d="M9 3h-1a2 2 0 0 0-2 2" />
      <path d="M6 19a2 2 0 0 0 2 2h1" />
      <path d="M13 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6" />
      <path d="m12 11 2.5 2.5 2.5-2.5" />
    </>
  ),
}

export const MenuIcon = ({
  menu,
  size,
  className,
}: {
  menu: Menu
  size: 16 | 20
  className?: string
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={cn('inline-block shrink-0', className)}
    aria-hidden="true"
  >
    {drawings[menu]}
  </svg>
)
