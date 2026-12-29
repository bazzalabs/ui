import { format } from 'date-fns'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { type Issue, labels, people, statuses } from './data'

const labelOf = (options: { value: string; label: string }[], value: string) =>
  options.find((option) => option.value === value)?.label

export function IssueTable({ issues }: { issues: Issue[] }) {
  return (
    <Table className="text-xs">
      <TableHeader>
        <TableRow>
          <TableHead>Title</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>Assignee</TableHead>
          <TableHead>Labels</TableHead>
          <TableHead>Estimate</TableHead>
          <TableHead>Due</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {issues.map((issue) => (
          <TableRow key={issue.id}>
            <TableCell className="font-medium">{issue.title}</TableCell>
            <TableCell>{labelOf(statuses, issue.status)}</TableCell>
            <TableCell>{labelOf(people, issue.assignee)}</TableCell>
            <TableCell>
              {issue.labels.map((label) => labelOf(labels, label)).join(', ')}
            </TableCell>
            <TableCell className="tabular-nums">{issue.estimate} h</TableCell>
            <TableCell>{format(issue.dueDate, 'MMM d')}</TableCell>
          </TableRow>
        ))}
        {issues.length === 0 && (
          <TableRow>
            <TableCell
              colSpan={6}
              className="h-20 text-center text-muted-foreground"
            >
              No issue matches these filters.
            </TableCell>
          </TableRow>
        )}
      </TableBody>
    </Table>
  )
}
