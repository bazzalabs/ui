import { Filter, type FilterProviderProps } from '@/registry/ui/filter'

export function FilterBar<Row>(
  props: Omit<FilterProviderProps<Row>, 'children'>,
) {
  return (
    <Filter.Provider {...props}>
      <Filter.Root>
        <div className="flex flex-1 flex-wrap gap-2">
          <Filter.Menu />
          <Filter.List>
            {({ filter, column }) => (
              <Filter.Item filter={filter} column={column}>
                <Filter.Subject />
                <Filter.Operator />
                <Filter.Value />
                <Filter.Remove />
              </Filter.Item>
            )}
          </Filter.List>
        </div>
        <Filter.Actions />
      </Filter.Root>
    </Filter.Provider>
  )
}
