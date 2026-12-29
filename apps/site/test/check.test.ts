import { describe, expect, test, vi } from 'vitest'
import { checkCoverage } from '../check/coverage'
import { checkPage, sentencesOf } from '../check/page'
import { checkSite } from '../check/site'
import { isNew } from '../lib/page-format'

vi.mock(import('../check/words'), async (original) => {
  const words = await original()
  return { ...words, privateWords: new Set([words.hashOf('umbrella')]) }
})

const page = (body: string, meta: Record<string, string> = {}) => {
  const fields = {
    title: 'Items',
    summary: 'Give a menu its rows.',
    kind: 'guide',
    covers: '[]',
  }
  const lines = Object.entries({ ...fields, ...meta }).map(
    ([key, value]) => `${key}: ${value}`,
  )
  return `---\n${lines.join('\n')}\n---\n\n${body}\n`
}
const rules = (body: string, meta?: Record<string, string>) =>
  checkPage(page(body, meta)).problems.map(({ rule }) => rule)
const words = (count: number) =>
  Array.from({ length: count }, () => 'word').join(' ')

test('a page that follows the guide has no problems', () => {
  const body = `bazza/ui menus are made of **items**. An item is one row.

<Example name="dropdown-menu/basic" summary="A menu with three rows." />

<Install menu="dropdown-menu" />

## Add an item

Give it a value:

\`\`\`tsx title="src/view-menu.tsx"
<DropdownMenu.Item value="zoom" />
\`\`\`

<Unstyled>Style it as you like:</Unstyled>

\`\`\`css
.Item { color: red }
\`\`\`

<Tabs>
<Tab name="Default">

Rows come from \`cmdk\`.

</Tab>
<Tab name="Dropdown Menu">

Rows come from our menu.

</Tab>
</Tabs>

Press <kbd>Enter</kbd> to pick it. See [adding one](#add-an-item).`
  expect(checkPage(page(body)).problems).toEqual([])
})

test('a problem names its line, also inside a paragraph', () => {
  expect(
    checkPage(page('Fine.\n\nThis is\na powerful menu.')).problems,
  ).toEqual([
    {
      line: 11,
      rule: 'sales-word',
      message: 'Cut "powerful", or say what it does',
    },
  ])
})

test.each<[string, string, string]>([
  ['a sentence over 30 words', `${words(31)}.`, 'long-sentence'],
  [
    'five sentences in a paragraph',
    'One. Two. Three. Four. Five.',
    'long-paragraph',
  ],
  [
    'long sentences on average',
    `${words(16)}.\n\n`.repeat(10),
    'average-sentence',
  ],
  ['an em dash', 'Fast — and small.', 'em-dash'],
  ['filler', 'Note that it closes.', 'filler'],
  ['another name for one of our terms', 'The active item is blue.', 'term'],
  ['one that wraps over two lines', 'These are nested\nmenus.', 'term'],
  ['our name in capitals', 'Bazza UI has menus.', 'product-name'],
  ['a private app', 'Umbrella uses this.', 'private-name'],
  ['an issue id in code', 'Run it:\n\n```sh\n# UI-12\n```', 'private-name'],
  ['a title as a heading', '# Items', 'heading'],
  ['a fourth level of heading', '#### Deep', 'heading'],
  ['the same heading twice', '## Add\n\nOne.\n\n## Add\n\nTwo.', 'heading'],
  [
    'a heading that is hidden with its text',
    '<Styled>\n\n## Add\n\n</Styled>',
    'heading',
  ],
  [
    'TypeScript without a file name',
    'Declare it:\n\n```ts\nconst a = 1\n```',
    'code-title',
  ],
  [
    'a sample in a language nothing compiles',
    'Declare it:\n\n```typescript\nconst a = 1\n```',
    'code-language',
  ],
  ['code nobody introduced', '## Add\n\n```sh\nbun add x\n```', 'code-intro'],
  [
    'code right after other code',
    'Run both:\n\n```sh\na\n```\n\n```sh\nb\n```',
    'code-intro',
  ],
  ['a component there is not', '<Callout>Careful.</Callout>', 'component'],
  ['an import', "import { A } from './a'", 'component'],
  ['an expression', 'There are {count} rows.', 'component'],
  [
    'an example without a summary',
    '<Example name="dropdown-menu/basic" />',
    'example',
  ],
  [
    'a sales word in a summary',
    '<Example name="dropdown-menu/basic" summary="A powerful menu." />',
    'sales-word',
  ],
  ['a menu that cannot be installed', '<Install menu="menubar" />', 'install'],
  ['a tab on its own', '<Tab name="One">\n\nOne.\n\n</Tab>', 'tabs'],
  [
    'a single tab',
    '<Tabs>\n<Tab name="One">\n\nOne.\n\n</Tab>\n</Tabs>',
    'tabs',
  ],
  [
    'text beside the tabs',
    '<Tabs>\n<Tab name="One">\n\nOne.\n\n</Tab>\n\nTwo.\n\n</Tabs>',
    'tabs',
  ],
  [
    'two tabs with one name',
    '<Tabs>\n<Tab name="One">\n\nOne.\n\n</Tab>\n<Tab name="One">\n\nTwo.\n\n</Tab>\n</Tabs>',
    'tabs',
  ],
  ['markdown that cannot be read', '<Styled>Open', 'mdx'],
])('%s is a problem', (_, body, rule) => {
  expect(rules(body)).toContain(rule)
})

