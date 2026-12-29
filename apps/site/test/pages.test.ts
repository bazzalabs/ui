import { describe, expect, test } from 'vitest'
import { arrange, showsPrivatePages } from '../lib/arrange'
import { checkNav } from '../lib/nav'
import { type NavGroup, type PageMeta, pageMeta } from '../lib/page-format'
import { redirects } from '../lib/redirects'
import { changelogEntries, findPage } from '../lib/source'

describe("a page's frontmatter", () => {
  const page = {
    title: 'Select',
    summary: 'Pick one of a list.',
    kind: 'component',
    covers: [],
  }

  test('makes a page public unless it says otherwise', () => {
    expect(pageMeta.parse(page).audience).toBe('public')
    expect(pageMeta.parse({ ...page, audience: 'private' }).audience).toBe(
      'private',
    )
  })

  test.each([
    ['no summary', { ...page, summary: undefined }],
    ['no kind', { ...page, kind: undefined }],
    ['an unknown audience', { ...page, audience: 'preview' }],
    ["a field we don't know", { ...page, section: 'Basics' }],
  ])('is refused with %s', (_, meta) => {
    expect(pageMeta.safeParse(meta).success).toBe(false)
  })
})

describe('the sidebar', () => {
  const nav: NavGroup[] = [
    { title: 'Basics', pages: ['introduction', 'select'] },
  ]

  test('names every page once', () => {
    expect(() => checkNav(nav, ['select', 'introduction'])).not.toThrow()
  })

  test('is refused when a page is missing from it', () => {
    expect(() => checkNav(nav, ['introduction', 'select', 'menu'])).toThrow(
      'the page "menu" is missing',
    )
  })

  test("is refused when it names a page that doesn't exist", () => {
    expect(() => checkNav(nav, ['introduction'])).toThrow(
      '"select" isn\'t a page',
    )
  })

  test('is refused when it names a page twice', () => {
    expect(() =>
      checkNav([...nav, ...nav], ['introduction', 'select']),
    ).toThrow('"select" is there more than once')
  })
})

const page = (name: string, audience: PageMeta['audience'] = 'public') => ({
  name,
  content: { title: name, audience },
})

test("a page is in its component's sidebar, beside its neighbours", () => {
  const { around, inOrder } = arrange(
    [
      { title: 'Basics', pages: ['introduction'] },
      {
        title: 'Components',
        pages: [
          {
            page: 'menus',
            groups: [
              {
                pages: [
                  { page: 'menus', label: 'Overview' },
                  { page: 'select', reference: 'reference/select' },
                ],
              },
            ],
          },
        ],
      },
      { title: 'More', pages: ['feedback'] },
    ],
    ['introduction', 'menus', 'select', 'reference/select', 'feedback'].map(
      (name) => page(name),
    ),
    true,
  )
  expect(inOrder.map(({ entry }) => entry.label)).toEqual([
    'introduction',
    'Overview',
    'select',
    'feedback',
  ])
  // A page's API reference is a tab of it, so it has the same place.
  for (const name of ['select', 'reference/select'])
    expect(around(name)).toMatchObject({
      layer: { label: 'menus' },
      entry: { label: 'select' },
      previous: { entry: { label: 'Overview' } },
      next: { entry: { page: { url: '/docs/feedback' } } },
    })
  expect(around('introduction').layer).toBeUndefined()
})

test('the sidebar lists the headings of a page unless its line says not to', () => {
  const { groups } = arrange(
    [{ pages: [{ page: 'menus', headings: false }, 'select'] }],
    [page('menus'), page('select')],
    false,
  )
  expect(groups[0]?.entries.map(({ showsHeadings }) => showsHeadings)).toEqual([
    false,
    true,
  ])
})

