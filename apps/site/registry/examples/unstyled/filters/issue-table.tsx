import { type Issue, labels, people, statuses } from './data'
import styles from './page.module.css'

const labelOf = (options: { value: string; label: string }[], value: string) =>
  options.find((option) => option.value === value)?.label

const day = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' })

export function IssueTable({ issues }: { issues: Issue[] }) {
  return (
    <div className={styles.TableScroll}>
      <table className={styles.Table}>
        <thead>
          <tr>
            <th>Title</th>
            <th>Status</th>
            <th>Assignee</th>
            <th>Labels</th>
            <th>Estimate</th>
            <th>Due</th>
          </tr>
        </thead>
        <tbody>
          {issues.map((issue) => (
            <tr key={issue.id}>
              <td>{issue.title}</td>
              <td>{labelOf(statuses, issue.status)}</td>
              <td>{labelOf(people, issue.assignee)}</td>
              <td>
                {issue.labels.map((label) => labelOf(labels, label)).join(', ')}
              </td>
              <td>{issue.estimate} h</td>
              <td>{day.format(issue.dueDate)}</td>
            </tr>
          ))}
          {issues.length === 0 && (
            <tr>
              <td colSpan={6}>No issue matches these filters.</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  )
}
