import { Combobox as BaseCombobox } from '@base-ui/react/combobox'
import { act, render } from '@testing-library/react'
import type * as React from 'react'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import { resetBrowserPointer } from '../../../test/browser.js'
import { Combobox } from '../index.js'

// Our Combobox against Base UI's own (1.8.0), each script run on both: what
// they do where focus leaves the popup, and with a Clear and an Icon (its
// trigger) outside an input group (UI-791 round 1).

const wait = (ms = 150) =>
  act(() => new Promise<void>((resolve) => setTimeout(resolve, ms)))
const byTestId = (id: string) =>
  document.querySelector<HTMLElement>(`[data-testid="${id}"]`)
const focused = () =>
  document.activeElement?.getAttribute('data-testid') ??
  document.activeElement?.tagName
const isOpen = () => byTestId('popup')?.hasAttribute('data-open') ?? false
const inPopup = () => byTestId('popup')?.contains(document.activeElement)

interface Scene {
  /** Nothing tabbable after the combobox. */
  trailing?: boolean
  defaultValue?: string
  onOpenChange: (open: boolean) => void
}

function BaseUIs(props: Scene) {
  return (
    <BaseCombobox.Root
      items={['apple', 'banana']}
      defaultValue={props.defaultValue ?? null}
      onOpenChange={props.onOpenChange}
    >
      <BaseCombobox.Input data-testid="input" />
      <BaseCombobox.Trigger data-testid="icon">▾</BaseCombobox.Trigger>
      <BaseCombobox.Clear data-testid="clear">×</BaseCombobox.Clear>
      <BaseCombobox.Portal>
        <BaseCombobox.Positioner>
          <BaseCombobox.Popup data-testid="popup">
            <button type="button" data-testid="popup-action">
              action
            </button>
            <BaseCombobox.List>
              {(item: string) => (
                <BaseCombobox.Item key={item} value={item}>
                  {item}
                </BaseCombobox.Item>
              )}
            </BaseCombobox.List>
          </BaseCombobox.Popup>
        </BaseCombobox.Positioner>
      </BaseCombobox.Portal>
    </BaseCombobox.Root>
  )
}

function Ours(props: Scene) {
  return (
    <Combobox.Root
      defaultValue={props.defaultValue}
      onOpenChange={props.onOpenChange}
    >
      <Combobox.Input data-testid="input" />
      <Combobox.Icon data-testid="icon">▾</Combobox.Icon>
      <Combobox.Clear data-testid="clear">×</Combobox.Clear>
      <Combobox.Portal>
        <Combobox.Positioner>
          <Combobox.Popup data-testid="popup">
            <button type="button" data-testid="popup-action">
              action
            </button>
            <Combobox.Surface>
              <Combobox.List>
                <Combobox.Item value="apple">apple</Combobox.Item>
                <Combobox.Item value="banana">banana</Combobox.Item>
              </Combobox.List>
            </Combobox.Surface>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  )
}

const comboboxes = [
  ['Base UI’s Combobox', BaseUIs],
  ['ours', Ours],
] as const

/** The scene opened from a click on its input, and its open changes. */
async function opened(
  Version: (props: Scene) => React.ReactElement,
  scene: Omit<Scene, 'onOpenChange'> = {},
) {
  await resetBrowserPointer()
  const changes: boolean[] = []
  const view = render(
    <div>
      <button type="button" data-testid="before">
        before
      </button>
      <Version {...scene} onOpenChange={(open) => changes.push(open)} />
      {!scene.trailing && (
        <button type="button" data-testid="outside">
          outside
        </button>
      )}
    </div>,
  )
  await wait()
  await userEvent.click(byTestId('input') as Element)
  await wait()
  expect(isOpen()).toBe(true)
  return { changes, view }
}

