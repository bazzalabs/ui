'use client'

import { useDataTableFilters } from '@bazza-ui/filters'
import {
  createTSTColumns,
  createTSTFilters,
} from '@bazza-ui/filters/tanstack-table'
import {
  type ColumnDef,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  useReactTable,
} from '@tanstack/react-table'
import { useMemo } from 'react'
import { issueColumns } from '../columns'
import { type Issue, issues } from '../data'
import { FilterBar } from '../filter-bar'
import styles from '../page.module.css'

const tableColumns: ColumnDef<Issue>[] = [
  { id: 'title', header: 'Title', accessorFn: (issue) => issue.title },
  { id: 'status', header: 'Status', accessorFn: (issue) => issue.status },
  { id: 'labels', header: 'Labels', accessorFn: (issue) => issue.labels },
  { id: 'estimate', header: 'Estimate', accessorFn: (issue) => issue.estimate },
]
const inTable = issueColumns.filter(({ id }) =>
  tableColumns.some((column) => column.id === id),
)

export default function Issues() {
  // focus-start
  const bar = useDataTableFilters({
    strategy: 'client',
    data: issues,
    columnsConfig: inTable,
  })

  const columns = useMemo(
    () => createTSTColumns({ columns: tableColumns, configs: bar.columns }),
    [bar.columns],
  )
  const columnFilters = useMemo(
    () => createTSTFilters(bar.filters),
    [bar.filters],
  )

  const table = useReactTable({
    data: issues,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    state: { columnFilters },
  })
  // focus-end

  return (
    <div className={styles.Page}>
      <FilterBar {...bar} />
      <div className={styles.TableScroll}>
        <table className={styles.Table}>
          <thead>
            <tr>
              {table.getFlatHeaders().map((header) => (
                <th key={header.id}>
                  {flexRender(
                    header.column.columnDef.header,
                    header.getContext(),
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.getRowModel().rows.map((row) => (
              <tr key={row.id}>
                {row.getVisibleCells().map((cell) => (
                  <td key={cell.id}>{String(cell.getValue())}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
