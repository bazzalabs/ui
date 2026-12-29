import { describe, expect, test } from 'vitest'
import { arrange, showsPrivatePages } from '../lib/arrange'
import { checkNav } from '../lib/nav'
import { type PageMeta, pageMeta } from '../lib/page-format'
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
  const nav = [{ title: 'Basics', pages: ['introduction', 'select'] }]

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
  content: { audience },
})

test("a page's place is in its section, beside its neighbours and under its parent", () => {
  const { findPage, placeOf } = arrange(
    [
      { title: 'Basics', pages: ['introduction'] },
      { title: 'Menus', pages: ['menu', 'menu/search', 'select'] },
    ],
    [page('introduction'), page('menu'), page('menu/search'), page('select')],
    true,
  )
  const at = (address: string) => {
    const found = findPage(address.split('/'))
    if (!found) throw new Error(`no page at /docs/${address}`)
    return placeOf(found)
  }
  expect(at('menu')).toMatchObject({
    section: 'Menus',
    parent: undefined,
    previous: { url: '/docs/introduction' },
    next: { url: '/docs/menu/search' },
  })
  expect(at('menu/search')).toMatchObject({
    parent: { url: '/docs/menu' },
    previous: { url: '/docs/menu' },
    next: { url: '/docs/select' },
  })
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
  const urls = (pages: readonly { url: string }[]) =>
    pages.map(({ url }) => url)

  test('is nowhere when private pages are hidden', () => {
    const { sidebar, findPage, pageParams, placeOf } = arrange(
      nav,
      written,
      false,
    )
    expect(sidebar.map(({ title, pages }) => [title, urls(pages)])).toEqual([
      ['Basics', ['/docs/introduction', '/docs/select']],
    ])
    expect(findPage(['draft'])).toBeUndefined()
    expect(pageParams()).toEqual([
      { slug: ['select'] },
      { slug: ['introduction'] },
    ])
    const introduction = findPage(['introduction'])
    expect(introduction && placeOf(introduction).next?.url).toBe('/docs/select')
  })

  test('has its place when they are shown', () => {
    const { sidebar, findPage, placeOf } = arrange(nav, written, true)
    expect(sidebar.map(({ title }) => title)).toEqual(['Basics', 'Internal'])
    expect(findPage(['secret'])).toBeDefined()
    const introduction = findPage(['introduction'])
    expect(introduction && placeOf(introduction).next?.url).toBe('/docs/draft')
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
    findPage(address.replace(/\?.*/, '').split('/').slice(2)) !== undefined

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
