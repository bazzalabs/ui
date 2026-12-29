import type { Metadata } from 'next'
import localFont from 'next/font/local'
import { LandingPage } from '@/components/landing/page'
import { hero } from '@/components/landing/words'
import { shared } from '@/lib/metadata'

export const metadata: Metadata = {
  title: { absolute: 'bazza/ui' },
  description: hero.text,
  alternates: { canonical: '/' },
  ...shared('bazza/ui', hero.text),
}

/** Its headings' lines sit 1.05em apart. Unlike the docs' heading font, this keeps the font's own baseline.
    Next names the font after this constant, so it can't share a name with one in the layout. */
const landingHeading = localFont({
  src: './fonts/timeless-sans-latin.woff2',
  weight: '300 800',
  variable: '--landing-heading',
  declarations: [
    { prop: 'ascent-override', value: '88.21%' },
    { prop: 'descent-override', value: '16.79%' },
    { prop: 'line-gap-override', value: '0%' },
  ],
})

export default function Home() {
  return <LandingPage className={landingHeading.variable} />
}
