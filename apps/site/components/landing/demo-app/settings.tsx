/* Ship's settings, open on Appearance: its pages on the left, in the inbox's place, and the page on the right. */
import type { ReactNode } from 'react'
import { Icon, type IconName } from '../icons'
import { List, Popup, Row } from '../kit'

export type SettingsState = {
  /** Settings show, instead of the inbox and the open chat. */
  settings?: boolean
  /** Scrolled down to the settings for code. */
  scrolled?: boolean
  codeSize?: number
  sizesOpen?: boolean
  /** The size the pointer is on. The code takes it before it's picked. */
  sizeHighlight?: number
}
const codeSizes = [11, 12, 13, 14, 15, 16]
const CODE_SIZE = 12

const pages: {
  group: string
  items: [name: string, icon: IconName][]
}[] = [
  {
    group: 'General',
    items: [
      ['Appearance', 'sun'],
      ['Window', 'sidebar-left'],
      ['Terminal', 'terminal'],
      ['Keyboard', 'command'],
      ['Notifications', 'notification'],
      ['Command line', 'code-block'],
    ],
  },
  {
    group: 'Chats',
    items: [
      ['New chats', 'compose'],
      ['Composer', 'chat'],
      ['Replies', 'messages'],
      ['Models', 'model'],
      ['Usage', 'usage'],
    ],
  },
  {
    group: 'Connections',
    items: [
      ['Repos', 'repo'],
      ['Connected apps', 'mcp'],
    ],
  },
  { group: 'Devices', items: [['Devices', 'device']] },
]

const primaryText = { color: 'var(--ship-text-primary)' }

/** Settings' pages, in the sidebar. */
export const SettingsSidebar = ({
  left,
  width,
}: {
  left: number
  width: number
}) => (
  <div className="absolute px-2 text-[13px]" style={{ left, width, top: 44 }}>
    <div
      className="flex h-7 items-center gap-1 text-[15px] font-semibold"
      style={primaryText}
    >
      <span
        data-target="settings-back"
        className="grid size-6 place-items-center text-muted-foreground"
      >
        <Icon name="chevron-left" />
      </span>
      Settings
    </div>
    <div
      className="mt-2 flex h-7 items-center gap-2 rounded-lg px-2"
      style={{
        background: 'var(--ship-bg-tint)',
        color: 'var(--ship-text-quaternary)',
      }}
    >
      <Icon name="search" />
      Search settings
    </div>
    {pages.map(({ group, items }) => (
      <div key={group} className="mt-3 grid gap-px">
        <div className="flex h-7 items-center px-2 text-[12px] text-muted-foreground">
          {group}
        </div>
        {items.map(([name, icon]) => (
          <div
            key={name}
            className="flex h-7 items-center gap-2 rounded-lg px-2 text-[var(--ship-text-tertiary)]"
            style={
              name === 'Appearance'
                ? {
                    ...primaryText,
                    background: 'var(--ship-bg-shade-row-current)',
                  }
                : undefined
            }
          >
            <Icon name={icon} />
            {name}
          </div>
        ))}
      </div>
    ))}
  </div>
)

function SelectTrigger({
  target,
  width,
  children,
}: {
  target?: string
  width?: number
  children: ReactNode
}) {
  return (
    <span
      data-target={target}
      className="flex h-7 items-center justify-between gap-1.5 rounded-lg px-2.5"
      style={{
        width,
        color: 'var(--ship-text-secondary)',
        background: 'var(--ship-control-secondary-bg)',
        boxShadow:
          '0 0 0 .5px var(--ship-border-strong), var(--ship-shadow-low)',
      }}
    >
      {children}
      <span className="text-muted-foreground">
        <Icon name="chevron-down" size={12} />
      </span>
    </span>
  )
}

const Setting = ({
  name,
  help = [],
  children,
}: {
  name: string
  help?: string[]
  children: ReactNode
}) => (
  <div
    className="flex items-center justify-between px-4 [&+&]:border-t"
    style={{ height: [52, 62, 80][help.length] }}
  >
    <div className="text-[13px] leading-[18px]">
      <div style={primaryText}>{name}</div>
      {help.map((line) => (
        <div key={line} className="text-muted-foreground">
          {line}
        </div>
      ))}
    </div>
    {children}
  </div>
)