test.each<[string, string]>([
  ['thirty words', `${words(30)}.`],
  ['four sentences', 'One. Two. Three. Four.'],
  ['code with dots in a short sentence', 'Call `a.b()`. Then `c.d()`.'],
  ['a longer word that holds a cut one', 'It simplifies saving.'],
  ['a link to the repository', 'See https://github.com/kianbazza/ui.'],
  ['our name starting a sentence', 'It works. bazza/ui does it.'],
])('%s is fine', (_, body) => {
  expect(rules(body)).toEqual([])
})

test('sentences end at their full stop, whatever follows', () => {
  expect(
    sentencesOf('Say "yes." Then go. code does it. Version 1.2 is out.'),
  ).toEqual(['Say "yes."', 'Then go.', 'code does it.', 'Version 1.2 is out.'])
})

describe('frontmatter', () => {
  test.each([
    ['an unknown kind', { kind: 'blog' }, 6, /^kind: /],
    ['an unknown menu', { menus: '[menubar]' }, 6, /^menus.0: /],
    [
      'a prop named another way',
      { covers: '["Item#value"]' },
      5,
      /^covers.0: /,
    ],
    ['tiers', { tiers: '[components]' }, 6, /^tiers: /],
    ['YAML that cannot be read', { covers: '[' }, 6, /./],
  ])('is refused with %s, at its line', (_, meta, line, message) => {
    const [problem] = checkPage(page('Fine.', meta)).problems
    expect(problem).toMatchObject({
      rule: 'frontmatter',
      message: expect.stringMatching(message),
    })
    expect(problem?.line).toBeLessThanOrEqual(line)
    expect(problem?.line).toBeGreaterThan(1)
  })

  test('with a kind makes a page new, and nothing in its text does', () => {
    expect(isNew(page('Fine.'))).toBe(true)
    expect(isNew('---\ntitle: Items\n---\n\nkind: guide')).toBe(false)
  })
})

describe('a tutorial', () => {
  const tutorial = (body: string) => rules(body, { kind: 'tutorial' })

  test('ends with what to read next, and why', () => {
    expect(
      tutorial('## Next\n\n- [Items](/docs/items) shows what a row can do.'),
    ).toEqual([])
  })

  test.each([
    ['nothing', '## Add a menu\n\nDo it.'],
    ['a link without a reason', '## Next\n\n- [Items](/docs/items)'],
    ['a reason without a link', '## Next\n\nRead on about rows.'],
    ['an empty list', '## Next'],
  ])('is refused with %s', (_, body) => {
    expect(tutorial(body)).toEqual(['tutorial'])
  })
})

