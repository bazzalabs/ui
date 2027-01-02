'use client'

import {
  createColumnConfigHelper,
  useDataTableFilters,
} from '@bazza-ui/filters'
import { type Issue, statuses } from '../data'
import { FilterBar } from '../filter-bar'

const column = createColumnConfigHelper<Issue>()

const columns = [
  column
    .option()
    .id('status')
    .displayName('Status')
    .accessor((issue) => issue.status)
    .options(statuses)
    .build(),
  column
    .number()
    .id('estimate')
    .displayName('Estimate')
    .accessor((issue) => issue.estimate)
    .build(),
]

// focus-start
/** What a server might answer. */
const faceted: {
  status: Map<string, number>
  estimate: [number, number]
} = {
  status: new Map([
    ['todo', 48],
    ['in-progress', 12],
    ['done', 310],
  ]),
  estimate: [1, 40],
}
// focus-end

const issues: Issue[] = []

export default function CountsAndRanges() {
  // focus-start
  const bar = useDataTableFilters({
    strategy: 'server',
    data: issues,
    columnsConfig: columns,
    faceted,
  })
  // focus-end

  return <FilterBar {...bar} />
}