const Section = ({
  title,
  actions,
  children,
}: {
  title: string
  actions?: string[]
  children: ReactNode
}) => (
  <section className="mb-12">
    <div className="mb-4 flex h-6 items-center gap-5 px-4">
      <h2 className="mr-auto text-[15px] font-medium" style={primaryText}>
        {title}
      </h2>
      {actions?.map((action) => (
        <span key={action} className="text-[12px]">
          {action}
        </span>
      ))}
    </div>
    <div
      className="overflow-hidden rounded-xl bg-popover"
      style={{ boxShadow: '0 0 0 .5px var(--ship-border-base)' }}
    >
      {children}
    </div>
  </section>
)

const Switch = () => (
  <span className="flex h-5 w-[30px] justify-end rounded-full bg-[var(--ship-accent)] p-[3px] transition-colors duration-200">
    <span className="size-3.5 rounded-full bg-white" />
  </span>
)

/** A change to a file: `-` lines went, `+` lines came. */
const change = `\
 const config = {
   apiUrl: "https://api.example.com",
   timeout: 5000,
-  debug: true,
+  headers: { "Content-Type": "application/json" },
 };

 async function fetchUser(id: string) {
   const url = \`\${config.apiUrl}/v2/users/\${id}\`;
-  const res = await fetch(url);
+  const res = await fetch(url, { headers: config.headers });
   return res.ok ? res.json() : null;
 }`.split('\n')
const codeParts =
  /("[^"]*"|`[^`]*`)|\b(const|async|function|await|return|null|true)\b|\b(\d+)\b/g
const codeColors = ['green-text', 'accent', 'orange-text']

const CodeLine = ({ code }: { code: string }) => {
  const parts: ReactNode[] = []
  let end = 0
  for (const match of code.matchAll(codeParts)) {
    const color = codeColors[match.slice(1).findIndex(Boolean)]
    parts.push(
      code.slice(end, match.index),
      <span key={match.index} style={{ color: `var(--ship-${color})` }}>
        {match[0]}
      </span>,
    )
    end = match.index + match[0].length
  }
  return [...parts, code.slice(end)]
}

/** Some code, at the size that's picked or pointed at. */
const CodePreview = ({ size }: { size: number }) => (
  <div className="border-t p-4">
    <div className="mb-2 flex h-6 items-center justify-end gap-1.5 px-2 text-[12px]">
      TypeScript
      <Icon name="chevron-down" size={12} color="text-tertiary" />
    </div>
    <div
      className="overflow-hidden rounded-lg"
      style={{ boxShadow: '0 0 0 .5px var(--ship-border-base)' }}
    >
      <div
        className="flex h-9 items-center gap-2 border-b px-3"
        style={primaryText}
      >
        <Icon name="file" color="text-tertiary" />
        src/api/users.ts
        <span className="ml-auto font-mono text-[12px]">
          <span style={{ color: 'var(--ship-green-text)' }}>+2</span>{' '}
          <span style={{ color: 'var(--ship-red-text)' }}>−2</span>
        </span>
      </div>
      <div
        className="whitespace-pre py-1 font-mono"
        style={{ ...primaryText, fontSize: size, lineHeight: 1.67 }}
      >
        {change.map((line, i) => {
          const color = line[0] === '+' ? 'green' : line[0] === '-' && 'red'
          return (
            <div
              // biome-ignore lint/suspicious/noArrayIndexKey: the lines never change
              key={i}
              className="h-[1.67em] px-3"
              style={{
                background: color
                  ? `color-mix(in srgb, var(--ship-${color}-text) 14%, transparent)`
                  : undefined,
              }}
            >
              <CodeLine code={line} />
            </div>
          )
        })}
      </div>
    </div>
  </div>
)

const SIZE_WIDTH = 74
const COLUMN_WIDTH = 640
const HEADER_HEIGHT = 44
/** How far the page scrolls to show the settings for code. */
const SCROLLED = 500

