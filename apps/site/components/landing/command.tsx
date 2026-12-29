import { cn } from '@/lib/utils'
import { CopyButton } from './copy-button'
import { highlight } from './highlight'

/** A command to paste into a terminal. */
export const Command = async ({
  label,
  code,
  className,
}: {
  label?: string
  code: string
  className?: string
}) => (
  <div className={cn('min-w-0', className)}>
    {label && <div className="mb-1.5 text-[13px] text-quiet">{label}</div>}
    <div className="flex items-center gap-2">
      <div
        className="code min-w-0 flex-1 overflow-x-auto font-mono !text-[13px] leading-[1.65] [&_pre]:outline-none"
        // biome-ignore lint/security/noDangerouslySetInnerHtml: our own code, highlighted
        dangerouslySetInnerHTML={{ __html: await highlight(code, 'sh') }}
      />
      <CopyButton code={code} />
    </div>
  </div>
)
