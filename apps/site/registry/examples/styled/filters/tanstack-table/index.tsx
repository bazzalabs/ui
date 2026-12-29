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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { issueColumns } from '../columns'
import { type Issue, issues } from '../data'
import { FilterBar } from '../filter-bar'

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
    <div className="w-full space-y-4 self-start">
      <FilterBar {...bar} />
      <Table className="text-xs">
        <TableHeader>
          <TableRow>
            {table.getFlatHeaders().map((header) => (
              <TableHead key={header.id}>
                {flexRender(
                  header.column.columnDef.header,
                  header.getContext(),
                )}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {table.getRowModel().rows.map((row) => (
            <TableRow key={row.id}>
              {row.getVisibleCells().map((cell) => (
                <TableCell key={cell.id}>{String(cell.getValue())}</TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
