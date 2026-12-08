import { act, cleanup, render, screen } from '@testing-library/react'
import * as React from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import { CommandMenu } from '../../command-menu/index.js'
import { DropdownMenu } from '../../dropdown-menu/index.js'

// What a trigger does with its hover open and its keys: its `openOnHover`
// (on from the start, or turned on later), the keys it hands its root's
// layer (Escape, Tab, a consumer's handler first), a trigger outside its
// root (a handle's), and Base UI's focus guards beside it while its popup is
// mounted from it. Recorded on canary before UI-830 kept its element in a
// ref and read its layer's keys as they come: each step's open changes,
// focus moves, and the trigger's attributes and the guards beside it, once
// it settles.

let log: string[] = []
let stopRecording = () => {}

afterEach(() => {
  stopRecording()
  stopRecording = () => {}
  log = []
  cleanup()
})

function nameOf(target: EventTarget | null): string {
  if (!(target instanceof HTMLElement)) return String(target)
  if (target.hasAttribute('data-layer-focus-guard')) return 'guard'
  return (
    target.dataset.testid ??
    target.getAttribute('role') ??
    target.tagName.toLowerCase()
  )
}

function record() {
  const onIn = (event: FocusEvent) => log.push(`focus ${nameOf(event.target)}`)
  const onOut = (event: FocusEvent) => log.push(`blur ${nameOf(event.target)}`)
  document.addEventListener('focusin', onIn, true)
  document.addEventListener('focusout', onOut, true)
  stopRecording = () => {
    document.removeEventListener('focusin', onIn, true)
    document.removeEventListener('focusout', onOut, true)
  }
}

const frame = () =>
  new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))

async function settle() {
  await act(async () => {
    for (let at = 0; at < 4; at++) await frame()
    await new Promise((resolve) => setTimeout(resolve, 60))
    for (let at = 0; at < 2; at++) await frame()
  })
}

/** A trigger's attributes and what's beside it, by its test id. */
function triggerShape(testId: string): string {
  const trigger = screen.queryByTestId(testId)
  if (!trigger) return `${testId}: none`
  const attributes = Array.from(trigger.attributes)
    .map((attribute) => attribute.name)
    .filter(
      (name) =>
        name.startsWith('data-') ||
        name.startsWith('aria-') ||
        name === 'tabindex',
    )
    .map((name) =>
      name === 'aria-controls' || name === 'id'
        ? name
        : `${name}=${trigger.getAttribute(name)}`,
    )
    .sort()
  const beside = (node: Element | null) =>
    node instanceof HTMLElement && node.hasAttribute('data-layer-focus-guard')
      ? `guard(tabindex=${node.getAttribute('tabindex')})`
      : '-'
  return `${beside(trigger.previousElementSibling)} [${attributes.join(' ')}] ${beside(trigger.nextElementSibling)}`
}

type Step = readonly [label: string, run: () => unknown]

async function run(
  steps: readonly Step[],
  triggers: readonly string[],
): Promise<string[][]> {
  await settle()
  record()
  log = []
  const taken: string[][] = []
  for (const [label, step] of steps) {
    await step()
    await settle()
    taken.push([
      label,
      ...log,
      ...triggers.map(triggerShape),
      `→ ${nameOf(document.activeElement)}`,
    ])
    log = []
  }
  return taken
}

const press = (keys: string) => () => userEvent.keyboard(keys)
const focus = (testId: string) => () =>
  act(() => screen.getByTestId(testId).focus())
const click = (testId: string) => () =>
  userEvent.click(screen.getByTestId(testId))

let setHover: (on: boolean) => void = () => {}

