import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/** A name in ink, then a quieter title. */
export const Named = ({ name, title }: { name: string; title: string }) => (
  <>
    {name}. <span className="text-quiet">{title}</span>
  </>
)

/** Where one product starts: its name, then what it is. */
export function SectionHeading({
  name,
  text,
  sub,
  children,
}: {
  name: string
  text: string
  /** A group of features under the heading above it, so a smaller heading. */
  sub?: boolean
  children?: ReactNode
}) {
  const Heading = sub ? 'h3' : 'h2'
  return (
    <div className="mb-10 flex flex-wrap items-end justify-between gap-x-12 gap-y-7 lg:mb-14">
      <Heading
        className={cn(
          'max-w-[19em] font-normal',
          sub
            ? 'text-[clamp(1.5rem,2.1vw,2rem)] leading-[1.18] tracking-[-0.02em]'
            : 'text-[clamp(1.875rem,3.1vw,3rem)] leading-[1.08] tracking-[-0.025em]',
        )}
      >
        <Named name={name} title={text} />
      </Heading>
      {children}
    </div>
  )
}
