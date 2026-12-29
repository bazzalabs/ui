import type { Metadata, Viewport } from 'next'
import localFont from 'next/font/local'
import { ThemeProvider } from 'next-themes'
import type { ReactNode } from 'react'
import { description, siteUrl } from '@/lib/config'
import { applyLook } from '@/lib/look-script'
import { shared } from '@/lib/metadata'
import './site.css'
import { Stats } from './stats'

const sans = localFont({
  src: './fonts/timeless-sans-latin.woff2',
  weight: '300 800',
  variable: '--sans',
})
/** The same for headings with tight lines: its own lines are taller, so selected ones would overlap. */
const heading = localFont({
  src: './fonts/timeless-sans-latin.woff2',
  weight: '300 800',
  variable: '--sans-heading',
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
  keywords: [
    'React',
    'shadcn/ui',
    'Next.js',
    'Tailwind CSS',
    'TypeScript',
    'Radix UI',
  ],
  authors: [{ name: 'Kian Bazza', url: 'https://bazza.dev' }],
  creator: 'Kian Bazza',
  manifest: '/site.webmanifest',
  ...shared('bazza/ui', description),
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#0a0a0b' },
  ],
}

/** Without JavaScript a page keeps its words and code, and loses what can't work. */
const WITHOUT_SCRIPTS = `
  .bar-button, .search-button, .copy-code, .look-switch, .example-preview:empty, .example-toggle,
  .code-gap, .finder-field, .row-summary > .icon { display: none !important }
  .code-rest, .code-indent { display: inline !important }
  .example-code .code-block { display: block !important }
  /* Tailwind hides what's \`hidden\` in a layer, and there the first layer wins. */
  @layer theme {
    .row-details { display: block !important; padding: 0 0 1rem 1.625rem !important }
  }`

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // The theme's script sets the class and `color-scheme` before React starts.
    <html
      lang="en"
      className={`${sans.variable} ${heading.variable}`}
      suppressHydrationWarning
    >
      <body>
        {/* biome-ignore lint/security/noDangerouslySetInnerHtml: our own script */}
        <script dangerouslySetInnerHTML={{ __html: applyLook }} />
        <noscript>
          <style>{WITHOUT_SCRIPTS}</style>
        </noscript>
        <ThemeProvider attribute="class" disableTransitionOnChange>
          {/* Popups go in `body`, outside of this, so the site's text styles don't reach them. */}
          <div className="site">{children}</div>
        </ThemeProvider>
        <Stats />
      </body>
    </html>
  )
}
