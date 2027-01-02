/* Ship's desktop app, redrawn: an inbox of chats on the left, the open one on the right. */
import type { CSSProperties, ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { Icon, type IconName } from '../icons'
import type { BaseState } from '../scene/types'
import { Composer, type ComposerState } from './composer'
import { type Chat, CURRENT_CHAT, chats } from './data'
import {
  FILTER_MENU_LEFT,
  FilterMenu,
  type FilterMenuState,
} from './filter-menu'
import { ActiveFilters, type FilterState } from './filters'
import { RepoMark, repos, StateMark } from './marks'
import {
  AppearancePage,
  SettingsSidebar,
  type SettingsState,
  SizeMenu,
} from './settings'

export const APP_SIZE: [width: number, height: number] = [1360, 820]

const RAIL_WIDTH = 52
const SIDEBAR_WIDTH = 336
const PANEL_LEFT = RAIL_WIDTH + SIDEBAR_WIDTH
const PANEL_TOP = 36
const PANEL_RIGHT = 8
/** The chat's column in the panel. */
const CHAT_INSET = 130
const CHAT_WIDTH = 704
const CHAT_ROW_HEIGHT = 43

export type AppState = BaseState &
  FilterMenuState &
  FilterState &
  ComposerState &
  SettingsState

const iconButton = 'grid size-7 place-items-center rounded-[10px]'
const raised: CSSProperties = {
  background: 'var(--ship-control-secondary-bg)',
  boxShadow: '0 0 0 .5px var(--ship-border-strong), var(--ship-shadow-low)',
}
const primaryText = { color: 'var(--ship-text-primary)' }
const current = { ...raised, ...primaryText }

function TitleBar({ settings }: { settings?: boolean }) {
  const tab = 'flex h-7 w-52 items-center gap-2 rounded-lg px-2.5'
  return (
    <div className="absolute inset-x-0 top-0 h-9 text-[13px]">
      <div className="absolute left-3.5 top-3 flex gap-2">
        {['#ff5f57', '#febc2e', '#28c840'].map((color) => (
          <span
            key={color}
            className="size-3 rounded-full shadow-[inset_0_0_0_.5px_rgb(0_0_0/.14)]"
            style={{ background: color }}
          />
        ))}
      </div>
      <span className="absolute left-[92px] top-[11px]">
        <Icon name="sidebar-left" />
      </span>
      <span
        className="absolute top-[11px] flex gap-4"
        style={{ left: PANEL_LEFT - 56 }}
      >
        <Icon name="chevron-left" />
        <Icon name="chevron-right" color="text-quaternary" />
      </span>
      <div
        className="absolute top-1 flex items-center gap-1.5"
        style={{ left: PANEL_LEFT }}
      >
        <span
          className={tab}
          style={{
            ...primaryText,
            background: 'var(--ship-tab-hover)',
            boxShadow: 'var(--ship-shadow-low)',
          }}
        >
          <Icon name={settings ? 'settings' : 'chat'} />
          {settings ? 'Settings' : 'Inbox'}
        </span>
        <span className={cn(tab, 'text-muted-foreground')}>
          <Icon name="pull-request" />
          Reviews
        </span>
        <span className="px-2 text-muted-foreground">
          <Icon name="add" />
        </span>
      </div>
    </div>
  )
}

const Badge = ({ count }: { count: number }) => (
  <span
    className="absolute -right-2 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full px-1 text-[10px] font-medium leading-none tabular-nums"
    style={raised}
  >
    {count}
  </span>
)

/** The strip of icons down the left edge. */
function Rail({ settings }: { settings?: boolean }) {
  const button = (
    name: IconName,
    { className, badge }: { className?: string; badge?: ReactNode } = {},
  ) => (
    <span className={cn(iconButton, className)}>
      <Icon name={name} size={15} />
      {badge}
    </span>
  )
  return (
    <div className="absolute bottom-2 left-0 top-9 flex w-13 flex-col items-center gap-2 pt-2 text-muted-foreground">
      <span
        className={cn(iconButton, 'relative')}
        style={settings ? undefined : current}
      >
        <Icon name="inbox" size={15} />
        <Badge count={chats.length} />
      </span>
      {button('pull-request', {
        className: 'relative',
        badge: <Badge count={3} />,
      })}
      {button('agent', {
        className: 'relative',
        badge: (
          <span className="absolute right-0 top-0 size-1.5 rounded-full bg-[var(--ship-blue-bg)]" />
        ),
      })}
      {button('parked')}
      {button('history')}
      <span className="h-px w-7 bg-[var(--ship-border-base)]" />
      {button('favorite')}
      {button('device', { className: 'mt-auto' })}
      {button('usage')}
      <span
        data-target="settings"
        className={iconButton}
        style={settings ? current : undefined}
      >
        <Icon name="settings" size={15} />
      </span>
      <img
        src="/landing/kianbazza.png"
        alt=""
        className="mb-1 size-5 rounded-full"
      />
    </div>
  )
}

function ChatRow({
  chat,
  top,
  shown,
}: {
  chat: Chat
  top: number
  shown: boolean
}) {
  const current = chat.id === CURRENT_CHAT
  return (
    <div
      data-target={`chat-${chat.id}`}
      className="absolute left-0 top-0 rounded-lg px-3 py-1 transition-[transform,opacity] duration-300 ease-[cubic-bezier(.45,.02,.15,1)]"
      style={{
        width: SIDEBAR_WIDTH - 16,
        transform: `translateY(${top}px)`,
        opacity: shown ? 1 : 0,
        background: current ? 'var(--ship-bg-shade-row-current)' : undefined,
        color: current
          ? 'var(--ship-text-primary)'
          : 'var(--ship-text-tertiary)',
      }}
    >
      <div className="flex h-[18px] items-center gap-2 text-[13px]">
        <span className="truncate">{chat.title}</span>
        <span className="ml-auto">
          <StateMark state={chat.state} />
        </span>
      </div>
      <div className="flex h-4 items-center gap-1 text-[11px] text-muted-foreground">
        <RepoMark repo={chat.repo} size={12} />
        {repos[chat.repo].name}
        <span className="ml-auto tabular-nums">{chat.ago}</span>
      </div>
    </div>
  )
}

/** The inbox. Chats a filter leaves out fade, and the rest close up. */
function Sidebar({ state: { models, failed } }: { state: FilterState }) {
  const matches = ({ model, subagents }: Chat) =>
    (!models?.length || models.includes(model)) &&
    (!failed || subagents.includes('failed') === (failed === 'includes'))
  const chipRows = (models?.length ? 1 : 0) + (failed ? 1 : 0)
  const firstTop = 84 + (chipRows ? chipRows * 28 + 6 : 0)
  let shownBefore = 0
  return (
    <>
      <div
        className="absolute flex h-7 items-center text-[15px] font-semibold"
        style={{ ...primaryText, left: RAIL_WIDTH + 20, top: 44 }}
      >
        Inbox
        <span className="ml-2 font-normal tabular-nums text-muted-foreground">
          {chats.filter(matches).length}
        </span>
      </div>
      <span
        className={cn(iconButton, 'absolute')}
        style={{ left: 320, top: 44 }}
      >
        <Icon name="search" />
      </span>
      <span
        className="absolute grid size-7 place-items-center rounded-full"
        style={{ left: 352, top: 44, ...raised }}
      >
        <Icon name="compose" />
      </span>
      <div className="absolute" style={{ left: RAIL_WIDTH + 8, top: 0 }}>
        {chats.map((chat) => {
          const shown = matches(chat)
          const top = firstTop + shownBefore * CHAT_ROW_HEIGHT
          if (shown) shownBefore++
          return <ChatRow key={chat.id} chat={chat} top={top} shown={shown} />
        })}
      </div>
    </>
  )
}

const Pill = ({
  icon,
  color,
  children,
}: {
  icon: IconName
  color?: string
  children: ReactNode
}) => (
  <span
    className="flex h-6 items-center gap-1.5 rounded-full px-2.5 text-[12px]"
    style={{ background: 'var(--ship-bg-tint)' }}
  >
    <Icon name={icon} size={13} color={color} />
    {children}
  </span>
)

const InlineCode = ({ children }: { children: ReactNode }) => (
  <code className="rounded-[4px] bg-[var(--ship-bg-code)] px-1 py-px font-mono text-[.88em] shadow-[var(--ship-shadow-code)]">
    {children}
  </code>
)

/** Where the window's page is. */
const Panel = ({ children }: { children: ReactNode }) => (
  <div
    className="absolute overflow-hidden rounded-xl"
    style={{
      left: PANEL_LEFT,
      right: PANEL_RIGHT,
      top: PANEL_TOP,
      bottom: 8,
      background: 'var(--ship-bg-base)',
      boxShadow: '0 0 0 .5px var(--ship-border-edge), var(--ship-shadow-low)',
    }}
  >
    {children}
  </div>
)

/** The open chat: a question, an answer, a pull request and two subagents. */
const ChatPage = () => (
  <>
    <div
      className="flex h-11 items-center gap-1.5 border-b px-4 text-[13px]"
      style={primaryText}
    >
      <RepoMark repo="bazza" size={16} />
      <span className="ml-0.5">{repos.bazza.name}</span>
      <Icon name="chevron-right" size={12} color="text-quaternary" />
      <Icon name="chat" />
      Search menus before they load
      <span className="ml-auto flex items-center gap-2 text-[var(--ship-text-secondary)]">
        <Pill icon="pull-request" color="green-text">
          1 open
        </Pill>
        <Pill icon="agent">2 agents</Pill>
        <Icon name="sidebar-right" />
        <Icon name="more" />
      </span>
    </div>
    <div
      className="absolute top-14 text-[15px] leading-6"
      style={{ ...primaryText, left: CHAT_INSET, width: CHAT_WIDTH }}
    >
      <div className="flex justify-end">
        <div
          className="max-w-[540px] rounded-[10px] px-3 py-1.5 text-[15px] leading-6"
          style={{ ...primaryText, background: 'var(--ship-bg-shade)' }}
        >
          Search should reach every submenu, even one that hasn’t loaded its
          rows yet.
        </div>
      </div>
      <div className="mt-6 flex h-6 items-center gap-2 text-[13px] text-muted-foreground">
        <span className="rounded-full bg-[var(--ship-bg-tint)] px-2 py-0.5 text-[12px]">
          Worked for 4m 12s
        </span>
        9 Edit, 6 Shell, 11 Read
        <Icon name="caret-right" size={11} color="text-quaternary" />
      </div>
      <p className="mt-3">
        It does now. When someone types two letters, the menu searches the rows
        it has and asks each submenu’s loader for the rest. Results join the
        list as they come back, and the row you’re on stays under the highlight.
      </p>
      <p className="mt-3">
        Set it with <InlineCode>deepSearch</InlineCode> on the surface. To wait
        for everything first, use{' '}
        <InlineCode>asyncResultBehavior: 'block'</InlineCode>.
      </p>
      <div
        className="mt-5 overflow-hidden rounded-xl bg-popover text-[13px]"
        style={{
          boxShadow:
            '0 0 0 .5px var(--ship-border-base), var(--ship-shadow-low)',
        }}
      >
        <div className="flex h-11 items-center gap-2 px-3.5">
          <Icon name="pull-request" color="green-text" />
          <span className="font-medium">Search menus before they load</span>
          <span className="tabular-nums text-muted-foreground">#743</span>
          <span className="ml-auto flex items-center gap-1.5 text-muted-foreground">
            <Icon name="check-circle" color="green-text" />
            14 checks passed
          </span>
        </div>
        <div className="flex h-9 items-center gap-2 border-t px-3.5 text-muted-foreground">
          <Icon name="git-branch" />
          menu-search
          <span className="ml-auto font-mono text-[12px]">
            <span style={{ color: 'var(--ship-green-text)' }}>+412</span>{' '}
            <span style={{ color: 'var(--ship-red-text)' }}>−96</span>
          </span>
        </div>
      </div>
      <div className="mt-4 grid gap-2 text-[13px] text-[var(--ship-text-secondary)]">
        <div className="flex items-center gap-2">
          <Icon name="check" color="accent" />
          Checked every loader against slow answers
          <span className="tabular-nums text-muted-foreground">2m 40s</span>
        </div>
        <div className="flex items-center gap-2">
          <Icon name="play" color="blue-text" />
          Reviewing the change for bugs
          <span className="tabular-nums text-muted-foreground">1m 08s</span>
        </div>
      </div>
      <p className="mt-5">
        Should a search stop when the menu closes, or finish in the background
        so the next open is instant?
      </p>
    </div>
  </>
)

/** The whole window. `children` are drawn over it, where the filter menu would open. */
export function AppWindow({
  state,
  children,
}: {
  state: AppState
  children?: ReactNode
}) {
  const { settings } = state
  // Kept while settings show, so nothing pops in again on the way back.
  const inInbox = { visibility: settings ? 'hidden' : undefined } as const
  const filtering =
    state.menuOpen || children || state.models?.length || state.failed
  return (
    <>
      <div
        className="absolute inset-0 overflow-hidden rounded-xl"
        style={{
          background: 'var(--ship-bg-sub)',
          boxShadow:
            '0 0 0 1px var(--shot-edge), inset 0 0 0 1px var(--shot-rim), 0 2px 18px 2px color-mix(in srgb, var(--shot-rim) 45%, transparent), 0 70px 120px -30px var(--shot-cast)',
          transform: 'translateZ(-1px)',
        }}
      >
        <TitleBar settings={settings} />
        <Rail settings={settings} />
        {settings ? (
          <SettingsSidebar left={RAIL_WIDTH} width={SIDEBAR_WIDTH} />
        ) : (
          <Sidebar state={state} />
        )}
        <Panel>
          {settings ? <AppearancePage state={state} /> : <ChatPage />}
        </Panel>
      </div>
      {settings && state.sizesOpen && (
        <SizeMenu
          state={state}
          panel={[
            PANEL_LEFT,
            PANEL_TOP,
            APP_SIZE[0] - PANEL_LEFT - PANEL_RIGHT,
          ]}
        />
      )}
      <span
        data-target="filter-button"
        className={cn(iconButton, 'absolute')}
        style={{
          ...inInbox,
          left: FILTER_MENU_LEFT,
          top: 44,
          background: filtering ? 'var(--ship-bg-tint)' : undefined,
          color: 'var(--ship-text-secondary)',
        }}
      >
        <Icon name="filter" />
      </span>
      <div
        className="sidebar-chips absolute z-20 flex flex-col items-start gap-1"
        style={{ ...inInbox, left: RAIL_WIDTH + 8, top: 80 }}
      >
        <ActiveFilters state={state} />
      </div>
      {state.menuOpen && <FilterMenu state={state} />}
      <div
        className="absolute"
        style={{
          ...inInbox,
          left: PANEL_LEFT + CHAT_INSET,
          bottom: 18,
          transform: 'translateZ(16px)',
          transformStyle: 'preserve-3d',
        }}
      >
        <Composer state={state} width={CHAT_WIDTH} />
      </div>
      {children}
    </>
  )
}