describe('a private page', () => {
  const nav = [
    { title: 'Basics', pages: ['introduction', 'draft', 'select'] },
    { title: 'Internal', pages: ['secret'] },
  ]
  const written = [
    page('secret', 'private'),
    page('select'),
    page('draft', 'private'),
    page('introduction'),
  ]

  test('is nowhere when private pages are hidden', () => {
    const { groups, findPage, pageParams, around } = arrange(
      nav,
      written,
      false,
    )
    expect(
      groups.map(({ title, entries }) => [
        title,
        entries.map(({ page }) => page.url),
      ]),
    ).toEqual([['Basics', ['/docs/introduction', '/docs/select']]])
    expect(findPage(['draft'])).toBeUndefined()
    expect(pageParams()).toEqual([
      { slug: ['select'] },
      { slug: ['introduction'] },
    ])
    expect(around('introduction').next?.entry.page.url).toBe('/docs/select')
  })

  test('has its place when they are shown', () => {
    const { groups, findPage, around } = arrange(nav, written, true)
    expect(groups.map(({ title }) => title)).toEqual(['Basics', 'Internal'])
    expect(findPage(['secret'])).toBeDefined()
    expect(around('introduction').next?.entry.page.url).toBe('/docs/draft')
  })

  test('still needs its place in nav.ts when it is hidden', () => {
    expect(() => arrange(nav.slice(0, 1), written, false)).toThrow(
      'the page "secret" is missing',
    )
  })

  test.each([
    [false, { NODE_ENV: 'production' }],
    [false, { NODE_ENV: 'production', SHOW_PRIVATE_PAGES: 'false' }],
    [false, { NODE_ENV: 'production', VERCEL_ENV: 'production' }],
    [true, { NODE_ENV: 'production', SHOW_PRIVATE_PAGES: 'true' }],
    [true, { NODE_ENV: 'production', VERCEL_ENV: 'preview' }],
    [true, { NODE_ENV: 'development' }],
  ])('is shown: %s, with %o', (shown, env) => {
    expect(showsPrivatePages(env)).toBe(shown)
  })
})

describe('an older address', () => {
  /** Where a reader who asks for it ends up. */
  const follow = (address: string): string => {
    const found = redirects.find(({ source }) => source === address)
    return found ? follow(found.destination) : address
  }
  const isPage = (address: string) =>
    findPage(
      address
        .replace(/[?#].*/, '')
        .split('/')
        .slice(2),
    ) !== undefined

  test('goes to markdown when it asks for that', () => {
    for (const old of ['components', 'primitives'])
      expect(follow(`/docs/${old}.:extension(mdx?)`)).toBe(
        '/docs/introduction.:extension',
      )
  })

  // Every address the old site's sidebar and redirects had.
  test.each([
    '/docs',
    '/docs/intro',
    '/docs/getting-started',
    '/docs/feedback',
    '/docs/components',
    '/docs/primitives',
    '/docs/data-table-filter',
    '/docs/select',
    '/docs/context-menu',
    '/docs/combobox',
    '/docs/video-player',
    ...['dropdown-menu', 'command-menu', 'suggestion-menu'].flatMap((menu) => [
      `/docs/${menu}`,
      `/docs/${menu}/api-reference`,
      `/docs/components/${menu}`,
      `/docs/primitives/${menu}`,
      `/docs/primitives/${menu}/api-reference`,
    ]),
    '/filters',
    ...[
      'introduction',
      'installation',
      'quick-start',
      'examples',
      'blocks',
      'components/filter',
      'core/overview',
      'core/anatomy',
      'core/concepts',
      'column-builder',
      'instance',
      'state-management',
      'faceted-values',
      'option-columns',
      'columns',
      'operators',
      'actions',
      'filtering-data',
      'i18n',
      'integrations/tanstack-table',
      'integrations/nuqs',
    ].map((name) => `/docs/filters/${name}`),
  ])('%s still leads to its page', (address) => {
    expect(isPage(follow(address))).toBe(true)
  })

  test('of a menu leads to its page in the look it was for', () => {
    expect(follow('/docs/components/dropdown-menu')).toBe('/docs/dropdown-menu')
    expect(follow('/docs/primitives/dropdown-menu')).toBe(
      '/docs/dropdown-menu?styles=unstyled',
    )
    expect(follow('/docs/primitives/dropdown-menu/api-reference')).toBe(
      '/docs/reference/dropdown-menu',
    )
  })

  test('/changelog leads to the newest entry', () => {
    const newest = changelogEntries.toSorted(
      (a, b) => +b.content.publishedAt - +a.content.publishedAt,
    )[0]
    expect(follow('/changelog')).toBe(newest?.url)
  })
})
