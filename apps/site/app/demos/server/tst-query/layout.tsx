import { NuqsAdapter } from 'nuqs/adapters/next/app'
import { type ReactNode, Suspense } from 'react'
import { Queries } from '@/components/queries'

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <Queries>
      <NuqsAdapter>
        <Suspense>{children}</Suspense>
      </NuqsAdapter>
    </Queries>
  )
}
