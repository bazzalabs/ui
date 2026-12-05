import { filterData } from '../../fixtures/data.js'
import { FilterFixture } from '../../fixtures/filter.js'
import { defineTarget } from '../target.js'

defineTarget({
  prepare: filterData,
  Closed: ({ data }) => <FilterFixture data={data} />,
  Interactive: ({ data }) => <FilterFixture data={data} />,
  // The root's rows: each property, in the groups' order.
  info: (data) => ({
    rows: data.groups.flatMap((group) =>
      group.fields.map((field) => field.label),
    ),
  }),
})
