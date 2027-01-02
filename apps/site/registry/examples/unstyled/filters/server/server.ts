import { type FiltersState, filterData } from '@bazza-ui/filters'
import { issues, labels, people, statuses } from '../data'

/** Stands in for your server: every answer takes a moment. */
const answer = <Data>(data: Data) =>
  new Promise<Data>((resolve) => setTimeout(() => resolve(data), 700))

export const fetchIssues = (filters: FiltersState) =>
  answer(filterData(issues, filters))

/** How many issues have each value. */
function count(values: string[]) {
  const counts = new Map<string, number>()
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1)
  return counts
}

export const fetchChoices = () =>
  answer({
    options: { status: statuses, assignee: people, labels },
    counts: {
      status: count(issues.map((issue) => issue.status)),
      assignee: count(issues.map((issue) => issue.assignee)),
      labels: count(issues.flatMap((issue) => issue.labels)),
    },
  })
