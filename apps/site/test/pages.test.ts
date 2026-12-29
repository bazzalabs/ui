import { describe, expect, test } from 'vitest'
import { arrange, showsPrivatePages } from '../lib/arrange'
import { checkNav } from '../lib/nav'
import { type PageMeta, pageMeta } from '../lib/page-format'
import { redirects } from '../lib/redirects'
import { changelogEntries, findPage } from '../lib/source'

describe("a page's frontmatter", () => {
  const page = { title: 'Select', summary: 'Pick one of a list.' }

  test('makes a page public unless it says otherwise', () => {
    expect(pageMeta.parse(page).audience).toBe('public')
    expect(pageMeta.parse({ ...page, audience: 'private' }).audience).toBe(
      'private',
    )
  })

  test.each([
    ['no summary', { ...page, summary: undefined }],
    ['an unknown audience', { ...page, audience: 'preview' }],
    ["a field we don't know", { ...page, section: 'Basics' }],
  ])('is refused with %s', (_, meta) => {
    expect(pageMeta.safeParse(meta).success).toBe(false)
  })
})

describe('the sidebar', () => {
  const nav = [{ title: 'Basics', pages: ['introduction', 'select'] }]

  test('names every page once, or leaves it out on purpose', () => {
    expect(() =>
      checkNav(nav, ['old'], ['select', 'old', 'introduction']),
    ).not.toThrow()
  })

  test('is refused when a page is missing from it', () => {
    expect(() => checkNav(nav, [], ['introduction', 'select', 'menu'])).toThrow(
      'the page "menu" is missing',
    )
  })

  test.each([
    ['nav', nav, []],
    ['unlisted', nav.slice(1), ['introduction', 'select']],
  ])("is refused when %s names a page that doesn't exist", (_, nav, unlisted) => {
    expect(() => checkNav(nav, unlisted, ['introduction'])).toThrow(
      '"select" isn\'t a page',
    )
  })

  test.each([
    ['twice', [...nav, ...nav], []],
    ['and leaves it out', nav, ['select']],
  ])('is refused when it names a page %s', (_, nav, unlisted) => {
    expect(() => checkNav(nav, unlisted, ['introduction', 'select'])).toThrow(
      '"select" is there more than once',
    )
  })
})

type Content = Pick<PageMeta, 'audience' | 'tiers'>

const page = (name: string, content: Partial<Content> = {}) => ({
  name,
  content: { audience: 'public', ...content } satisfies Content,
})

describe('a page with tiers', () => {
  const nav = [
    { title: 'Basics', pages: ['introduction'] },
    { title: 'Menus', pages: ['menu', 'menu/api-reference', 'select'] },
  ]
  const written = [
    page('introduction'),
    page('menu', { tiers: ['components', 'primitives'] }),
    page('menu/api-reference', { tiers: ['primitives'] }),
    page('select'),
    page('old'),
  ]
  const { sidebar, findPage, pageParams, placeOf } = arrange(
    nav,
    ['old'],
    written,
    true,
  )
  const at = (address: string) => {
    const found = findPage(address.split('/'))
    if (!found) throw new Error(`no page at /docs/${address}`)
    return found
  }

  test('has an address in each, and none without', () => {
    expect(at('components/menu').tier).toBe('components')
    expect(at('primitives/menu').tier).toBe('primitives')
    expect(findPage(['menu'])).toBeUndefined()
    expect(findPage(['components', 'menu', 'api-reference'])).toBeUndefined()
    expect(pageParams()).toContainEqual({ slug: ['primitives', 'menu'] })
  })

  test('is known by its first one', () => {
    expect(at('primitives/menu').canonical).toBe('/docs/components/menu')
    expect(at('primitives/menu/api-reference').canonical).toBe(
      '/docs/primitives/menu/api-reference',
    )
    expect(at('select').canonical).toBe('/docs/select')
  })

  test('turns to the pages of its own tier', () => {
    expect(placeOf(at('components/menu'))).toMatchObject({
      section: 'Menus',
      previous: { url: '/docs/introduction' },
      next: { url: '/docs/select' },
    })
    expect(placeOf(at('primitives/menu/api-reference'))).toMatchObject({
      parent: { url: '/docs/primitives/menu' },
      previous: { url: '/docs/primitives/menu' },
      next: { url: '/docs/select' },
    })
  })

  test('left out of the sidebar still has its address', () => {
    expect(
      sidebar.flatMap(({ pages }) => pages.map(({ name }) => name)),
    ).not.toContain('old')
    expect(pageParams()).toContainEqual({ slug: ['old'] })
    expect(placeOf(at('old'))).toEqual({})
  })
})

