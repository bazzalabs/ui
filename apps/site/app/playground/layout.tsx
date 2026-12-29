import type { ReactNode } from 'react'
import { Queries } from '@/components/queries'
import { Toaster } from '@/components/ui/sonner'

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <div className="preview">
      <Queries>{children}</Queries>
      <Toaster />
    </div>
  )
}
