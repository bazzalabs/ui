import { createColumnConfigHelper } from '@bazza-ui/filters'
import {
  CalendarIcon,
  CircleDashedIcon,
  ClockIcon,
  HeadingIcon,
  OctagonXIcon,
  TagIcon,
  UserIcon,
} from 'lucide-react'
import { type Issue, labels, people, statuses } from './data'

const column = createColumnConfigHelper<Issue>()

export const issueColumns = [
  column
    .text()
    .id('title')
    .displayName('Title')
    .icon(HeadingIcon)
    .accessor((issue) => issue.title)
    .build(),
  column
    .option()
    .id('status')
    .displayName('Status')
    .icon(CircleDashedIcon)
    .accessor((issue) => issue.status)
    .options(statuses)
    .build(),
  column
    .option()
    .id('assignee')
    .displayName('Assignee')
    .icon(UserIcon)
    .accessor((issue) => issue.assignee)
    .options(people)
    .build(),
  column
    .multiOption()
    .id('labels')
    .displayName('Labels')
    .icon(TagIcon)
    .accessor((issue) => issue.labels)
    .options(labels)
    .build(),
  column
    .number()
    .id('estimate')
    .displayName('Estimate')
    .icon(ClockIcon)
    .accessor((issue) => issue.estimate)
    .build(),
  column
    .date()
    .id('dueDate')
    .displayName('Due date')
    .icon(CalendarIcon)
    .accessor((issue) => issue.dueDate)
    .build(),
  column
    .boolean()
    .id('isBlocked')
    .displayName('Blocked')
    .toggledStateName('blocked')
    .icon(OctagonXIcon)
    .accessor((issue) => issue.isBlocked)
    .build(),
]