/** Settings › Appearance, in the window's panel. */
export const AppearancePage = ({
  state: { scrolled, codeSize = CODE_SIZE, sizeHighlight },
}: {
  state: SettingsState
}) => (
  <>
    <div
      className="flex items-center gap-1.5 border-b px-4 text-[13px]"
      style={{ ...primaryText, height: HEADER_HEIGHT }}
    >
      <Icon name="settings" color="text-tertiary" />
      <span className="ml-0.5">Settings</span>
      <Icon name="chevron-right" size={12} color="text-quaternary" />
      <Icon name="sun" color="text-tertiary" />
      <span className="ml-0.5">Appearance</span>
      <span className="ml-auto flex h-6 items-center gap-1.5 text-[12px] text-[var(--ship-text-quaternary)]">
        <Icon name="device" size={13} />
        This device
        <Icon name="chevron-down" size={12} />
      </span>
    </div>
    <div
      className="absolute inset-x-0 bottom-0 overflow-hidden"
      style={{ top: HEADER_HEIGHT }}
    >
      {/* `top`, not a transform: the pointer finds things by their layout. */}
      <div
        className="absolute inset-x-0 mx-auto pt-10 text-[13px] leading-5 transition-[top] duration-600 ease-[cubic-bezier(.45,.02,.15,1)]"
        style={{ width: COLUMN_WIDTH, top: scrolled ? -SCROLLED : 0 }}
      >
        <div className="mb-6 h-[50px] px-4">
          <h1 className="text-[22px] font-medium leading-7" style={primaryText}>
            Appearance
          </h1>
          <p className="mt-0.5 text-muted-foreground">How Ship looks.</p>
        </div>
        <Section
          title="Theme"
          actions={['Copy theme JSON', 'Paste theme JSON']}
        >
          <Setting
            name="Theme"
            help={['How Ship looks: its colours, corners and type.']}
          >
            <SelectTrigger>Ship</SelectTrigger>
          </Setting>
          <Setting
            name="Accent"
            help={['The colour of primary buttons, links and the focus ring.']}
          >
            <SelectTrigger>Theme’s own</SelectTrigger>
          </Setting>
          <Setting name="Mode" help={['Light, dark, or as your system is.']}>
            <SelectTrigger>System</SelectTrigger>
          </Setting>
        </Section>
        <Section title="Interface">
          <Setting
            name="Use pointer cursors"
            help={[
              'The hand over every button, link and control.',
              'When off, only links that leave Ship show it.',
            ]}
          >
            <Switch />
          </Setting>
        </Section>
        <Section title="Code">
          <Setting
            name="Code theme"
            help={['In your interface’s light or dark.']}
          >
            <SelectTrigger>Linear</SelectTrigger>
          </Setting>
          <Setting name="Font size">
            <SelectTrigger target="code-size" width={SIZE_WIDTH}>
              {codeSize}px
            </SelectTrigger>
          </Setting>
          <Setting name="Line height">
            <SelectTrigger>Default</SelectTrigger>
          </Setting>
          <CodePreview size={sizeHighlight ?? codeSize} />
        </Section>
      </div>
    </div>
  </>
)

const ROW_HEIGHT = 32
/** From the top of the page to the middle of the Font size setting. */
const SIZE_MIDDLE = HEADER_HEIGHT + 40 + 74 + 275 + 168 + 40 + 63 + 26

/** The sizes, over their field: the picked one lies on the field's own words. */
export function SizeMenu({
  state: { codeSize = CODE_SIZE, sizeHighlight },
  panel: [left, top, width],
}: {
  state: SettingsState
  /** Where the panel is in the window. */
  panel: [left: number, top: number, width: number]
}) {
  const fieldRight = left + (width + COLUMN_WIDTH) / 2 - 16
  const pickedTop = codeSizes.indexOf(codeSize) * ROW_HEIGHT + 5
  return (
    <Popup
      origin={`50% ${pickedTop + ROW_HEIGHT / 2}px`}
      className="w-[112px]"
      style={{
        left: fieldRight - SIZE_WIDTH - 5,
        top: top + SIZE_MIDDLE - SCROLLED - ROW_HEIGHT / 2 - pickedTop,
      }}
    >
      <List>
        {codeSizes.map((size) => (
          <Row
            key={size}
            target={`size-${size}`}
            highlighted={sizeHighlight === size}
            selected={codeSize === size}
          >
            {size}px
          </Row>
        ))}
      </List>
    </Popup>
  )
}
