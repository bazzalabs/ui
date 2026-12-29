import type { ReactNode } from 'react'
import { IssuesTableWrapper } from '@/app/demos/client/tst-static/_/issues-table-wrapper'
import type { Tier } from '@/lib/page-format'
import {
  ComponentFrame,
  ComponentsList,
  Media,
  PageUnderConstruction,
  ResponsiveImage,
} from './media'
import { Example, type ExampleProps } from './old-example'
import {
  CssSelector,
  CssVarsTable,
  DataAttrsTable,
  StateTableAuto,
  TypeDiff,
  TypeTableAuto,
} from './reference'

/** The components of pages that are still to be rewritten. */
export const oldPageParts = (tier?: Tier) => ({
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
