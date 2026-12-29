import { describe, expect, test } from 'vitest'
import { arrange, showsPrivatePages } from '../lib/arrange'
import { checkNav } from '../lib/nav'
import { pageMeta } from '../lib/page-format'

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

  test('names every page once', () => {
    expect(() => checkNav(nav, ['select', 'introduction'])).not.toThrow()
  })

  test('is refused when a page is missing from it', () => {
    expect(() => checkNav(nav, ['introduction', 'select', 'menu'])).toThrow(
      "content/docs/menu.mdx isn't in nav.ts",
    )
  })

  test("is refused when it names a page that doesn't exist", () => {
    expect(() => checkNav(nav, ['introduction'])).toThrow(
      '"select" is in nav.ts',
    )
  })

  test('is refused when it names a page twice', () => {
    expect(() =>
      checkNav([...nav, ...nav], ['introduction', 'select']),
    ).toThrow('more than once')
  })
})

describe('a private page', () => {
  const page = (name: string, audience: 'public' | 'private' = 'public') => ({
    name,
    content: { audience },
  })
  const introduction = page('introduction')
  const draft = page('menus/draft', 'private')
  const select = page('select')
  const secret = page('secret', 'private')
  const nav = [
    { title: 'Basics', pages: ['introduction', 'menus/draft', 'select'] },
    { title: 'Internal', pages: ['secret'] },
  ]
  const written = [secret, select, draft, introduction]

  test('is nowhere when private pages are hidden', () => {
    const { sidebar, findPage, pageParams, placeOf } = arrange(
      nav,
      written,
      false,
    )
    expect(sidebar).toEqual([
      { title: 'Basics', pages: [introduction, select] },
    ])
    expect(findPage(['menus', 'draft'])).toBeUndefined()
    expect(pageParams()).toEqual([
      { slug: ['introduction'] },
      { slug: ['select'] },
    ])
    expect(placeOf(introduction).next).toBe(select)
    expect(placeOf(select)).toEqual({
      section: 'Basics',
      previous: introduction,
      next: undefined,
    })
  })

  test('has its place when they are shown', () => {
    const { sidebar, findPage, pageParams, placeOf } = arrange(
      nav,
      written,
      true,
    )
    expect(sidebar.map(({ title }) => title)).toEqual(['Basics', 'Internal'])
    expect(findPage(['menus', 'draft'])).toBe(draft)
    expect(pageParams()).toContainEqual({ slug: ['menus', 'draft'] })
    expect(placeOf(introduction).next).toBe(draft)
  })

  test('still needs its place in nav.ts when it is hidden', () => {
    expect(() => arrange(nav.slice(0, 1), written, false)).toThrow(
      "content/docs/secret.mdx isn't in nav.ts",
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
