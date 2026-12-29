import { ActiveFilters, type FilterState } from '../demo-app/filters'
import { type BaseState, defineScene } from '../scene/types'

type State = BaseState & FilterState

/** The filters as the library keeps them. */
function toJson({ models, failed }: FilterState) {
  const filters: string[] = []
  const add = (
    columnId: string,
    type: string,
    operator: string,
    values: string[],
  ) =>
    filters.push(
      `  {\n    "columnId": "${columnId}",\n    "type": "${type}",\n    "operator": "${operator}",\n    "values": [${values.map((value) => `"${value}"`).join(', ')}]\n  }`,
    )
  if (models?.length) {
    add('model', 'option', models.length > 1 ? 'is any of' : 'is', models)
  }
  if (failed) {
    add(
      'subagents',
      'multiOption',
      failed === 'includes' ? 'include' : 'exclude',
      ['failed'],
    )
  }
  return filters.length ? `[\n${filters.join(',\n')}\n]` : '[]'
}

/** In the colours of the page's other code, for the dark band this is always on. */
const Json = ({ json }: { json: string }) => (
  <pre className="font-mono text-[13px] leading-[1.65] text-[#e1e4e8]">
    {json.split(/((?:^ +)?"[^"]*")/m).map((part, i, parts) => {
      if (i % 2 === 0) return part
      const isKey = parts[i + 1]?.startsWith(':')
      return (
        // biome-ignore lint/suspicious/noArrayIndexKey: the parts never move
        <span key={i} className={isKey ? 'text-[#79b8ff]' : 'text-[#9ecbff]'}>
          {part}
        </span>
      )
    })}
  </pre>
)

export const filtersAsData = defineScene<State>({
  label:
    'As filters are added to the bar, a list of filter objects is written beneath it.',
  initial: {},
  beats: [
    [1900, { models: ['claude'] }],
    [2100, { models: ['claude', 'gpt'] }],
    [2300, { failed: 'includes' }],
    [3400, { failed: 'excludes' }],
  ],
  lens: {
    size: [500, 420],
    frame: [800, 560],
    minScale: 0.5,
    lift: 34,
  },
  camera: ({ failed }) => ({
    target: [245, 200],
    at: [50, 50],
    rotate: [14, 20, -3],
    scale: 1.25,
    focus: failed ? [46, 54, 470, 330] : [44, 36, 420, 250],
  }),
  view: (state) => (
    <>
      <div className="lone-chips absolute left-0 top-0 z-20 flex gap-1.5">
        <ActiveFilters state={state} />
      </div>
      <div
        data-popup=""
        className="absolute left-0 top-[46px] h-[354px] w-[480px] overflow-hidden rounded-xl border bg-popover p-5"
      >
        <Json json={toJson(state)} />
      </div>
    </>
  ),
})
