'use client'

import {
  createColumnConfigHelper,
  useDataTableFilters,
} from '@bazza-ui/filters'
import { CircleCheckIcon, CircleDashedIcon, CircleDotIcon } from 'lucide-react'
import { type Issue, issues, people } from '../data'
import { FilterBar } from '../filter-bar'

const column = createColumnConfigHelper<Issue>()

// focus-start
const columns = [
  column
    .option()
    .id('status')
    .displayName('Status')
    .accessor((issue) => issue.status)
    .options([
      { value: 'todo', label: 'Todo', icon: CircleDashedIcon },
      { value: 'in-progress', label: 'In progress', icon: CircleDotIcon },
      { value: 'done', label: 'Done', icon: CircleCheckIcon },
    ])
    .build(),
  column
    .option()
    .id('assignee')
    .displayName('Assignee')
    .accessor((issue) => issue.assignee)
    .transformValueToOptionFn((id) => ({
      value: id,
      label: people.find((person) => person.value === id)?.label ?? id,
    }))
    .orderFn('label', 'asc')
    .build(),
]
// focus-end

export default function Options() {
  const bar = useDataTableFilters({
    strategy: 'client',
    data: issues,
    columnsConfig: columns,
  })

  return <FilterBar {...bar} />
}
