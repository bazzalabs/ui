const onVercel =
  process.env.NEXT_PUBLIC_VERCEL_ENV === 'production'
    ? process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL
    : process.env.NEXT_PUBLIC_VERCEL_BRANCH_URL

/** The address this copy of the site is at, for canonical links and registry items. */
export const siteUrl = onVercel
  ? `https://${onVercel}`
  : process.env.NEXT_PUBLIC_APP_URL || 'https://ui.bazza.dev'

export type ReleaseType = 'stable' | 'canary' | 'rc'

/** The release of our packages this copy of the site installs. */
export const releaseType = (process.env.NEXT_PUBLIC_RELEASE_TYPE ||
  'canary') as ReleaseType

const variables: Readonly<Record<string, string>> = {
  REGISTRY_URL: siteUrl,
  RELEASE_CHANNEL: releaseType === 'stable' ? '' : `@${releaseType}`,
}

/** Fills in what a command in `content` can't know: `{{REGISTRY_URL}}` and `{{RELEASE_CHANNEL}}`. */
export const fillVariables = (text: string) =>
  text.replace(/\{\{(\w+)\}\}/g, (all, name) => variables[name] ?? all)

export const description =
  'bazza/ui is a collection of React components and hooks to build your own component library.'
