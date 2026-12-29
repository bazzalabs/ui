import { Input, List, Popup, Row } from '../kit'
import { type BaseState, type Beat, defineScene } from '../scene/types'

/** The part of the menu someone is on, whose lines of code light up. */
export type MenuPart = 'rename' | 'status' | 'options' | 'search'
export type TwoApisState = BaseState & {
  part?: MenuPart
  query?: string
  highlight?: number
  open?: boolean
  optionHighlight?: number
}

const options = ['Todo', 'In progress', 'In review', 'Done']

/* Only what the code beside it makes: plain rows, no icons. */
const menuScene = (label: string, beats: Beat<TwoApisState>[]) =>
  defineScene<TwoApisState>({
    label,
    initial: { part: 'rename', highlight: 0 },
    beats,
    lens: {
      size: [360, 230],
      frame: [500, 440],
      minScale: 0.56,
      perspective: 1300,
      lift: 14,
      blur: 0.6,
    },
    camera: ({ query }) => ({
      target: query ? [88, 42] : [178, 104],
      at: [48, 50],
      rotate: [34, 0, -18],
      scale: query ? 1.5 : 1.02,
      focus: [48, 48, 330, 240],
      light: '40% 0%',
    }),
    view: ({ query, highlight, open, optionHighlight }) => (
      <>
        <Popup instant className="left-0 top-0 w-[176px]">
          <Input value={query} placeholder="Change…" />
          <List>
            {query ? (
              <Row highlighted>Status › In review</Row>
            ) : (
              <>
                <Row highlighted={highlight === 0}>Rename</Row>
                <Row submenu highlighted={highlight === 1} submenuOpen={open}>
                  Status
                </Row>
              </>
            )}
          </List>
        </Popup>
        {open && (
          <Popup sub className="left-[180px] top-[74px] w-[156px]">
            <List>
              {options.map((name, i) => (
                <Row key={name} highlighted={optionHighlight === i}>
                  {name}
                </Row>
              ))}
            </List>
          </Popup>
        )}
      </>
    ),
  })

export const asComponents = menuScene(
  'A menu with Rename and Status. The arrow keys open Status and move to In review.',
  [
    [1500, {}],
    [1300, { part: 'status', highlight: 1, keys: ['↓'] }],
    [900, { part: 'options', open: true, optionHighlight: 0, keys: ['→'] }],
    [420, { optionHighlight: 1, keys: ['↓'] }],
    [2400, { optionHighlight: 2, keys: ['↓'] }],
  ],
)

export const asData = menuScene(
  'The same menu. Typing “rev” finds In review, inside Status, without opening it.',
  [
    [1500, {}],
    [1500, { part: 'status', highlight: 1, keys: ['↓'] }],
    [170, { part: 'search', query: 'r' }],
    [170, { query: 're' }],
    [1300, { query: 'rev' }],
    [2600, { part: 'options' }],
  ],
)
