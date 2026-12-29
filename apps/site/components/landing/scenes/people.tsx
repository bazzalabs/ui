/* The people in the pictures, and the statuses of their work. */

const people = {
  ines: { name: 'Ines', from: '#ff8a5c', to: '#d6336c' },
  theo: { name: 'Theo', from: '#4dabf7', to: '#3b5bdb' },
  maya: { name: 'Maya', from: '#ffd43b', to: '#f76707' },
  marco: { name: 'Marco', from: '#63e6be', to: '#0c8599' },
} as const
export type Person = keyof typeof people
export const nameOf = (person: Person) => people[person].name
/** Everyone, in the order menus list them. */
export const crew: Person[] = ['maya', 'marco', 'ines', 'theo']

export function Avatar({
  person,
  size = 22,
}: {
  person: Person
  size?: number
}) {
  const { name, from, to } = people[person]
  return (
    <span
      className="grid shrink-0 place-items-center rounded-full font-semibold text-white"
      style={{
        width: size,
        height: size,
        fontSize: size * 0.46,
        background: `linear-gradient(140deg, ${from}, ${to})`,
      }}
    >
      {name[0]}
    </span>
  )
}

export const statuses = [
  { name: 'Backlog', color: '#9a9ca5', progress: null },
  { name: 'Todo', color: '#9a9ca5', progress: 0 },
  { name: 'In progress', color: '#e8a317', progress: 0.5 },
  { name: 'In review', color: '#3f9b5f', progress: 0.75 },
  { name: 'Done', color: '#5e6ad2', progress: 1 },
] as const

/** A ring that fills as work moves along. Dashed until it's planned. */
export const StatusIcon = ({
  color,
  progress,
}: {
  color: string
  progress: number | null
}) => (
  <svg
    viewBox="0 0 14 14"
    className="size-[15px]"
    fill="none"
    aria-hidden="true"
  >
    <circle
      cx="7"
      cy="7"
      r="5.7"
      stroke={color}
      strokeWidth="1.6"
      strokeDasharray={progress === null ? '1.8 1.8' : undefined}
    />
    {!!progress && progress < 1 && (
      <circle
        cx="7"
        cy="7"
        r="1.75"
        stroke={color}
        strokeWidth="3.5"
        strokeDasharray={`${progress * 11} 11`}
        transform="rotate(-90 7 7)"
      />
    )}
    {progress === 1 && (
      <>
        <circle cx="7" cy="7" r="6" fill={color} />
        <path
          d="m4.5 7.2 1.8 1.8 3.3-3.7"
          stroke="#fff"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </>
    )}
  </svg>
)
