import type { MDXComponents } from 'mdx/types'
import type { PageMeta, pageComponents, Tier } from '@/lib/page-format'
import { Example } from './example'
import { Styled, Unstyled } from './look'
import { oldPageParts } from './old-page-parts'
import { Tab, Tabs } from './page-tabs'
import { prose } from './prose'

/** `<Install>` is no component: `remarkLooks` writes what it stands for. */
const newPageParts = {
  Example,
  Styled,
  Tab,
  Tabs,
  Unstyled,
} satisfies Record<
  Exclude<(typeof pageComponents)[number], 'Install'>,
  MDXComponents[string]
>

/**
 * What a page can use: its text, and our components. A component that calls
 * `asMarkdown()` also has a form for the page's markdown.
 */
export const pageParts = (kind: PageMeta['kind'], tier?: Tier) => ({
  ...prose,
  ...(kind ? newPageParts : oldPageParts(tier)),
})