for (const [name, Version] of comboboxes) {
  describe(`${name}: focus leaving its popup leaves it open`, () => {
    // Base UI's focus manager hears the popup's focusout, but a portaled
    // popup's is marked inside its React tree (`markInsideReactTree`) and
    // left to portal focus guards, which a combobox has none of
    it('from a button in it, Shift+Tab', async () => {
      const { changes, view } = await opened(Version)
      byTestId('popup-action')?.focus()
      await wait()
      await userEvent.keyboard('{Shift>}{Tab}{/Shift}')
      await wait()
      // The button is the popup's first tabbable, so Shift+Tab leaves it
      expect([isOpen(), inPopup(), changes]).toEqual([true, false, [true]])
      view.unmount()
    })

    it('from a button in it, a script focusing an element outside', async () => {
      const { changes, view } = await opened(Version)
      byTestId('popup-action')?.focus()
      await wait()
      byTestId('outside')?.focus()
      await wait()
      expect([isOpen(), focused(), changes]).toEqual([true, 'outside', [true]])
      view.unmount()
    })

    it('Tab from a trailing input, into the popup, then out of it', async () => {
      const { changes, view } = await opened(Version, { trailing: true })
      const path: boolean[] = []
      for (let tab = 0; tab < 4 && (path.length === 0 || inPopup()); tab++) {
        await userEvent.keyboard('{Tab}')
        await wait()
        path.push(inPopup() ?? false)
      }
      // Into the popup, then out of it to the page
      expect([path[0], path.at(-1), isOpen(), changes]).toEqual([
        true,
        false,
        true,
        [true],
      ])
      view.unmount()
    })

    // Focus going nowhere (UI-794's neighbour): it stays open on both
    it('from a button in it, focus going nowhere (a blur)', async () => {
      const { changes, view } = await opened(Version)
      byTestId('popup-action')?.focus()
      await wait()
      byTestId('popup-action')?.blur()
      await wait()
      expect([isOpen(), focused(), changes]).toEqual([true, 'BODY', [true]])
      view.unmount()
    })
  })

  describe(`${name}: a Clear and an Icon outside an input group`, () => {
    it('a press on the Clear clears it and leaves it open', async () => {
      const { changes, view } = await opened(Version, {
        defaultValue: 'apple',
      })
      await userEvent.click(byTestId('clear') as Element)
      await wait()
      expect([
        isOpen(),
        (byTestId('input') as HTMLInputElement).value,
        focused(),
        changes,
      ]).toEqual([true, '', 'input', [true]])
      view.unmount()
    })

    it('a press on the Icon closes it, and another opens it', async () => {
      const { changes, view } = await opened(Version)
      await userEvent.click(byTestId('icon') as Element)
      await wait()
      const afterFirst = isOpen()
      await userEvent.click(byTestId('icon') as Element)
      await wait()
      expect([afterFirst, isOpen(), focused(), changes]).toEqual([
        false,
        true,
        'input',
        [true, false, true],
      ])
      view.unmount()
    })
  })
}

// Ours alone: a press on a child of the wrapper that isn't interactive is
// the wrapper's, though an element around it is (Base UI's input group's
// `closest()` walks past the group, and leaves the press to the card)
for (const open of [false, true]) {
  it(`our InputWrapper in a focusable card, ${open ? 'open' : 'closed'}: a press on an adornment in it focuses the input, and it's open`, async () => {
    await resetBrowserPointer()
    const changes: boolean[] = []
    const view = render(
      // biome-ignore lint/a11y/noNoninteractiveTabindex: a focusable card, the case
      <div tabIndex={0} data-testid="card">
        <Combobox.Root onOpenChange={(open) => changes.push(open)}>
          <Combobox.InputWrapper
            data-testid="wrapper"
            style={{ display: 'flex', width: 240 }}
          >
            <Combobox.Input data-testid="input" />
            {/* An adornment in it, not interactive */}
            <span data-testid="glyph" style={{ width: 30 }}>
              ⌕
            </span>
          </Combobox.InputWrapper>
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup data-testid="popup">
                <Combobox.Surface>
                  <Combobox.List>
                    <Combobox.Item value="apple">apple</Combobox.Item>
                  </Combobox.List>
                </Combobox.Surface>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      </div>,
    )
    await wait()
    if (open) {
      await userEvent.click(byTestId('input') as Element)
      await wait()
      expect(isOpen()).toBe(true)
    }
    await userEvent.click(byTestId('glyph') as Element)
    await wait()
    // Not the card's: the input focused (which opens it, `openOnFocus`)
    expect([isOpen(), focused(), changes]).toEqual([true, 'input', [true]])
    view.unmount()
  })
}
