import type { Metadata, Viewport } from 'next'
import localFont from 'next/font/local'
import { ThemeProvider } from 'next-themes'
import type { ReactNode } from 'react'
import { description, siteUrl } from '@/lib/config'
import './site.css'

const inter = localFont({
  src: './fonts/inter-latin.woff2',
  weight: '100 900',
  variable: '--inter',
})
/** Inter for headings with tight lines: its own lines are taller, so selected ones would overlap. */
const heading = localFont({
  src: './fonts/inter-latin.woff2',
  weight: '100 900',
  variable: '--inter-heading',
  declarations: [
    { prop: 'ascent-override', value: '79%' },
    { prop: 'descent-override', value: '21%' },
    { prop: 'line-gap-override', value: '0%' },
  ],
})

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: 'bazza/ui', template: '%s · bazza/ui' },
  description,
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#0a0a0b' },
  ],
}

/** Without JavaScript a page keeps its words and code, and loses what can't work. */
const WITHOUT_SCRIPTS = '.bar-button, .copy-code { display: none !important }'

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // The theme's script sets the class and `color-scheme` before React starts.
    <html
      lang="en"
      className={`${inter.variable} ${heading.variable}`}
      suppressHydrationWarning
    >
      <body>
        <noscript>
          <style>{WITHOUT_SCRIPTS}</style>
        </noscript>
        <ThemeProvider attribute="class" disableTransitionOnChange>
          {children}
        </ThemeProvider>
      </body>
    </html>
  )
}
