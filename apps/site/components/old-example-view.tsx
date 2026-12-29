'use client'

import { Collapsible } from '@base-ui/react/collapsible'
import { type ReactNode, Suspense, useState } from 'react'
import type { Tier } from '@/lib/page-format'
import { getExampleEntry } from '@/registry/__index__'
import { Queries } from './queries'
import { FileTabs } from './tabs'

interface ExampleViewProps {
  readonly name: string
  readonly tier?: Tier
  readonly brief?: ReactNode
  readonly files: readonly { readonly name: string; readonly code: ReactNode }[]
}

/** The example itself, above its code. */
export function ExampleView({ name, tier, brief, files }: ExampleViewProps) {
  const [open, setOpen] = useState(false)
  const Component = getExampleEntry(name, tier)?.component
  return (
    <Collapsible.Root className="example" open={open} onOpenChange={setOpen}>
      <div className="preview example-preview">
        <Queries>
          <Suspense>{Component && <Component />}</Suspense>
        </Queries>
      </div>
      {!open && brief}
      <Collapsible.Panel>
        {files.length > 1 ? <FileTabs files={files} /> : files[0]?.code}
      </Collapsible.Panel>
      <Collapsible.Trigger className="example-toggle">
        {open ? 'Hide code' : brief ? 'Show full code' : 'Show code'}
      </Collapsible.Trigger>
    </Collapsible.Root>
  )
}
