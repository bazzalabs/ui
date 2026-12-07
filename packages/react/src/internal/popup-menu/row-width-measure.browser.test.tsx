import { act, cleanup, render, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import { DropdownMenu } from '../../dropdown-menu/index.js'

/**
 * Every row's width is measured, rows that mount with the popup and later
 * ones, and goes on the popup (`--row-width`), never on the List: a
 * consumer's own `--row-width` on the List stays theirs.
 */

afterEach(cleanup)

const px = (value: string) => Number.parseFloat(value) || 0

/** A block `w` pixels wide, so a row's natural width is known. */
function Block({ w }: { w: number }) {
  return <span style={{ display: 'inline-block', width: w, height: 10 }} />
}

function Menu({
  late = false,
  measure = true,
  plain,
}: {
  late?: boolean
  measure?: boolean
  plain: boolean
}) {
  return (
    <DropdownMenu.Root defaultOpen>
      <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Positioner>
          <DropdownMenu.Popup data-testid="popup">
            <DropdownMenu.Surface>
              <DropdownMenu.List data-testid="list" measureRowWidth={measure}>
                {plain ? (
                  <>
                    <DropdownMenu.Item>Short</DropdownMenu.Item>
                    <DropdownMenu.Item data-testid="longest">
                      A considerably longer row label here
                    </DropdownMenu.Item>
                    <DropdownMenu.Item value="v">Mid label</DropdownMenu.Item>
                  </>
                ) : (
                  <>
                    <DropdownMenu.Item>
                      <Block w={80} />a
                    </DropdownMenu.Item>
                    <DropdownMenu.Item>
                      <Block w={210} />b
                    </DropdownMenu.Item>
                    <DropdownMenu.Item value="c">
                      <Block w={130} />c
                    </DropdownMenu.Item>
                  </>
                )}
                {late && (
                  <DropdownMenu.Item>
                    <Block w={330} />
                    late
                  </DropdownMenu.Item>
                )}
              </DropdownMenu.List>
            </DropdownMenu.Surface>
          </DropdownMenu.Popup>
        </DropdownMenu.Positioner>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}

const byTestId = (id: string) =>
  document.querySelector<HTMLElement>(`[data-testid="${id}"]`) as HTMLElement
const rowWidth = (id: string) =>
  byTestId(id).style.getPropertyValue('--row-width')

describe('measuring every row’s width', () => {
  it('rows of plain text: the widest goes on the popup', async () => {
    render(<Menu plain />)
    await waitFor(() => expect(px(rowWidth('popup'))).toBeGreaterThan(0))
    const longest = byTestId('longest')
    longest.setAttribute('data-measuring', '')
    longest.style.width = 'max-content'
    const natural = longest.scrollWidth
    longest.style.width = ''
    longest.removeAttribute('data-measuring')
    expect(px(rowWidth('popup'))).toBeGreaterThanOrEqual(natural)
    expect(rowWidth('list')).toBe('')
  })

  it('rows of elements, and a row that mounts later: the widest each time', async () => {
    const { rerender } = render(<Menu plain={false} />)
    await waitFor(() =>
      expect(px(rowWidth('popup'))).toBeGreaterThanOrEqual(210),
    )
    expect(px(rowWidth('popup'))).toBeLessThan(330)
    await act(async () => {
      rerender(<Menu plain={false} late />)
    })
    await waitFor(() =>
      expect(px(rowWidth('popup'))).toBeGreaterThanOrEqual(330),
    )
    expect(rowWidth('list')).toBe('')
  })

  it('turned on after the rows mounted: measures them', async () => {
    const { rerender } = render(<Menu plain={false} measure={false} />)
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50))
    })
    expect(rowWidth('popup')).toBe('')
    await act(async () => {
      rerender(<Menu plain={false} measure />)
    })
    await waitFor(() =>
      expect(px(rowWidth('popup'))).toBeGreaterThanOrEqual(210),
    )
    expect(rowWidth('list')).toBe('')
  })

  it('leaves a consumer’s own `--row-width` on the List', async () => {
    render(
      <DropdownMenu.Root defaultOpen>
        <DropdownMenu.Trigger>Open</DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Positioner>
            <DropdownMenu.Popup data-testid="popup">
              <DropdownMenu.Surface>
                <DropdownMenu.List
                  data-testid="list"
                  style={{ ['--row-width' as string]: '300px' }}
                >
                  <DropdownMenu.Item>One</DropdownMenu.Item>
                  <DropdownMenu.Item>Two</DropdownMenu.Item>
                </DropdownMenu.List>
              </DropdownMenu.Surface>
            </DropdownMenu.Popup>
          </DropdownMenu.Positioner>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>,
    )
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50))
    })
    expect(rowWidth('list')).toBe('300px')
    await userEvent.keyboard('{ArrowDown}')
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50))
    })
    expect(rowWidth('list')).toBe('300px')
  })
})
