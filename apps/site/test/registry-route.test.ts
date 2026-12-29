import { NextRequest } from 'next/server'
import { expect, test } from 'vitest'
import { GET } from '../app/r/[...slug]/route'

const get = (...slug: string[]) =>
  GET(new NextRequest('https://ui.bazza.dev/r'), {
    params: Promise.resolve({ slug }),
  })

test('an item is served by its name', async () => {
  const response = await get('filters')
  expect(response.status).toBe(200)
  expect(await response.json()).toMatchObject({ name: 'filters' })
})

test.each([
  '../../../vercel',
  '../../../package',
  '../base/filters',
])("a name can't lead out of the registry: %s", async (name) => {
  expect((await get(name)).status).toBe(404)
})
