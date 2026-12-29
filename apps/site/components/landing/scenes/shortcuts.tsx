import { Icon } from '../icons'
import { Button, Kbd, List, Popup, Row } from '../kit'
import { type BaseState, defineScene } from '../scene/types'

type State = BaseState & {
  /** The key being pressed. */
  down?: string
  closed?: boolean
  /** What the button says: the page, or what was just done to it. */
  button?: string
}

const rows = [
  { name: 'Rename…', icon: 'edit', shortcut: 'R' },
  { name: 'Duplicate', icon: 'copy', shortcut: 'D' },
  { name: 'Move to…', icon: 'folder', shortcut: 'M' },
  { name: 'Archive', icon: 'inbox', shortcut: 'E' },
] as const

/** A key of a keyboard: three layers for its sides, and a top that sinks when it's down. */
const KeyboardKey = ({
  letter,
  down,
  left,
}: {
  letter: string
  down: boolean
  left: number
}) => (
  <div
    className="absolute"
    style={{
      left,
      top: 0,
      width: 58,
      height: 58,
      transformStyle: 'preserve-3d',
    }}
  >
    {[0, 3, 6].map((height) => (
      <i
        key={height}
        className="absolute inset-0 rounded-[13px]"
        style={{
          background: 'var(--key-side)',
          transform: `translateZ(${height}px)`,
          boxShadow: height ? undefined : '0 14px 26px 2px var(--shot-cast)',
        }}
      />
    ))}
    <span
      className="key-top absolute inset-0 grid place-items-center rounded-[13px] text-[21px] font-medium"
      data-down={down || undefined}
    >
      {letter}
    </span>
  </div>
)

/* One key per row. */
export const shortcuts = defineScene<State>({
  label: 'Pressing D runs Duplicate. Pressing E runs Archive.',
  initial: { button: 'Homepage' },
  beats: [
    [1200, {}],
    [420, { down: 'D' }],
    [1300, { closed: true, down: undefined, button: 'Homepage copy' }],
    [900, { closed: false }],
    [420, { down: 'E' }],
    [1500, { closed: true, down: undefined, button: 'Archived' }],
  ],
  restAt: 2,
  lens: {
    size: [310, 300],
    frame: [470, 400],
    minScale: 0.56,
    perspective: 1300,
    lift: 22,
    blur: 0.6,
  },
  camera: () => ({
    target: [150, 142],
    at: [50, 48],
    rotate: [46, 0, -30],
    scale: 1.1,
    focus: [50, 47, 280, 200],
    light: '10% 10%',
  }),
  view: ({ down, closed, button }) => (
    <>
      <Button size="sm" open={!closed}>
        <Icon name="file" />
        {button}
        <Icon name="chevron-down" size={12} />
      </Button>
      <div
        className="transition-opacity duration-150"
        style={{ opacity: closed ? 0 : 1, transformStyle: 'preserve-3d' }}
      >
        <Popup instant className="left-0 top-[42px] w-[206px]">
          <List className="!py-1.5">
            {rows.map(({ name, icon, shortcut }) => (
              <Row
                key={shortcut}
                highlighted={down === shortcut}
                className="!h-9"
                icon={<Icon name={icon} />}
                right={
                  <span className="ml-auto">
                    <Kbd>{shortcut}</Kbd>
                  </span>
                }
              >
                {name}
              </Row>
            ))}
          </List>
        </Popup>
      </div>
      <div
        className="absolute left-[70px] top-[232px]"
        style={{ transformStyle: 'preserve-3d' }}
      >
        {rows.map(({ shortcut }, i) => (
          <KeyboardKey
            key={shortcut}
            letter={shortcut}
            left={i * 66 - 70}
            down={down === shortcut}
          />
        ))}
      </div>
    </>
  ),
})
