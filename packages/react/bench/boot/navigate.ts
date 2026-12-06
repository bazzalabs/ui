/**
 * How `bench:boot` and `bench:fixtures-snapshot` find their way around the
 * fixtures (and their floors), so both drive the same rows the same way.
 */
import type { Page } from 'playwright'
import { info, ROWS, step } from './harness.js'

/** ⌘K on a Mac, Ctrl+K elsewhere, as Ship's shortcut takes it. */
export const OPEN_COMMAND_K = 'ControlOrMeta+k'

/** A popup's first row: what an open shows. */
export const FIRST_ROW = ROWS

/** The crumb over an open page's search box (`command-k`'s `SearchBox`). */
export const PAGE_CRUMB = '.well > .crumb'

export async function crumb(page: Page): Promise<string | null> {
  const crumbs = page.locator(PAGE_CRUMB)
  return (await crumbs.count()) === 0
    ? null
    : await crumbs.first().textContent()
}

/** The keys from the first page's first row to Go to chat… (a disabled row is passed over). */
export async function arrowsToGoToChat(page: Page): Promise<string[]> {
  const rows = (await info(page)).rows ?? []
  const at = rows.indexOf('Go to chat…')
  if (at < 0) throw new Error('No Go to chat… among the first page rows')
  return Array<string>(at).fill('ArrowDown')
}

/** Throws unless the highlighted row is Go to chat…. */
export async function expectGoToChatHighlighted(page: Page) {
  const highlighted = await page
    .locator('[data-highlighted]')
    .first()
    .textContent()
  if (!highlighted?.startsWith('Go to chat…')) {
    throw new Error(`Expected Go to chat… highlighted, found "${highlighted}"`)
  }
}

/** A filter property's row at the root, by its exact name. */
export const propertyRow = (page: Page, name: string) =>
  page.getByRole('menuitem', { name, exact: true })

/** A submenu's search box, by its placeholder (`Repository…`, `Region 1…`). */
export const submenuSearch = (page: Page, name: string) =>
  page.locator(`input[placeholder="${name}…"]`)

export const REPOSITORY_SEARCH = 'Repository'

/** Whether this size's filter has Area, the made-up nested property (10x, 100x). */
export async function hasArea(page: Page) {
  return ((await info(page)).rows ?? []).includes('Area')
}

/** The pointer onto Area, then onto Region 1: its submenu open (untimed steps). */
export async function openRegion1(page: Page) {
  await step(page, () => propertyRow(page, 'Area').hover(), {
    start: 'pointer',
    visible: 'input[placeholder="Area…"]',
    what: 'the pointer onto Area',
  })
  await step(page, () => propertyRow(page, 'Region 1').hover(), {
    start: 'pointer',
    visible: 'input[placeholder="Region 1…"]',
    what: 'the pointer onto Region 1',
  })
  if ((await submenuSearch(page, 'Region 1').count()) === 0)
    throw new Error('Region 1 did not open')
}

/** Presses Escape until no menu row shows, and throws if one still does. */
export async function escapeUntilClosed(page: Page, tries = 4) {
  for (let at = 0; at < tries && (await page.locator(ROWS).count()) > 0; at++) {
    await step(page, () => page.keyboard.press('Escape'), {
      what: 'Escape, closing',
    })
  }
  const left = await page.locator(ROWS).count()
  if (left > 0) throw new Error(`The menu stayed open: ${left} rows show`)
}
