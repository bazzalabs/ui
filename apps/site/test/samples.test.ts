import { expect, test } from 'vitest'
import { apiOf } from '../check/api'
import { checkPage } from '../check/page'
import { compile } from '../check/project'
import {
  readReference,
  referenceFile,
  referenceSource,
} from '../check/reference'
import { prepareSamples } from '../check/samples'
import type { Menu } from '../lib/menus'

const block = (file: string, code: string, mark = '') =>
  `\`\`\`tsx title="${file}"${mark}\n${code}\n\`\`\`\n`

function checkSamples(
  pages: Record<string, string>,
  hasStyled?: (menu: Menu) => boolean,
) {
  const samples = prepareSamples(
    new Map(
      Object.entries(pages).map(([page, source]) => [
        page,
        checkPage(source).blocks,
      ]),
    ),
    hasStyled,
  )
  return compile(samples.files, samples.read)
}

const menu = (
  item: string,
) => `import { DropdownMenu } from '@/components/ui/dropdown-menu-preview'
import { issues } from './data'

export function IssueMenu({ close }: { close: () => void }) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger>{issues[0].title}</DropdownMenu.Trigger>
      ${item}
    </DropdownMenu.Root>
  )
}`
const useMenu = (props: string) => `import { IssueMenu } from './issue-menu'

export const menu = <IssueMenu ${props} />`

test('samples that match the packages have no problems', () => {
  expect(
    checkSamples({
      parts:
        block(
          'src/sort-menu.tsx',
          `<DropdownMenu.Item value="title" onSelect={() => setSort('title')}>
  Title
</DropdownMenu.Item>
<DropdownMenu.Separator />`,
        ) +
        block('src/sort-menu.tsx', 'const first = issues[0]') +
        block('src/sort-menu.tsx', 'updateIssue(first.id, { title: search })'),
      files:
        block('src/issue-menu.tsx', menu('')) +
        block('src/app.tsx', useMenu('close={() => {}}')),
      'part-of-a-file':
        block('src/issue-menu.tsx', menu('')) +
        block(
          'src/issue-menu.tsx',
          '<IssueMenu close={() => setOpen(false)} />',
        ),
      again:
        block('src/issue-menu.tsx', menu('')) +
        block('src/app.tsx', useMenu('close={() => {}}')) +
        block('src/issue-menu.tsx', menu('').replaceAll('close', 'onClose')) +
        block('src/app.tsx', useMenu('onClose={() => {}}')),
      'own-data':
        block(
          'src/data.ts',
          "import type { ReactNode } from 'react'\n\nexport const rows: ReactNode[] = []",
        ) +
        block('src/app.tsx', "import { rows } from './data'\n\nrows.length"),
      fragment: block('src/menu.tsx', 'closeOnClick={false}', ' fragment'),
      css: block(
        'src/menu.tsx',
        "import styles from './menu.module.css'\n\nexport const item = <div className={styles.Item} />",
      ),
    }),
  ).toEqual([])
})

test("a sample that doesn't match is reported once, at its page and line", () => {
  const problems = checkSamples({
    part: `One … two.\n\n${block('src/a.tsx', "// …\nsetSort('title')\nsetSort(1)")}`,
    prop: block('src/a.tsx', '<DropdownMenu.Item valu="title" />'),
    file: block('src/issue-menu.tsx', menu('<DropdownMenu.Nope />')),
    'a-name-nobody-imported': block(
      'src/app.tsx',
      `import { useState } from 'react'\n\nexport const count = issues.length`,
    ),
    'left-behind':
      block('src/issue-menu.tsx', menu('')) +
      block('src/app.tsx', useMenu('close={() => {}}')) +
      block('src/issue-menu.tsx', menu('').replaceAll('close', 'onClose')),
    unclosed: block('src/a.tsx', '<DropdownMenu.List>'),
    neither: block('src/a.tsx', 'closeOnClick={false} value="a"'),
  })
  const at = (page: string) =>
    problems
      .filter((problem) => problem.page === page)
      .map(({ line, message }) => [line, message])
  expect(at('part')).toEqual([[6, expect.stringContaining("'number'")]])
  expect(at('prop')).toEqual([[2, expect.stringContaining('valu')]])
  expect(at('file')).toEqual([[9, expect.stringContaining('Nope')]])
  expect(at('a-name-nobody-imported')).toEqual([
    [4, expect.stringContaining("'issues'")],
  ])
  expect(at('left-behind')).toEqual([[17, expect.stringContaining('close')]])
  expect(at('unclosed')).toEqual([[2, expect.stringContaining('closing tag')]])
  expect(at('neither')).toEqual([[2, expect.stringContaining('`fragment`')]])
})

test('a sample has to compile unstyled too', () => {
  const problems = checkSamples({
    'styled-only': block('src/a.tsx', '<DropdownMenu.List withScrollFade />'),
  })
  expect(problems).toMatchObject([
    {
      line: 2,
      message: expect.stringMatching(/^Only unstyled: .*withScrollFade/),
    },
  ])
})

test('a menu with no styled version is reported once, and still checked unstyled', () => {
  const problems = checkSamples(
    {
      select:
        block('src/a.tsx', '<Select.Item value="a" withNothing />') +
        block('src/b.tsx', '<Select.Item value="b" />'),
    },
    (menu) => menu !== 'select',
  )
  expect(problems).toEqual([
    {
      page: 'select',
      line: 1,
      rule: 'no-styled-menu',
      message: expect.stringContaining('registry/ui/select/index.tsx'),
    },
    {
      page: 'select',
      line: 2,
      rule: 'sample',
      message: expect.stringContaining('withNothing'),
    },
  ])
})

test('the names to explain come from the source, each prop under its part', () => {
  const api = apiOf(
    compile(new Map([[referenceFile, referenceSource]]), readReference),
  )
  const names = [...api.keys()]
  expect(names).toEqual(
    expect.arrayContaining([
      'DropdownMenu.Item',
      'DropdownMenu.Item.closeOnClick',
      'DropdownMenu.useItemContext',
      'DropdownMenu.createHandle',
      'Select.Item.textValue',
      'VideoPlayer.Root.playing',
      'Kbd.Root.keys',
      'createQueryLoader',
      'Filter.Menu.columns',
      'Filter.createOptionMenu',
      'useDataTableFilters.strategy',
      'createColumnConfigHelper.text',
      'createColumnConfigHelper.accessor',
      'actions.setFilterValue',
      'createTSTColumns',
    ]),
  )
  // Every part takes these, and `createDropdownMenuHandle` is `createHandle`.
  expect(names).not.toContain('DropdownMenu.Item.className')
  expect(names).not.toContain('DropdownMenu.Item.onClick')
  expect(names).not.toContain('createColumnConfigHelper.clone')
  expect(api.get('DropdownMenu.createDropdownMenuHandle')).toBe(
    'DropdownMenu.createHandle',
  )
})
