import { FilterChip } from '../demo-app/filters'
import { ModelMark, ModelMarks, modelIds, models } from '../demo-app/marks'
import { Icon } from '../icons'
import { List, Popup, Row } from '../kit'
import { type BaseState, defineScene } from '../scene/types'

type State = BaseState & {
  open?: 'operator' | 'value' | null
  highlight?: string | null
  /** A second model is ticked. */
  both?: boolean
  negated?: boolean
}

/* The words agree with what's picked. */
export const operators = defineScene<State>({
  label:
    'A model filter reads “is Claude Opus 5.5”. Adding a second value changes it to “is any of 2 models”, and its menu flips it to “is none of”.',
  initial: {},
  beats: [
    [700, { pointer: 'model-value' }],
    [130, { press: true }],
    [500, { open: 'value', highlight: 'claude' }],
    [420, { pointer: 'model-gpt@0.1', highlight: 'gpt' }],
    [130, { press: true }],
    [1200, { both: true }],
    [600, { open: null, pointer: 'model-operator', highlight: null }],
    [130, { press: true }],
    [420, { open: 'operator', highlight: 'any' }],
    [420, { pointer: 'operator-none', highlight: 'none' }],
    [130, { press: true }],
    [2400, { open: null, negated: true, pointer: null }],
  ],
  restAt: 6,
  lens: {
    size: [420, 260],
    frame: [520, 310],
    perspective: 1200,
    lift: 26,
  },
  camera: ({ open }) => ({
    target: [open === 'value' ? 190 : 170, open ? 92 : 46],
    at: [48, 48],
    rotate: [14, 22, -4],
    scale: 1.5,
    focus: open ? [48, 48, 260, 200] : [48, 48, 300, 110],
  }),
  view: ({ open, highlight, both, negated }) => (
    <>
      <div className="lone-chips absolute left-[20px] top-[30px]">
        <FilterChip
          target="model"
          icon={<Icon name="model" />}
          name="Model"
          operator={negated ? 'is none of' : both ? 'is any of' : 'is'}
          value={
            both ? (
              <>
                <ModelMarks models={['claude', 'gpt']} />2 models
              </>
            ) : (
              <>
                <ModelMark model="claude" />
                {models.claude}
              </>
            )
          }
        />
      </div>
      {open === 'value' && (
        <Popup className="left-[130px] top-[62px] w-[190px]">
          <List>
            {modelIds.map((id) => (
              <Row
                key={id}
                target={`model-${id}`}
                highlighted={highlight === id}
                checked={id === 'claude' || (id === 'gpt' && !!both)}
                icon={<ModelMark model={id} />}
              >
                {models[id]}
              </Row>
            ))}
          </List>
        </Popup>
      )}
      {open === 'operator' && (
        <Popup className="left-[92px] top-[62px] w-[150px]">
          <List>
            <Row highlighted={highlight === 'any'} selected>
              is any of
            </Row>
            <Row
              target="operator-none"
              highlighted={highlight === 'none'}
              selected={false}
            >
              is none of
            </Row>
          </List>
        </Popup>
      )}
    </>
  ),
})
