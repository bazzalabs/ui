import { Filter, type FilterProviderProps } from './filter'

export function FilterBar<Row>(
  props: Omit<FilterProviderProps<Row>, 'children'>,
) {
  return (
    <Filter.Provider {...props}>
      <Filter.Root>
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
        <Filter.Actions />
      </Filter.Root>
    </Filter.Provider>
  )
}
