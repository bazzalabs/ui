import Script from 'next/script'
import { releaseType } from '@/lib/config'

/** Counts visits, by the address of each release. */
export const Stats = () => (
  <Script
    defer
    src="https://assets.onedollarstats.com/stonks.js"
    id="stonks"
    data-debug={
      releaseType === 'canary' ? 'canary.bazza-ui.com' : 'ui.bazza.dev'
    }
  />
)
