'use client'

import {
  createColumnConfigHelper,
  type Locale,
  useDataTableFilters,
} from '@bazza-ui/filters'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { type Issue, issues } from '../data'
import { FilterBar } from '../filter-bar'

const column = createColumnConfigHelper<Issue>()

const statuses = {
  en: { todo: 'Todo', 'in-progress': 'In progress', done: 'Done' },
  fr: { todo: 'À faire', 'in-progress': 'En cours', done: 'Terminé' },
}

// focus-start
const columnsIn = (locale: 'en' | 'fr') => [
  column
    .option()
    .id('status')
    .displayName(locale === 'fr' ? 'Statut' : 'Status')
    .accessor((issue) => issue.status)
    .options(
      Object.entries(statuses[locale]).map(([value, label]) => ({
        value,
        label,
      })),
    )
    .build(),
]
const columns = { en: columnsIn('en'), fr: columnsIn('fr') }

export default function Translated() {
  const [locale, setLocale] = useState<Locale & ('en' | 'fr')>('fr')
  const bar = useDataTableFilters({
    strategy: 'client',
    data: issues,
    columnsConfig: columns[locale],
  })

  return (
    <div className="w-full space-y-4 self-start">
      <Button
        variant="outline"
        size="sm"
        onClick={() => setLocale(locale === 'fr' ? 'en' : 'fr')}
      >
        {locale === 'fr' ? 'English' : 'Français'}
      </Button>
      <FilterBar {...bar} locale={locale} />
    </div>
  )
}
// focus-end
