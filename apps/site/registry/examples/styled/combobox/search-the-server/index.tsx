'use client'

import { useEffect, useState } from 'react'
import { Combobox } from '@/registry/ui/combobox'

// focus-start
export default function IssueCombobox() {
  const [text, setText] = useState('')
  const [picked, setPicked] = useState<Issue>()
  const [answer, setAnswer] = useState<Answer>()

  // The field opens with the name of the value in it. That's not a search.
  const search = text === picked?.title ? '' : text
  const isLoading = answer?.search !== search
  const issues = isLoading ? [] : answer.issues

  useEffect(() => {
    const request = new AbortController()
    searchIssues(search, request.signal).then((found) => {
      if (!request.signal.aborted) setAnswer({ search, issues: found })
    })
    return () => request.abort()
  }, [search])

  return (
    <Combobox.Root
      placeholder="Link an issue..."
      onValueChange={(id) => setPicked(issues.find((issue) => issue.id === id))}
      onInputValueChange={setText}
    >
      <Combobox.InputWrapper className="max-w-64">
        <Combobox.Input aria-label="Issue" />
        <Combobox.Clear />
        <Combobox.Icon />
      </Combobox.InputWrapper>
      <Combobox.Portal>
        <Combobox.Positioner>
          <Combobox.Popup>
            <Combobox.Surface
              filter={false}
              orderedItems={issues.map(({ id }) => id)}
            >
              <Combobox.List>
                {issues.map(({ id, title }) => (
                  <Combobox.Item key={id} value={id}>
                    <Combobox.ItemLabel>{title}</Combobox.ItemLabel>
                    <Combobox.ItemIndicator />
                  </Combobox.Item>
                ))}
                <Combobox.Empty>
                  {isLoading ? 'Searching...' : 'No issue matches that.'}
                </Combobox.Empty>
              </Combobox.List>
            </Combobox.Surface>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  )
}
// focus-end

interface Issue {
  id: string
  title: string
}

interface Answer {
  search: string
  issues: Issue[]
}

const allIssues: Issue[] = [
  { id: 'UI-1', title: 'Fix the login page' },
  { id: 'UI-2', title: 'Login fails with a passkey' },
  { id: 'UI-3', title: 'Search skips archived issues' },
  { id: 'UI-4', title: 'Speed up search' },
  { id: 'UI-5', title: 'Rewrite the intro' },
]

/** Stands in for a search on your server. */
async function searchIssues(query: string, _signal: AbortSignal) {
  await new Promise((resolve) => setTimeout(resolve, 800))
  return allIssues.filter(({ title }) =>
    title.toLowerCase().includes(query.toLowerCase()),
  )
}
