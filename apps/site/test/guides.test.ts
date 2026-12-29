import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { NextRequest } from 'next/server'
import { expect, test } from 'vitest'
import { type CheckedPage, checkPage } from '../check/page'
import { compile } from '../check/project'
import { prepareSamples } from '../check/samples'
import { inSidebar, MENU_COOKIE } from '../lib/chosen-menu'
import { contentOf } from '../lib/content'
import { headingsIn, tellGuide } from '../lib/guides'
import { pageMarkdown } from '../lib/markdown'
import { has } from '../lib/menu-api'
import { type Menu, menuNames, menus } from '../lib/menus'
import { referenceAnchors } from '../lib/reference-data'
import { withoutPlaces } from '../lib/retell'
import { allPages, findPage } from '../lib/source'
import { proxy } from '../proxy'

const site = resolve(import.meta.dirname, '..')
const guides = readdirSync(join(site, 'content/docs/menus')).map(
  (file) => `menus/${file.replace(/\.mdx$/, '')}`,
)

const tell = (name: string, menu: Menu) => {
  const told = tellGuide(name, menu)
  if (!told) throw new Error(`${name} isn't told for each menu`)
  return told
}

const tagOf = (menu: Menu) => menuNames[menu].replace(' ', '')

/** Each guide as a reader of each menu gets it, checked like the pages in `content/docs`. */
const pages = guides.flatMap((name) =>
  inSidebar.map((menu) => {
    const told = tell(name, menu)
    const { text, places } = withoutPlaces(told.text)
    const page: CheckedPage = checkPage(
      `---\ntitle: A guide\nsummary: ${JSON.stringify(told.summary ?? 'What it does.')}\nkind: guide\ncovers: []\n---\n${text}`,
    )
    return {
      id: `${name} ${menu}`,
      name,
      menu,
      told,
      page,
      anchors: new Set([...page.anchors, ...places]),
    }
  }),
)

const anchorsOf = (name: string, menu: Menu) =>
  pages.find((page) => page.name === name && page.menu === menu)?.anchors

test('a guide keeps to our style for each menu, and its code compiles', () => {
  const problems = pages.flatMap(({ id, page }) =>
    page.problems.map(
      ({ line, rule, message }) => `${id}:${line} ${rule}: ${message}`,
    ),
  )
  const samples = prepareSamples(
    new Map(pages.map(({ id, page: { blocks } }) => [id, blocks])),
  )
  const broken = compile(samples.files, samples.read).map(
    ({ page, line, message }) => `${page}:${line} ${message}`,
  )
  expect([...problems, ...broken]).toEqual([])
}, 30_000)

test("a guide's examples are of its menu, in both looks", () => {
  const wrong = pages.flatMap(({ id, told, page }) =>
    page.examples.flatMap(({ name }) => [
      ...(name.startsWith(`${told.menu}/`) ? [] : [`${id} shows ${name}`]),
      ...['styled', 'unstyled']
        .filter(
          (look) =>
            !existsSync(
              join(site, 'registry/examples', look, name, 'index.tsx'),
            ),
        )
        .map((look) => `${id}: there's no ${look} ${name}`),
    ]),
  )
  expect(wrong).toEqual([])
})

