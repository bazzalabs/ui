import paths from './icon-paths.json'

/** A stroke or a filled shape, on a 16px grid. */
type Step = { d: string; fill?: boolean; line?: boolean }
export type IconName = keyof typeof paths

/** `color` is one of the demo app's colours, without its `--ship-`. */
export function Icon({
  name,
  size = 14,
  color,
}: {
  name: IconName
  size?: number
  color?: string
}) {
  // 1.5px at most, and lighter in step below 16px.
  const strokeWidth = (Math.min(1.5, (1.5 * size) / 16) * 16) / size
  return (
    <svg
      viewBox="0 0 16 16"
      width={size}
      height={size}
      className="block shrink-0"
      style={{
        width: size,
        height: size,
        color: color && `var(--ship-${color})`,
      }}
      fill="none"
      aria-hidden="true"
    >
      {(paths[name] as Step[]).map((step) => (
        <path
          key={step.d}
          d={step.d}
          fill={step.fill ? 'currentColor' : 'none'}
          stroke={step.line ? 'currentColor' : 'none'}
          strokeWidth={step.line ? strokeWidth : undefined}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
    </svg>
  )
}