describe('a private page', () => {
  const nav = [
    { title: 'Basics', pages: ['introduction', 'draft', 'select'] },
    { title: 'Internal', pages: ['secret'] },
  ]
  const written = [
    page('secret', { audience: 'private' }),
    page('select'),
    page('draft', { audience: 'private', tiers: ['components', 'primitives'] }),
    page('introduction'),
    page('old', { audience: 'private' }),
  ]
  const urls = (pages: readonly { url: string }[]) =>
    pages.map(({ url }) => url)

  test('is nowhere when private pages are hidden', () => {
    const { sidebar, findPage, pageParams, placeOf } = arrange(
      nav,
      ['old'],
      written,
      false,
    )
    expect(sidebar.map(({ title, pages }) => [title, urls(pages)])).toEqual([
      ['Basics', ['/docs/introduction', '/docs/select']],
    ])
    expect(findPage(['components', 'draft'])).toBeUndefined()
    expect(findPage(['old'])).toBeUndefined()
    expect(pageParams()).toEqual([
      { slug: ['select'] },
      { slug: ['introduction'] },
    ])
    const introduction = findPage(['introduction'])
    expect(introduction && placeOf(introduction).next?.url).toBe('/docs/select')
  })

  test('has its place when they are shown', () => {
    const { sidebar, findPage, placeOf } = arrange(nav, ['old'], written, true)
    expect(sidebar.map(({ title }) => title)).toEqual(['Basics', 'Internal'])
    expect(findPage(['old'])).toBeDefined()
    const introduction = findPage(['introduction'])
    expect(introduction && placeOf(introduction).next?.url).toBe(
      '/docs/components/draft',
    )
  })

  test('still needs its place in nav.ts when it is hidden', () => {
    expect(() => arrange(nav.slice(0, 1), ['old'], written, false)).toThrow(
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
  const follow = (
    address: string,
    isNew = (page: string) => Boolean(findPage([page])?.content.kind),
  ): string => {
    const found = redirects(isNew).find(({ source }) => source === address)
    return found ? follow(found.destination, isNew) : address
  }
  const isPage = (address: string) =>
    findPage(address.replace(/\?.*/, '').split('/').slice(2)) !== undefined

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

  test('of a menu leads to its new page once it has one, in the look it was for', () => {
    const isNew = (page: string) => page === 'dropdown-menu'
    const from = (address: string) => follow(address, isNew)
    expect(from('/docs/dropdown-menu')).toBe('/docs/dropdown-menu')
    expect(from('/docs/components/dropdown-menu')).toBe('/docs/dropdown-menu')
    expect(from('/docs/primitives/dropdown-menu')).toBe(
      '/docs/dropdown-menu?styles=unstyled',
    )
    expect(from('/docs/primitives/dropdown-menu/api-reference')).toBe(
      '/docs/reference/dropdown-menu',
    )
    expect(from('/docs/command-menu')).toBe('/docs/components/command-menu')
  })

  test('/changelog leads to the newest entry', () => {
    const newest = changelogEntries.toSorted(
      (a, b) => +b.content.publishedAt - +a.content.publishedAt,
    )[0]
    expect(follow('/changelog')).toBe(newest?.url)
  })
})