test("a guide's links lead somewhere for each menu", () => {
  const wrong = pages.flatMap(({ id, name, menu, page }) =>
    page.links
      .filter(({ url }) => /^(?:#|\/docs\/)/.test(url))
      .flatMap(({ url }) => {
        const { pathname, searchParams, hash } = new URL(
          url,
          `https://ui.bazza.dev/docs/${name}`,
        )
        const to = pathname.replace('/docs/', '')
        if (!findPage(to.split('/'))) return `${id}: ${url} isn't a page`
        const anchors =
          anchorsOf(to, (searchParams.get('menu') as Menu | null) ?? menu) ??
          referenceAnchors.get(to)
        const anchor = hash.slice(1)
        return !anchor || !anchors || anchors.has(anchor)
          ? []
          : `${id}: ${url} has no such heading`
      }),
  )
  expect(wrong).toEqual([])
})

test('other pages link to parts of a guide that it has for each menu', () => {
  const wrong = allPages.flatMap(({ name, content }) => {
    if (content.kind === 'reference' || name.startsWith('menus/')) return []
    const { links } = checkPage(
      readFileSync(join(site, 'content/docs', `${name}.mdx`), 'utf8'),
    )
    // A menu's own page makes the guides about that menu.
    const own = menus.find((menu) => menu === name)
    return links.flatMap(({ url }) => {
      const [, to, anchor] = /^\/docs\/(menus\/[\w-]+)#(.+)$/.exec(url) ?? []
      if (!to || !anchor) return []
      return (own ? [own] : inSidebar)
        .filter((menu) => !anchorsOf(to, menu)?.has(anchor))
        .map((menu) => `${name}: ${url} isn't there for ${menu}`)
    })
  })
  expect(wrong).toEqual([])
})

test("the sidebar's headings are the page's", async () => {
  for (const { name, menu, told } of pages) {
    const page = findPage(name.split('/'))
    if (!page) throw new Error(`${name} isn't a page`)
    const { toc } = await contentOf(page, menu)
    expect(
      headingsIn(told).map(({ url }) => url),
      `${name} ${menu}`,
    ).toEqual(toc.filter(({ depth }) => depth === 2).map(({ url }) => url))
  }
}, 30_000)

test("a menu that hasn't got it gets a note, and the guide for another", () => {
  const told = tell('menus/submenus', 'select')
  expect(told.menu).toBe('dropdown-menu')
  expect(told.offered).toEqual(['dropdown-menu', 'context-menu'])
  expect(told.text).toMatch(
    /^> \*\*Select has no submenus\*\*, so this page is about Dropdown Menu\./,
  )
  expect(tell('menus/submenus', 'context-menu').text).not.toMatch(/^>/)
})

test("a guide's own text names no other menu in its code", () => {
  const wrong = pages.flatMap(({ id, told, page }) =>
    page.blocks
      .flatMap(({ value }) => [
        ...value.matchAll(/<(\w+)\.(?:Root|Item|List|Popup)\b/g),
      ])
      .filter(
        ([, part = '']) =>
          part !== tagOf(told.menu) &&
          inSidebar.some((menu) => tagOf(menu) === part),
      )
      .map(([tag]) => `${id} has ${tag}`),
  )
  expect([...new Set(wrong)]).toEqual([])
})

// `Items` is the component a reader writes, and a part of some menus.
test('a guide names no part its menu lacks', () => {
  const wrong = pages.flatMap(({ id, told }) =>
    [...told.text.matchAll(/`(?!Items`)([A-Z]\w+)`/g)].flatMap(
      ([, part = '']) =>
        inSidebar.some((menu) => has(menu, part)) && !has(told.menu, part)
          ? `${id}: ${part}`
          : [],
    ),
  )
  expect([...new Set(wrong)]).toEqual([])
})

test('the markdown of a guide can be asked for by menu', async () => {
  const request = (url: string, headers = {}) =>
    proxy(new NextRequest(`https://ui.bazza.dev${url}`, { headers }))
  expect(
    request('/docs/menus/search.md?menu=select').headers.get(
      'x-middleware-rewrite',
    ),
  ).toMatch(/\/md\/menus\/search\/for\/select/)
  expect(
    request('/docs/menus/search.md?menu=gone').headers.get(
      'x-middleware-rewrite',
    ),
  ).not.toContain('/for/')
  const search = findPage(['menus', 'search'])
  if (!search) throw new Error('There is no such guide')
  const markdown = await pageMarkdown(search, 'combobox')
  expect(markdown).toContain('<Combobox.Root')
  expect(markdown).not.toMatch(/<DropdownMenu|<span/)
})

test('the menu in an address is kept, and the page it opens has it', () => {
  const answer = (url: string) =>
    proxy(
      new NextRequest(`https://ui.bazza.dev${url}`, {
        headers: { cookie: `${MENU_COOKIE}=combobox; theme=dark` },
      }),
    )
  const asked = answer('/docs/menus/search?menu=select')
  expect(asked.cookies.get(MENU_COOKIE)?.value).toBe('select')
  const read = asked.headers.get('x-middleware-request-cookie')
  expect(read).toContain(`${MENU_COOKIE}=select`)
  expect(read).toContain('theme=dark')
  for (const path of ['/docs/menus/search?menu=gone', '/docs/select'])
    expect(answer(path).headers.has('set-cookie')).toBe(false)
})
