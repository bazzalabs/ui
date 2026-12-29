import type { ReactNode } from 'react'
import { IssuesTableWrapper } from '@/app/demos/client/tst-static/_/issues-table-wrapper'
import type { Tier } from '@/lib/page-format'
import { Example, type ExampleProps } from './example'
import {
  ComponentFrame,
  ComponentsList,
  Media,
  PageUnderConstruction,
  ResponsiveImage,
} from './media'
import { prose } from './prose'
import {
  CssSelector,
  CssVarsTable,
  DataAttrsTable,
  StateTableAuto,
  TypeDiff,
  TypeTableAuto,
} from './reference'

/**
 * What a page can use: its text, and our components. A component that calls
 * `asMarkdown()` also has a form for the page's markdown.
 */
export const pageParts = (tier?: Tier) => ({
  ...prose,
  Example: Object.assign((props: ExampleProps) => Example({ tier, ...props }), {
    PreviewCode: ({ children }: { children: ReactNode }) => children,
  }),
  ComponentFrame,
  ComponentsList,
  CssSelector,
  CssVarsTable,
  DataAttrsTable,
  IssuesTableWrapper,
  Media,
  PageUnderConstruction,
  ResponsiveImage,
  StateTableAuto,
  TypeDiff,
  TypeTableAuto,
})