function Dropdown(props: {
  openOnHover?: boolean
  detached?: boolean
  skipOwnKeys?: boolean
}) {
  const [openOnHover, set] = React.useState(props.openOnHover ?? false)
  setHover = set
  const [handle] = React.useState(() => DropdownMenu.createHandle())
  // A consumer's ref, the same function each render: attached once
  const triggerRef = React.useCallback((node: HTMLElement | null) => {
    log.push(node ? 'ref attached' : 'ref detached')
  }, [])
  return (
    <>
      <button type="button" data-testid="away">
        Away
      </button>
      {props.detached && (
        <DropdownMenu.Trigger handle={handle} data-testid="detached">
          Detached
        </DropdownMenu.Trigger>
      )}
      <DropdownMenu.Root
        modal={false}
        handle={props.detached ? handle : undefined}
        onOpenChange={(open, details) =>
          log.push(`open ${open} ${details.reason}`)
        }
      >
        <DropdownMenu.Trigger
          ref={triggerRef}
          data-testid="trigger"
          openOnHover={openOnHover}
          delay={0}
          onKeyDown={(event) => {
            log.push(`consumer keydown ${event.key}`)
            if (props.skipOwnKeys) event.preventBaseUIHandler()
          }}
        >
          Open
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Positioner>
            <DropdownMenu.Popup data-testid="popup">
              <DropdownMenu.Surface>
                <DropdownMenu.List data-testid="list">
                  <DropdownMenu.Item value="a">A</DropdownMenu.Item>
                  <DropdownMenu.Item value="b">B</DropdownMenu.Item>
                </DropdownMenu.List>
                <DropdownMenu.FocusZone>
                  <button type="button" data-testid="zone">
                    Zone
                  </button>
                </DropdownMenu.FocusZone>
              </DropdownMenu.Surface>
            </DropdownMenu.Popup>
          </DropdownMenu.Positioner>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    </>
  )
}

function Command() {
  return (
    <CommandMenu.Root
      onOpenChange={(open, details) =>
        log.push(`open ${open} ${details.reason}`)
      }
    >
      <CommandMenu.Trigger data-testid="trigger">Search</CommandMenu.Trigger>
      <CommandMenu.Portal>
        <CommandMenu.Popup data-testid="popup">
          <CommandMenu.Surface>
            <CommandMenu.Input aria-label="Search" data-testid="input" />
            <CommandMenu.List>
              <CommandMenu.Item value="a">A</CommandMenu.Item>
            </CommandMenu.List>
          </CommandMenu.Surface>
        </CommandMenu.Popup>
      </CommandMenu.Portal>
    </CommandMenu.Root>
  )
}

interface Scenario {
  readonly name: string
  readonly element: React.ReactElement
  readonly triggers: readonly string[]
  readonly steps: readonly Step[]
  readonly pinned: string[][]
}

