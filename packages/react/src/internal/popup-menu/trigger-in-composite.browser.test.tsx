import { Dialog as BaseDialog } from '@base-ui/react/dialog'
import { Menu as BaseMenu } from '@base-ui/react/menu'
import { Select as BaseSelect } from '@base-ui/react/select'
import { Toolbar } from '@base-ui/react/toolbar'
import { act, render } from '@testing-library/react'
import type * as React from 'react'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import { CommandMenu } from '../../command-menu/index.js'
import { DropdownMenu } from '../../dropdown-menu/index.js'
import { Select } from '../../select/index.js'

// Our triggers in a Base UI composite (a Toolbar), against Base UI's own
// (1.8.0) in the same place: a trigger inside a composite leaves its
// `tabIndex` to the composite's roving focus, as Base UI's `useButton` does,
// so the toolbar stays one Tab stop (UI-810). Each scene is Tabbed through
// and arrowed into on both, and the trigger's focus attributes compared.

const wait = (ms = 30) =>
  act(() => new Promise<void>((resolve) => setTimeout(resolve, ms)))
const byTestId = (id: string) =>
  document.querySelector<HTMLElement>(`[data-testid="${id}"]`)
const focused = () =>
  document.activeElement?.getAttribute('data-testid') ??
  document.activeElement?.tagName

type Place = 'outer' | 'inner' | 'outside'
type Trigger = (props: { disabled: boolean; place: Place }) => React.ReactNode

/** A trigger that renders `Toolbar.Button` (outer), its reverse (inner), or none in no toolbar. */
function placed(
  place: Place,
  disabled: boolean,
  outer: (render: React.ReactElement) => React.ReactElement,
  bare: React.ReactElement,
) {
  if (place === 'outer')
    return outer(<Toolbar.Button render={<button type="button" />} />)
  if (place === 'inner') {
    return (
      <Toolbar.Button data-testid="trigger" disabled={disabled} render={bare} />
    )
  }
  return outer(<button type="button" />)
}

const ours: Record<string, Trigger> = {
  DropdownMenu: ({ disabled, place }) => (
    <DropdownMenu.Root>
      {placed(
        place,
        disabled,
        (render) => (
          <DropdownMenu.Trigger
            data-testid="trigger"
            disabled={disabled}
            render={render}
          />
        ),
        <DropdownMenu.Trigger render={<button type="button" />} />,
      )}
    </DropdownMenu.Root>
  ),
  CommandMenu: ({ disabled, place }) => (
    <CommandMenu.Root>
      {placed(
        place,
        disabled,
        (render) => (
          <CommandMenu.Trigger
            data-testid="trigger"
            disabled={disabled}
            render={render}
          />
        ),
        <CommandMenu.Trigger render={<button type="button" />} />,
      )}
    </CommandMenu.Root>
  ),
  Select: ({ disabled, place }) => (
    <Select.Root disabled={disabled}>
      {placed(
        place,
        disabled,
        (render) => (
          <Select.Trigger data-testid="trigger" render={render} />
        ),
        <Select.Trigger render={<button type="button" />} />,
      )}
    </Select.Root>
  ),
}

/** Base UI's trigger each of ours is modeled on. */
const baseUIs: Record<string, Trigger> = {
  DropdownMenu: ({ disabled, place }) => (
    <BaseMenu.Root>
      {placed(
        place,
        disabled,
        (render) => (
          <BaseMenu.Trigger
            data-testid="trigger"
            disabled={disabled}
            render={render}
          />
        ),
        <BaseMenu.Trigger render={<button type="button" />} />,
      )}
    </BaseMenu.Root>
  ),
  CommandMenu: ({ disabled, place }) => (
    <BaseDialog.Root>
      {placed(
        place,
        disabled,
        (render) => (
          <BaseDialog.Trigger
            data-testid="trigger"
            disabled={disabled}
            render={render}
          />
        ),
        <BaseDialog.Trigger render={<button type="button" />} />,
      )}
    </BaseDialog.Root>
  ),
  Select: ({ disabled, place }) => (
    <BaseSelect.Root disabled={disabled}>
      {placed(
        place,
        disabled,
        (render) => (
          <BaseSelect.Trigger data-testid="trigger" render={render} />
        ),
        <BaseSelect.Trigger render={<button type="button" />} />,
      )}
    </BaseSelect.Root>
  ),
}

function Scene(props: { trigger: React.ReactNode; place: Place }) {
  return (
    <>
      <button type="button" data-testid="before">
        Before
      </button>
      {props.place === 'outside' ? (
        props.trigger
      ) : (
        <Toolbar.Root>
          <Toolbar.Button data-testid="first">First</Toolbar.Button>
          {props.trigger}
        </Toolbar.Root>
      )}
      <button type="button" data-testid="after">
        After
      </button>
    </>
  )
}

interface Run {
  /** Where each Tab from `before` lands, up to `after`. */
  tabStops: Array<string | undefined>
  /** Where ArrowRight from the toolbar's first button lands. */
  arrow: string | undefined
  attributes: Record<string, string | null>
}

async function run(trigger: Trigger, place: Place, disabled: boolean) {
  const view = render(
    <Scene trigger={trigger({ disabled, place })} place={place} />,
  )
  await wait()
  const element = byTestId('trigger')
  const attributes = Object.fromEntries(
    ['tabindex', 'disabled', 'aria-disabled'].map((name) => [
      name,
      element?.getAttribute(name) ?? null,
    ]),
  )
  byTestId('before')?.focus()
  const tabStops: Array<string | undefined> = []
  while (tabStops.length < 4 && focused() !== 'after') {
    await userEvent.keyboard('{Tab}')
    tabStops.push(focused())
  }
  let arrow: string | undefined
  if (place !== 'outside') {
    byTestId('first')?.focus()
    await userEvent.keyboard('{ArrowRight}')
    arrow = focused()
  }
  view.unmount()
  return { tabStops, arrow, attributes } satisfies Run
}

const PLACES: Place[] = ['outer', 'inner', 'outside']

describe('a trigger in a Base UI composite', () => {
  it('is one Tab stop with the toolbar, as in canary.18: DropdownMenu.Trigger rendering Toolbar.Button', async () => {
    const result = await run(ours.DropdownMenu, 'outer', false)
    expect(result.attributes.tabindex).toBe('-1')
    expect(result.tabStops).toEqual(['first', 'after'])
    expect(result.arrow).toBe('trigger')
  })

  it('is one Tab stop with the toolbar: Toolbar.Button rendering DropdownMenu.Trigger', async () => {
    const result = await run(ours.DropdownMenu, 'inner', false)
    expect(result.tabStops).toEqual(['first', 'after'])
    expect(result.arrow).toBe('trigger')
  })

  for (const name of Object.keys(ours)) {
    for (const place of PLACES) {
      for (const disabled of [false, true]) {
        it(`${name}.Trigger ${place}${disabled ? ', disabled,' : ''} matches Base UI's`, async () => {
          const theirs = await run(baseUIs[name]!, place, disabled)
          const our = await run(ours[name]!, place, disabled)
          expect(our).toEqual(theirs)
        })
      }
    }
  }
})