describe('what a page points at', () => {
  const problemsWith = (body: string) =>
    checkSite(
      new Map([
        ['start', page(body)],
        ['menus/items', page('## Add a row\n\nDo it.')],
      ]),
      {
        comingPages: new Set(['menus/focus']),
        reference: new Map([['reference/select', new Set(['item.value'])]]),
        hasExample: (path) =>
          [
            'styled/dropdown-menu/basic',
            'unstyled/dropdown-menu/basic',
            'styled/dropdown-menu/new',
            'styled/filters/bar',
          ].includes(path),
      },
    ).problems.map(({ page, message }) => `${page}: ${message}`)
  const linking = (url: string) => problemsWith(`Read [items](${url}).`)

  test.each([
    '/docs/menus/items',
    '/docs/menus/items#add-a-row',
    '/docs/menus/focus#what-tab-does',
    '/docs/reference/select#item.value',
    '/',
    '/changelog/latest',
    'https://example.com',
  ])('can be %s', (url) => {
    expect(linking(url)).toEqual([])
  })

  test.each([
    ['/docs/nowhere', "start: There's no page at /docs/nowhere"],
    ['/docs/menus/items#gone', 'start: /docs/menus/items has nothing at #gone'],
    ['/docs/reference/select#item.gone', 'has nothing at #item.gone'],
    ['#gone', 'start: This page has nothing at #gone'],
    ['/menus/items', 'start: Link to "/menus/items" by its address'],
    ['./items.mdx', 'start: Link to "./items.mdx" by its address'],
    ['http://example.com', 'start: Link to "http://example.com" by its'],
  ])("can't be %s", (url, message) => {
    expect(linking(url)[0]).toContain(message)
  })

  test("an example has to exist, and a menu's in both looks", () => {
    const showing = (name: string) =>
      problemsWith(`<Example name="${name}" summary="A menu." />`)
    expect(showing('dropdown-menu/basic')).toEqual([])
    expect(showing('filters/bar')).toEqual([])
    expect(showing('dropdown-menu/new')).toEqual([
      expect.stringContaining('no unstyled version'),
    ])
    expect(showing('filters/gone')).toEqual([
      expect.stringContaining('styled/filters/gone/index.tsx'),
    ])
  })
})

describe('what the packages export', () => {
  const names = [
    'DropdownMenu.Item',
    'DropdownMenu.Item.keywords',
    'ContextMenu.Item',
    'ContextMenu.Item.keywords',
    'CommandMenu.Root.debug',
    'createHandle',
  ]
  const api = new Map([
    ...names.map((name) => [name, name] as const),
    ['makeHandle', 'createHandle'],
  ])
  const reference = [{ reason: 'Internal.', names: ['Root.debug'] }]
  const covering = (
    covers: string,
    body: string,
    uncovered: string[] = [],
    notTaught = reference,
  ) => {
    const { checked } = checkSite(
      new Map([
        [
          'start',
          page(body, { menus: '[dropdown-menu, context-menu]', covers }),
        ],
      ]),
      { comingPages: new Set(), reference: new Map(), hasExample: () => true },
    )
    return checkCoverage(checked, api, uncovered, notTaught)
  }

  test('is explained for each menu a page is about, a prop apart from its part', () => {
    const { problems, missing, stale } = covering(
      '[Item, makeHandle]',
      'Use `Item` and `makeHandle`.',
      ['DropdownMenu.Item.keywords'],
    )
    expect(problems).toEqual([])
    expect(missing).toEqual(['ContextMenu.Item.keywords'])
    expect(stale).toEqual({ uncovered: [], notTaught: [] })
  })

  test('has to exist, and to be on the page', () => {
    expect(
      covering('[Item.colour, Item.keywords]', 'Use `Item`.').problems,
    ).toEqual([
      {
        page: 'start',
        line: 5,
        rule: 'covers',
        message: expect.stringContaining('Nothing exports Item.colour'),
      },
      {
        page: 'start',
        line: 5,
        rule: 'covers',
        message: expect.stringContaining('never writes `keywords`'),
      },
    ])
  })

  test('is explained as the prop of its part', () => {
    const messages = (body: string) =>
      covering('[Item.keywords]', body).problems.map(({ message }) => message)
    expect(messages('Set `keywords` on `Item`.')).toEqual([])
    expect(messages('Set `keywords`.')).toEqual([
      expect.stringContaining('never writes `Item`'),
    ])
    expect(messages('Set `Item.keywords`.')).toEqual([])
    for (const other of ['issue.', 'issue?.', 'issues[0].'])
      expect(messages(`Give an \`Item\` the \`${other}keywords\`.`)).toEqual([
        expect.stringContaining('never writes `keywords`'),
      ])
  })

  test('leaves the lists when it is explained or gone', () => {
    const { stale } = covering(
      '[Item]',
      'Use `Item`.',
      ['DropdownMenu.Item', 'DropdownMenu.Gone', 'createHandle'],
      [...reference, { reason: 'Old.', names: ['Item', 'Gone'] }],
    )
    expect(stale).toEqual({
      uncovered: ['DropdownMenu.Item', 'DropdownMenu.Gone'],
      notTaught: ['Item', 'Gone'],
    })
  })
})
