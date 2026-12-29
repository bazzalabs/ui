import { cn } from '@/lib/utils'
import { Icon } from '../icons'
import { Button, Input, List, Popup, Row } from '../kit'
import { type BaseState, defineScene } from '../scene/types'

type State = BaseState & { query?: string; highlight?: number }

/** `last` of the teams inside the same one. */
const teams = [
  { name: 'Product', depth: 0, last: false, color: '#5e6ad2' },
  { name: 'Web', depth: 1, last: false, color: '#3b82f6' },
  { name: 'Docs', depth: 2, last: true, color: '#0ea5a4' },
  { name: 'Mobile', depth: 1, last: false, color: '#f76707' },
  { name: 'Design', depth: 1, last: true, color: '#d6336c' },
  { name: 'Company', depth: 0, last: false, color: '#64748b' },
  { name: 'Support', depth: 1, last: true, color: '#2f9e44' },
]
type Team = (typeof teams)[number]
const [, , docs, , design] = teams as [Team, Team, Team, Team, Team]

const TeamIcon = ({ team }: { team: Team }) => (
  <span
    className="grid size-[17px] shrink-0 place-items-center rounded-[5px] text-[9.5px] font-semibold text-white"
    style={{ background: team.color }}
  >
    {team.name[0]}
  </span>
)

/** The line from a row to the one it's in, as in the registry's dropdown menu. */
const TreeLine = ({ depth, last }: { depth: number; last: boolean }) => {
  const left = (depth - 1) * 20 + 8
  return (
    <span
      className="relative shrink-0 self-stretch text-muted-foreground/40"
      style={{ width: depth * 20 }}
    >
      {depth === 2 && (
        <i className="absolute inset-y-0 w-px bg-current" style={{ left: 8 }} />
      )}
      <i
        className="absolute top-0 w-px bg-current"
        style={{ left, bottom: last ? 'calc(50% + 9px)' : 0 }}
      />
      <svg
        width="10"
        height="9"
        viewBox="0 0 10 9"
        fill="currentColor"
        className="absolute bottom-1/2"
        style={{ left }}
        aria-hidden="true"
      >
        <path d="M0 0h1v1c0 2.5 2.212 3.546 2.212 3.546L9.737 8.06c.568.306.094 1.186-.474.88l-6.48-3.488S0 4 0 1V0Z" />
      </svg>
    </span>
  )
}

/* Rows inside rows. */
export const treeItems = defineScene<State>({
  label:
    'A menu of teams, some inside others. Typing “do” finds Docs and shows that it’s in Web, in Product.',
  initial: { highlight: 1 },
  beats: [
    [1100, {}],
    [420, { highlight: 2, keys: ['↓'] }],
    [420, { highlight: 3, keys: ['↓'] }],
    [1100, { highlight: 4, keys: ['↓'] }],
    [190, { query: 'd' }],
    [2300, { query: 'do' }],
  ],
  restAt: 4,
  lens: {
    size: [270, 330],
    frame: [720, 440],
    minScale: 0.56,
    perspective: 1300,
    lift: 20,
    blur: 0.6,
  },
  camera: ({ query }) => ({
    target: [134, query ? 80 : 160],
    at: [50, 46],
    rotate: [-14, -26, -4],
    scale: query ? 1.6 : 1.08,
    focus: [52, 47, 330, 240],
    light: '80% 90%',
  }),
  view: ({ query, highlight }) => (
    <>
      <Button size="sm" open>
        Set team
        <Icon name="chevron-down" size={12} />
      </Button>
      <Popup instant className="left-0 top-[42px] w-[264px]">
        <Input value={query} placeholder="Find a team…" />
        <List>
          {query
            ? (query === 'd' ? [docs, design] : [docs]).map((team) => (
                <Row
                  key={team.name}
                  highlighted={team === docs}
                  path={team === docs ? ['Product', 'Web'] : ['Product']}
                  icon={<TeamIcon team={team} />}
                >
                  {team.name}
                </Row>
              ))
            : teams.map((team, i) => (
                <Row
                  key={team.name}
                  highlighted={highlight === i}
                  className="!h-[33px] !gap-0"
                >
                  <span className="flex h-[33px] items-center">
                    {team.depth > 0 && (
                      <TreeLine depth={team.depth} last={team.last} />
                    )}
                    <span
                      className={cn(
                        'flex items-center gap-2',
                        team.depth === 0 && 'text-muted-foreground',
                      )}
                    >
                      <TeamIcon team={team} />
                      {team.name}
                    </span>
                  </span>
                </Row>
              ))}
        </List>
      </Popup>
    </>
  ),
})
