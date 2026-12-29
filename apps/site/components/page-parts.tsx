import type { MDXComponents } from 'mdx/types'
import type { pageComponents } from '@/lib/page-format'
import { Example } from './example'
import { Styled, Unstyled } from './look'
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
  Styled,
  Tab,
  Tabs,
  Unstyled,
} satisfies Record<
  Exclude<(typeof pageComponents)[number], 'Install'>,
  MDXComponents[string]
>