const SCENARIOS: Scenario[] = [
  {
    name: 'openOnHover: a hover opens it, leaving closes it, a click after a hover closes it',
    element: <Dropdown openOnHover />,
    triggers: ['trigger'],
    steps: [
      ['hover', () => userEvent.hover(screen.getByTestId('trigger'))],
      ['leave', () => userEvent.hover(screen.getByTestId('away'))],
      ['hover', () => userEvent.hover(screen.getByTestId('trigger'))],
      ['click', click('trigger')],
      ['leave', () => userEvent.hover(screen.getByTestId('away'))],
      ['Escape', press('{Escape}')],
    ],
    pinned: [
      [
        'hover',
        'open true trigger-hover',
        'focus list',
        'guard(tabindex=0) [aria-controls aria-expanded=true aria-haspopup=dialog data-base-ui-click-trigger= data-popup-open= data-testid=trigger tabindex=0] guard(tabindex=0)',
        '→ list',
      ],
      [
        'leave',
        'open false trigger-hover',
        'blur list',
        '- [aria-expanded=false aria-haspopup=dialog data-base-ui-click-trigger= data-testid=trigger tabindex=0] -',
        '→ body',
      ],
      [
        'hover',
        'open true trigger-hover',
        'focus list',
        'guard(tabindex=0) [aria-controls aria-expanded=true aria-haspopup=dialog data-base-ui-click-trigger= data-popup-open= data-testid=trigger tabindex=0] guard(tabindex=0)',
        '→ list',
      ],
      [
        'click',
        'open false trigger-press',
        'blur list',
        'focus trigger',
        '- [aria-expanded=false aria-haspopup=dialog data-base-ui-click-trigger= data-testid=trigger tabindex=0] -',
        '→ trigger',
      ],
      [
        'leave',
        '- [aria-expanded=false aria-haspopup=dialog data-base-ui-click-trigger= data-testid=trigger tabindex=0] -',
        '→ trigger',
      ],
      [
        'Escape',
        'consumer keydown Escape',
        '- [aria-expanded=false aria-haspopup=dialog data-base-ui-click-trigger= data-testid=trigger tabindex=0] -',
        '→ trigger',
      ],
    ],
  },
  {
    name: 'openOnHover turned on after it mounts',
    element: <Dropdown />,
    triggers: ['trigger'],
    steps: [
      ['hover', () => userEvent.hover(screen.getByTestId('trigger'))],
      ['leave', () => userEvent.hover(screen.getByTestId('away'))],
      ['turn openOnHover on', () => act(() => setHover(true))],
      ['hover', () => userEvent.hover(screen.getByTestId('trigger'))],
      ['leave', () => userEvent.hover(screen.getByTestId('away'))],
      ['turn openOnHover off', () => act(() => setHover(false))],
      ['hover', () => userEvent.hover(screen.getByTestId('trigger'))],
    ],
    pinned: [
      [
        'hover',
        '- [aria-expanded=false aria-haspopup=dialog data-base-ui-click-trigger= data-testid=trigger tabindex=0] -',
        '→ body',
      ],
      [
        'leave',
        '- [aria-expanded=false aria-haspopup=dialog data-base-ui-click-trigger= data-testid=trigger tabindex=0] -',
        '→ body',
      ],
      [
        'turn openOnHover on',
        '- [aria-expanded=false aria-haspopup=dialog data-base-ui-click-trigger= data-testid=trigger tabindex=0] -',
        '→ body',
      ],
      [
        'hover',
        'open true trigger-hover',
        'focus list',
        'guard(tabindex=0) [aria-controls aria-expanded=true aria-haspopup=dialog data-base-ui-click-trigger= data-popup-open= data-testid=trigger tabindex=0] guard(tabindex=0)',
        '→ list',
      ],
      [
        'leave',
        'open false trigger-hover',
        'blur list',
        '- [aria-expanded=false aria-haspopup=dialog data-base-ui-click-trigger= data-testid=trigger tabindex=0] -',
        '→ body',
      ],
      [
        'turn openOnHover off',
        '- [aria-expanded=false aria-haspopup=dialog data-base-ui-click-trigger= data-testid=trigger tabindex=0] -',
        '→ body',
      ],
      [
        'hover',
        '- [aria-expanded=false aria-haspopup=dialog data-base-ui-click-trigger= data-testid=trigger tabindex=0] -',
        '→ body',
      ],
    ],
  },
  {
    name: 'keys: Enter opens, Tab and Shift+Tab through its guards, Escape on it closes',
    element: <Dropdown />,
    triggers: ['trigger'],
    steps: [
      ['focus the trigger', focus('trigger')],
      ['Enter', press('{Enter}')],
      ['Tab', press('{Tab}')],
      ['Shift+Tab', press('{Shift>}{Tab}{/Shift}')],
      ['focus the trigger', focus('trigger')],
      ['Tab', press('{Tab}')],
      ['focus the trigger', focus('trigger')],
      ['Escape', press('{Escape}')],
      ['Space', press(' ')],
      ['click the zone', click('zone')],
      ['Shift+Tab', press('{Shift>}{Tab}{/Shift}')],
      ['Shift+Tab', press('{Shift>}{Tab}{/Shift}')],
    ],
    pinned: [
      [
        'focus the trigger',
        'focus trigger',
        '- [aria-expanded=false aria-haspopup=dialog data-base-ui-click-trigger= data-testid=trigger tabindex=0] -',
        '→ trigger',
      ],
      [
        'Enter',
        'consumer keydown Enter',
        'open true trigger-press',
        'blur trigger',
        'focus list',
        'guard(tabindex=0) [aria-controls aria-expanded=true aria-haspopup=dialog data-base-ui-click-trigger= data-popup-open= data-pressed= data-testid=trigger tabindex=0] guard(tabindex=0)',
        '→ list',
      ],
      [
        'Tab',
        'blur list',
        'focus zone',
        'guard(tabindex=0) [aria-controls aria-expanded=true aria-haspopup=dialog data-base-ui-click-trigger= data-popup-open= data-pressed= data-testid=trigger tabindex=0] guard(tabindex=0)',
        '→ zone',
      ],
      [
        'Shift+Tab',
        'blur zone',
        'focus list',
        'guard(tabindex=0) [aria-controls aria-expanded=true aria-haspopup=dialog data-base-ui-click-trigger= data-popup-open= data-pressed= data-testid=trigger tabindex=0] guard(tabindex=0)',
        '→ list',
      ],
      [
        'focus the trigger',
        'blur list',
        'focus trigger',
        'guard(tabindex=0) [aria-controls aria-expanded=true aria-haspopup=dialog data-base-ui-click-trigger= data-popup-open= data-pressed= data-testid=trigger tabindex=0] guard(tabindex=0)',
        '→ trigger',
      ],
      [
        'Tab',
        'consumer keydown Tab',
        'blur trigger',
        'focus list',
        'guard(tabindex=0) [aria-controls aria-expanded=true aria-haspopup=dialog data-base-ui-click-trigger= data-popup-open= data-pressed= data-testid=trigger tabindex=0] guard(tabindex=0)',
        '→ list',
      ],
      [
        'focus the trigger',
        'blur list',
        'focus trigger',
        'guard(tabindex=0) [aria-controls aria-expanded=true aria-haspopup=dialog data-base-ui-click-trigger= data-popup-open= data-pressed= data-testid=trigger tabindex=0] guard(tabindex=0)',
        '→ trigger',
      ],
      [
        'Escape',
        'consumer keydown Escape',
        'open false escape-key',
        '- [aria-expanded=false aria-haspopup=dialog data-base-ui-click-trigger= data-testid=trigger tabindex=0] -',
        '→ trigger',
      ],
      [
        'Space',
        'consumer keydown  ',
        'open true trigger-press',
        'blur trigger',
        'focus list',
        'guard(tabindex=0) [aria-controls aria-expanded=true aria-haspopup=dialog data-base-ui-click-trigger= data-popup-open= data-pressed= data-testid=trigger tabindex=0] guard(tabindex=0)',
        '→ list',
      ],
      [
        'click the zone',
        'guard(tabindex=0) [aria-controls aria-expanded=true aria-haspopup=dialog data-base-ui-click-trigger= data-popup-open= data-pressed= data-testid=trigger tabindex=0] guard(tabindex=0)',
        '→ list',
      ],
      [
        'Shift+Tab',
        'blur list',
        'focus zone',
        'guard(tabindex=0) [aria-controls aria-expanded=true aria-haspopup=dialog data-base-ui-click-trigger= data-popup-open= data-pressed= data-testid=trigger tabindex=0] guard(tabindex=0)',
        '→ zone',
      ],
      [
        'Shift+Tab',
        'blur zone',
        'focus list',
        'guard(tabindex=0) [aria-controls aria-expanded=true aria-haspopup=dialog data-base-ui-click-trigger= data-popup-open= data-pressed= data-testid=trigger tabindex=0] guard(tabindex=0)',
        '→ list',
      ],
    ],
  },
  {
    name: "keys: the consumer's handler skipping its own, the layer still hears them",
    element: <Dropdown skipOwnKeys />,
    triggers: ['trigger'],
    steps: [
      ['focus the trigger', focus('trigger')],
      ['Enter', press('{Enter}')],
      ['click the trigger', click('trigger')],
      ['focus the trigger', focus('trigger')],
      ['Tab', press('{Tab}')],
      ['focus the trigger', focus('trigger')],
      ['Escape', press('{Escape}')],
    ],
    pinned: [
      [
        'focus the trigger',
        'focus trigger',
        '- [aria-expanded=false aria-haspopup=dialog data-base-ui-click-trigger= data-testid=trigger tabindex=0] -',
        '→ trigger',
      ],
      [
        'Enter',
        'consumer keydown Enter',
        'open true trigger-press',
        'blur trigger',
        'focus list',
        'guard(tabindex=0) [aria-controls aria-expanded=true aria-haspopup=dialog data-base-ui-click-trigger= data-popup-open= data-pressed= data-testid=trigger tabindex=0] guard(tabindex=0)',
        '→ list',
      ],
      [
        'click the trigger',
        'open false trigger-press',
        'blur list',
        'focus trigger',
        '- [aria-expanded=false aria-haspopup=dialog data-base-ui-click-trigger= data-testid=trigger tabindex=0] -',
        '→ trigger',
      ],
      [
        'focus the trigger',
        '- [aria-expanded=false aria-haspopup=dialog data-base-ui-click-trigger= data-testid=trigger tabindex=0] -',
        '→ trigger',
      ],
      [
        'Tab',
        'consumer keydown Tab',
        'blur trigger',
        '- [aria-expanded=false aria-haspopup=dialog data-base-ui-click-trigger= data-testid=trigger tabindex=0] -',
        '→ body',
      ],
      [
        'focus the trigger',
        'focus trigger',
        '- [aria-expanded=false aria-haspopup=dialog data-base-ui-click-trigger= data-testid=trigger tabindex=0] -',
        '→ trigger',
      ],
      [
        'Escape',
        'consumer keydown Escape',
        '- [aria-expanded=false aria-haspopup=dialog data-base-ui-click-trigger= data-testid=trigger tabindex=0] -',
        '→ trigger',
      ],
    ],
  },
  {
    name: "a handle's trigger outside its root",
    element: <Dropdown detached />,
    triggers: ['detached', 'trigger'],
    steps: [
      ['focus the detached trigger', focus('detached')],
      ['Enter', press('{Enter}')],
      ['focus the detached trigger', focus('detached')],
      ['Tab', press('{Tab}')],
      ['focus the detached trigger', focus('detached')],
      ['Escape', press('{Escape}')],
      ['click the trigger', click('trigger')],
      ['focus the trigger', focus('trigger')],
      ['Escape', press('{Escape}')],
    ],
    pinned: [
      [
        'focus the detached trigger',
        'focus detached',
        '- [aria-expanded=false aria-haspopup=dialog data-base-ui-click-trigger= data-testid=detached tabindex=0] -',
        '- [aria-expanded=false aria-haspopup=dialog data-base-ui-click-trigger= data-testid=trigger tabindex=0] -',
        '→ detached',
      ],
      [
        'Enter',
        'open true trigger-press',
        'blur detached',
        'focus list',
        'guard(tabindex=0) [aria-controls aria-expanded=true aria-haspopup=dialog data-base-ui-click-trigger= data-popup-open= data-pressed= data-testid=detached tabindex=0] guard(tabindex=0)',
        'guard(tabindex=0) [aria-expanded=false aria-haspopup=dialog data-base-ui-click-trigger= data-testid=trigger tabindex=0] guard(tabindex=0)',
        '→ list',
      ],
      [
        'focus the detached trigger',
        'blur list',
        'focus detached',
        'guard(tabindex=0) [aria-controls aria-expanded=true aria-haspopup=dialog data-base-ui-click-trigger= data-popup-open= data-pressed= data-testid=detached tabindex=0] guard(tabindex=0)',
        'guard(tabindex=0) [aria-expanded=false aria-haspopup=dialog data-base-ui-click-trigger= data-testid=trigger tabindex=0] guard(tabindex=0)',
        '→ detached',
      ],
      [
        'Tab',
        'blur detached',
        'focus list',
        'guard(tabindex=0) [aria-controls aria-expanded=true aria-haspopup=dialog data-base-ui-click-trigger= data-popup-open= data-pressed= data-testid=detached tabindex=0] guard(tabindex=0)',
        'guard(tabindex=0) [aria-expanded=false aria-haspopup=dialog data-base-ui-click-trigger= data-testid=trigger tabindex=0] guard(tabindex=0)',
        '→ list',
      ],
      [
        'focus the detached trigger',
        'blur list',
        'focus detached',
        'guard(tabindex=0) [aria-controls aria-expanded=true aria-haspopup=dialog data-base-ui-click-trigger= data-popup-open= data-pressed= data-testid=detached tabindex=0] guard(tabindex=0)',
        'guard(tabindex=0) [aria-expanded=false aria-haspopup=dialog data-base-ui-click-trigger= data-testid=trigger tabindex=0] guard(tabindex=0)',
        '→ detached',
      ],
      [
        'Escape',
        'open false escape-key',
        '- [aria-expanded=false aria-haspopup=dialog data-base-ui-click-trigger= data-testid=detached tabindex=0] -',
        '- [aria-expanded=false aria-haspopup=dialog data-base-ui-click-trigger= data-testid=trigger tabindex=0] -',
        '→ detached',
      ],
      [
        'click the trigger',
        'blur detached',
        'focus trigger',
        'open true trigger-press',
        'blur trigger',
        'focus list',
        '- [aria-expanded=false aria-haspopup=dialog data-base-ui-click-trigger= data-testid=detached tabindex=0] guard(tabindex=0)',
        'guard(tabindex=0) [aria-controls aria-expanded=true aria-haspopup=dialog data-base-ui-click-trigger= data-popup-open= data-pressed= data-testid=trigger tabindex=0] guard(tabindex=0)',
        '→ list',
      ],
      [
        'focus the trigger',
        'blur list',
        'focus trigger',
        '- [aria-expanded=false aria-haspopup=dialog data-base-ui-click-trigger= data-testid=detached tabindex=0] guard(tabindex=0)',
        'guard(tabindex=0) [aria-controls aria-expanded=true aria-haspopup=dialog data-base-ui-click-trigger= data-popup-open= data-pressed= data-testid=trigger tabindex=0] guard(tabindex=0)',
        '→ trigger',
      ],
      [
        'Escape',
        'consumer keydown Escape',
        'open false escape-key',
        '- [aria-expanded=false aria-haspopup=dialog data-base-ui-click-trigger= data-testid=detached tabindex=0] -',
        '- [aria-expanded=false aria-haspopup=dialog data-base-ui-click-trigger= data-testid=trigger tabindex=0] -',
        '→ trigger',
      ],
    ],
  },
  {
    name: "a dialog's trigger",
    element: <Command />,
    triggers: ['trigger'],
    steps: [
      ['focus the trigger', focus('trigger')],
      ['Enter', press('{Enter}')],
      ['Escape', press('{Escape}')],
      ['click the trigger', click('trigger')],
      ['Escape', press('{Escape}')],
    ],
    pinned: [
      [
        'focus the trigger',
        'focus trigger',
        '- [aria-expanded=false aria-haspopup=dialog data-base-ui-click-trigger= data-command-menu-trigger= data-testid=trigger tabindex=0] -',
        '→ trigger',
      ],
      [
        'Enter',
        'open true trigger-press',
        'blur trigger',
        'focus input',
        '- [aria-controls aria-expanded=true aria-haspopup=dialog data-base-ui-click-trigger= data-command-menu-trigger= data-popup-open= data-testid=trigger tabindex=0] -',
        '→ input',
      ],
      [
        'Escape',
        'open false escape-key',
        'blur input',
        'focus trigger',
        '- [aria-expanded=false aria-haspopup=dialog data-base-ui-click-trigger= data-command-menu-trigger= data-testid=trigger tabindex=0] -',
        '→ trigger',
      ],
      [
        'click the trigger',
        'open true trigger-press',
        'blur trigger',
        'focus input',
        '- [aria-controls aria-expanded=true aria-haspopup=dialog data-base-ui-click-trigger= data-command-menu-trigger= data-popup-open= data-testid=trigger tabindex=0] -',
        '→ input',
      ],
      [
        'Escape',
        'open false escape-key',
        'blur input',
        'focus trigger',
        '- [aria-expanded=false aria-haspopup=dialog data-base-ui-click-trigger= data-command-menu-trigger= data-testid=trigger tabindex=0] -',
        '→ trigger',
      ],
    ],
  },
]

describe('a trigger’s hover open and keys', () => {
  for (const scenario of SCENARIOS) {
    it(scenario.name, async () => {
      render(scenario.element)
      const taken = await run(scenario.steps, scenario.triggers)
      if (scenario.pinned.length === 0) {
        console.log(
          `PIN ${JSON.stringify(scenario.name)} ${JSON.stringify(taken)}`,
        )
      }
      expect(taken).toEqual(scenario.pinned)
    })
  }
})
