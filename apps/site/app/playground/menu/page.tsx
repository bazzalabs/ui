'use client'

import { PlainBar } from '@/components/plain-bar'
import { MenuPlayground } from './menu-playground'

export default function Page() {
  return (
    <div className="flex flex-col h-screen overflow-hidden">
      <PlainBar />

      {/* Main content area - full height */}
      <MenuPlayground />
    </div>
  )
}
