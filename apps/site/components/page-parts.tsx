import { asMarkdown } from 'fumadocs-core/server'
import type { MDXComponents } from 'mdx/types'
import type { ComponentProps } from 'react'
import type { pageComponents } from '@/lib/page-format'
import { Example } from './example'
import { HomeCard, HomeCards, HomeMenus } from './home'
import { Styled, Unstyled } from './look'
import { MenuLayers } from './menu-layers'
import { Tab, Tabs } from './page-tabs'
import { prose } from './prose'

/**
 * What a page can use: its text, and our components. A component that calls
 * `asMarkdown()` also has a form for the page's markdown. `<Install>` is no
 * component: `remarkLooks` writes what it stands for.
 */
export const pageParts = {
  ...prose,
  Example,
  HomeCard,
  HomeCards,
  HomeMenus,
  MenuLayers: ({ children }: ComponentProps<typeof MenuLayers>) =>
    asMarkdown() ? children : <MenuLayers>{children}</MenuLayers>,
  Styled,
  Tab,
  Tabs,
  Unstyled,
} satisfies Record<
  Exclude<(typeof pageComponents)[number], 'Install'>,
  MDXComponents[string]
>
