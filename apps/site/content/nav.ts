import type { NavGroup } from '@/lib/page-format'

/** The sidebar: every page in `content/docs`, by its path without the extension. */
export const nav: readonly NavGroup[] = [
  { title: 'Basics', pages: ['introduction', 'getting-started'] },
]
