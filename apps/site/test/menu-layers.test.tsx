// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { act, cleanup, render } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import LayersMenu from '../components/menu-layers-menu'
import { looks } from '../lib/menus'

// Its classes don't matter here, and Vitest can't read the site's PostCSS settings.
vi.mock(
  '@/registry/examples/unstyled/dropdown-menu/build-search/index.module.css',
  () => ({ default: {} }),
)
afterEach(cleanup)

const page = readFileSync(
  join(process.cwd(), 'content/docs/build-a-menu.mdx'),
  'utf8',
)
const [, text = ''] = /<MenuLayers>(.*)<\/MenuLayers>/s.exec(page) ?? []
const names = [...text.matchAll(/^- `(\w+)`/gm)].map(([, name]) => name)

test.each(
  looks,
)('the text names each part of the %s menu that comes apart', async (look) => {
  const { container } = render(<LayersMenu look={look} />)
  await act(async () => {})
  const parts = [...container.querySelectorAll<HTMLElement>('[data-part]')].map(
    ({ dataset }) => dataset.part,
  )
  expect(names.toSorted()).toEqual([...new Set(parts)].toSorted())
})
