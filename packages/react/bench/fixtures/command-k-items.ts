/**
 * Ship's ⌘K's items, as `shell/CommandMenu.tsx` builds them as it opens, from
 * each group's commands (`shell/commands/*.ts`): what the `command-k` fixture
 * (`command-k.tsx`) and its floor app show.
 */
import * as React from 'react'
import { addAppTime } from './app-time.js'
import {
  type Chat,
  type CommandKData,
  type SettingsPage,
  settledWords,
} from './data.js'
import type { CommandMenuContext, Entry, PageEntry } from './ship-menu.js'

/** Watch…'s `id`: `openCommandMenuOn` opens ⌘K on it (`WatchPages.tsx`). */
export const WATCH_PAGE = 'watch'
const SNOOZE_PAGE = 'snooze'
const GO_TO_PULL_REQUEST = 'go-to-pull-request'

const noop = () => {}

/**
 * Theme choices lead the search results they match well, ahead of chats and
 * pull requests; a weak match ranks by its score (`appCommands.ts`).
 */
const THEME_LEAD = { order: -1, orderMinScore: 0.5 } as const

const RELOAD_KEYWORDS = [
  'mcp',
  'config',
  'sign in',
  'login',
  'reconnect',
  'server',
  'opencode',
]

const item = (
  label: string,
  rest: Omit<Extract<Entry, { kind: 'item' }>, 'kind' | 'label'> = {},
): Entry => ({ kind: 'item', label, onSelect: noop, ...rest })

const page = (
  label: string,
  items: readonly Entry[],
  rest: Omit<PageEntry, 'kind' | 'label' | 'items'> = {},
): PageEntry => ({ kind: 'page', label, items, ...rest })

/** A choice among a few, as a page: what's chosen now marked, and said after its label. */
const choicePage = (
  label: string,
  icon: string,
  choices: readonly { value: string; label: string }[],
  chosen: string,
  keywords: readonly string[] = [],
): PageEntry => ({
  kind: 'page',
  label,
  icon,
  keywords,
  ...(choices.find((choice) => choice.value === chosen) === undefined
    ? {}
    : {
        detail: choices.find((choice) => choice.value === chosen)?.label ?? '',
      }),
  items: choices.map((choice) => ({
    kind: 'item',
    label: choice.label,
    current: choice.value === chosen,
    onSelect: noop,
  })),
})

const chatPlace = (chat: Chat) => chat.repo ?? 'No repo'

/** The chat on screen's own commands (`chatCommands.ts`). */
export function chatCommands(data: CommandKData): Entry[] {
  const snoozePresets = [
    ['Later today', '6:00 PM'],
    ['Tomorrow', 'Sat 9:00 AM'],
    ['This weekend', 'Sat 9:00 AM'],
    ['Next week', 'Mon 9:00 AM'],
    ['In a month', 'Jan 4, 9:00 AM'],
  ] as const
  const firstModel = data.providers[0]?.models[0]?.value ?? ''
  return [
    item('Stop the turn', {
      icon: 'stop',
      keywords: ['interrupt', 'cancel', 'halt'],
    }),
    item('Settle', { icon: 'check', keywords: ['done', 'finish'] }),
    item('Park', { icon: 'parked' }),
    page(
      'Snooze…',
      snoozePresets.map(([label, detail]) =>
        item(label, { icon: 'clock', detail }),
      ),
      {
        id: SNOOZE_PAGE,
        icon: 'clock',
        keywords: ['snooze', 'later', 'remind', 'defer'],
        placeholder: 'Try “fri 3pm” or “in 2 hours”',
      },
    ),
    item('Pin', { icon: 'pin', keywords: ['needs you', 'top'] }),
    page(
      'Add to Favorites',
      ['Inbox zero', 'This week', 'Ideas', 'Bugs'].map((folder) =>
        item(folder, { icon: 'folder' }),
      ),
      { icon: 'favorite', keywords: ['favorite', 'folder'] },
    ),
    item('Rename…', {
      icon: 'edit',
      keywords: ['title', 'rename chat', 'name'],
    }),
    item('Regenerate title', {
      icon: 'sparkle',
      keywords: ['title', 'rename chat', 'name'],
    }),
    // The composer's pickers as pages: each model under its provider.
    page(
      'Change model…',
      data.providers.map(
        (provider): Entry => ({
          kind: 'group',
          label: provider.name,
          items: provider.models.map((model) =>
            item(model.label, {
              current: model.value === firstModel,
              keywords: [provider.name],
            }),
          ),
        }),
      ),
      {
        icon: 'model',
        keywords: ['model', 'provider'],
        detail: data.providers[0]?.models[0]?.label ?? '',
      },
    ),
    choicePage(
      'Change effort…',
      'effort',
      ['Low', 'Medium', 'High', 'Max'].map((label) => ({
        value: label.toLowerCase(),
        label,
      })),
      'high',
      ['effort', 'thinking', 'reasoning'],
    ),
    choicePage(
      'Change access…',
      'access',
      [
        { value: 'ask', label: 'Ask first' },
        { value: 'full', label: 'Full access' },
      ],
      'full',
      ['access', 'permission'],
    ),
    // Watch… (`WatchPages.tsx`): pull requests and stacks, Linear issues,
    // npm packages, each a page of its own.
    page(
      'Watch…',
      [
        page(
          'Pull requests…',
          data.stacks.flatMap((stack) => [
            item(stack.title, {
              key: `stack:${stack.id}`,
              icon: 'stack',
              // Watched already, or with nothing open: off (`WatchPages.tsx`).
              ...(stack.id.endsWith('3')
                ? { disabled: true, detail: 'Watching' }
                : { detail: `${stack.prs.length} open` }),
              keywords: stack.prs.flatMap((pr) => [
                pr.title,
                String(pr.number),
                `#${pr.number}`,
              ]),
            }),
            ...stack.prs.map((pr) =>
              item(pr.title, {
                key: `pr:${pr.number}`,
                icon: 'pull-request',
                ...(pr.number % 4 === 0
                  ? { disabled: true, detail: `#${pr.number} · Merged` }
                  : { detail: `#${pr.number}` }),
                keywords: [String(pr.number), `#${pr.number}`],
              }),
            ),
          ]),
          {
            icon: 'pull-request',
            placeholder: 'Search pull requests and stacks, or paste a link',
            keywords: ['stack', 'github'],
          },
        ),
        page(
          'Linear issue…',
          data.linearIssues.map((issue) => item(issue, { icon: 'linear' })),
          { icon: 'linear', keywords: ['linear', 'issue'] },
        ),
        page(
          'npm package…',
          data.npmPackages.map((name) => item(name, { icon: 'npm' })),
          { icon: 'npm', keywords: ['npm', 'package'] },
        ),
      ],
      {
        id: WATCH_PAGE,
        icon: 'waiting',
        keywords: [
          'subscription',
          'follow',
          'pull request',
          'stack',
          'linear',
          'issue',
          'npm',
        ],
      },
    ),
    item('Deliver the waiting update', {
      icon: 'notification',
      keywords: ['deliver now', 'watching', 'held'],
    }),
    page(
      'Stop watching…',
      data.watching.map((label) => item(label, { icon: 'pull-request' })),
      {
        icon: 'view',
        keywords: [
          'unwatch',
          'subscription',
          'pull request',
          'stack',
          'package',
        ],
      },
    ),
    item('Move…', {
      icon: 'arrow-right',
      keywords: ['worktree', 'checkout', 'branch', 'repo'],
    }),
    // Refused, with why, where it can't fork (`newAsideCommand`).
    item('New aside', {
      icon: 'fork',
      keywords: ['aside', 'side question', 'fork'],
      disabled: true,
      detail: "Its harness can't fork a chat",
    }),
    item('Show files', {
      icon: 'folder',
      keywords: ['files', 'tree', 'worktree', 'browse', 'panel'],
      shortcut: ['mod', 'shift', 'e'],
    }),
    item('Show changes', {
      icon: 'changes',
      keywords: ['diff', 'changes', 'review', 'branch', 'uncommitted'],
    }),
    item('Archive…', { icon: 'archive', keywords: ['archive chat'] }),
  ]
}

function settingsPage(settings: SettingsPage): PageEntry {
  return page(
    settings.label,
    [
      ...settings.rows.map((row) => item(row, { icon: 'settings' })),
      ...settings.pages.map(settingsPage),
    ],
    { icon: 'settings' },
  )
}

/** What ⌘K shows, made as it opens (`CommandMenu.tsx`'s `build`). */
export function build(data: CommandKData): Entry[] {
  const { chat } = data
  const group = data.groups.find((each) => each.name === chat.repo)
  const which = (number: number, title: string) => `#${number} ${title}`
  return [
    { kind: 'group', label: 'Chat', items: chatCommands(data) },
    ...(group === undefined
      ? []
      : [
          {
            kind: 'group' as const,
            label: 'Repo',
            items: [
              ...group.copies.slice(1).map((copy) =>
                item(`View ${group.name} on ${copy.device.name}`, {
                  icon: 'home',
                  keywords: ['repo', 'view repo', copy.device.name],
                }),
              ),
              item(`New chat in ${group.name}`, {
                icon: 'edit',
                keywords: ['repo chat', 'main checkout'],
              }),
              item('Repository settings…', {
                icon: 'settings',
                keywords: ['repo settings', 'name', 'icon', 'image', 'scripts'],
              }),
              item('Copy checkout path', {
                icon: 'copy',
                keywords: ['path', 'main checkout', 'folder'],
                detail: group.copies[0]?.path ?? '',
              }),
            ],
          },
          {
            kind: 'group' as const,
            label: `${group.name} worktree`,
            items: [
              item('Open in editor', { icon: 'code' }),
              item('Open in terminal', { icon: 'terminal' }),
              item('Copy worktree path', { icon: 'copy' }),
            ],
          },
        ]),
    ...(data.chatPrs.length === 0
      ? []
      : [
          {
            kind: 'group' as const,
            label: 'Pull requests',
            items: data.chatPrs.flatMap((pr) => {
              const keywords = [
                'pull request',
                'pr',
                `#${pr.number}`,
                `${pr.number}`,
                pr.title,
              ]
              return [
                item('Open pull request', {
                  icon: 'pull-request',
                  detail: which(pr.number, pr.title),
                  keywords,
                }),
                item('Mark ready', {
                  icon: 'pull-request',
                  detail: which(pr.number, pr.title),
                  keywords,
                }),
                item('Merge…', {
                  icon: 'git-merge',
                  detail: which(pr.number, pr.title),
                  keywords,
                }),
              ]
            }),
          },
        ]),
    {
      kind: 'group',
      label: 'Preview',
      items: [
        item('Show preview', { icon: 'preview' }),
        item('Open a new tab', { icon: 'add' }),
      ],
    },
    {
      kind: 'group',
      label: 'Go to',
      items: [
        page(
          'Go to chat…',
          data.chats.map((each) =>
            item(each.title, {
              icon: each.settledAt === null ? 'messages' : 'checks',
              detail:
                each.settledAt === null
                  ? chatPlace(each)
                  : settledWords(each.settledAt),
              keywords: [chatPlace(each), each.device.name],
            }),
          ),
          { icon: 'messages', keywords: ['open', 'switch', 'conversation'] },
        ),
        page(
          'Go to repo…',
          data.groups.flatMap((each) =>
            each.copies.map((copy) =>
              item(
                each.copies.length > 1
                  ? `${each.name} on ${copy.device.name}`
                  : each.name,
                { keywords: [copy.device.name, copy.path] },
              ),
            ),
          ),
          { icon: 'repo', keywords: ['open', 'switch', 'repository'] },
        ),
        page(
          'Go to pull request…',
          data.prs.map((pr) =>
            item(pr.title, {
              key: pr.key,
              icon: 'pull-request',
              description: `${pr.repo} #${pr.number} · ${pr.author} · ${pr.standing}`,
              keywords: [pr.stack, pr.repo, `#${pr.number}`, String(pr.number)],
            }),
          ),
          {
            id: GO_TO_PULL_REQUEST,
            icon: 'pull-request',
            keywords: [
              'pr',
              'open pull request',
              'github',
              'stack',
              'merged',
              'closed',
            ],
            placeholder: 'Search pull requests…',
            prefix: '#',
          },
        ),
        page(
          'Merge a stack…',
          data.mergeable.map((stack, index) =>
            item(stack.title, {
              icon: 'git-merge',
              // A merge under way on its line: off (`stackCommands.ts`).
              ...(index === 0
                ? { disabled: true, detail: 'A merge is running' }
                : { detail: `Merge all ${stack.prs.length}` }),
              keywords: stack.prs.map((pr) => `#${pr.number}`),
            }),
          ),
          { icon: 'git-merge', keywords: ['merge', 'ready', 'pull request'] },
        ),
        item('Dashboard', { icon: 'dashboard', keywords: ['home', 'inbox'] }),
        item('Usage', {
          icon: 'usage',
          keywords: ['limits', 'subscriptions', 'claude', 'codex'],
        }),
        item('Settings', {
          icon: 'settings',
          shortcut: ['mod', ','],
          keywords: ['preferences', 'devices', 'pair'],
        }),
        page('Go to settings…', data.settings.map(settingsPage), {
          icon: 'settings',
          keywords: ['preferences'],
        }),
      ],
    },
    {
      kind: 'group',
      label: 'Create',
      items: [
        item('New chat', {
          icon: 'edit',
          shortcut: ['mod', 'n'],
          keywords: ['compose', 'start'],
        }),
        item('New chat with no repo', {
          icon: 'messages',
          keywords: ['scratch', 'free'],
        }),
        page(
          'New chat in a repo…',
          data.groups.map((each) => item(each.name)),
          { icon: 'messages', keywords: ['repo chat', 'main checkout'] },
        ),
        item('Add repo…', {
          icon: 'add',
          keywords: ['repository', 'folder', 'checkout'],
        }),
      ],
    },
    {
      kind: 'group',
      label: 'Advanced',
      items: [
        // OpenCode restarting (`openCodeCommands.ts`, `busy`): Reload is a
        // row, off, and Restart… a page that's off with its rows in it, found
        // by its row alone (`searchedInside: false`).
        item('Reload OpenCode', {
          icon: 'refresh',
          keywords: RELOAD_KEYWORDS,
          disabled: true,
          detail: 'Restarting…',
        }),
        page(
          'Restart OpenCode…',
          [
            item('Restart OpenCode', { icon: 'stop' }),
            item('Reload instead', {
              icon: 'refresh',
              description:
                'Picks up config and sign-ins without stopping turns',
            }),
          ],
          {
            icon: 'stop',
            keywords: [...RELOAD_KEYWORDS, 'stuck', 'kill'],
            placeholder: 'Restart, or reload instead…',
            searchedInside: false,
            disabled: true,
            detail: 'Restarting…',
          },
        ),
      ],
    },
    {
      kind: 'group',
      label: 'App',
      items: [
        // Theme choices lead the results they match well (`THEME_LEAD`).
        page(
          'Change interface theme',
          ['Light', 'Dark', 'System'].map((label) =>
            item(label, {
              icon:
                label === 'Dark'
                  ? 'moon'
                  : label === 'Light'
                    ? 'sun'
                    : 'device',
              keywords: ['theme'],
              current: label === 'System',
              ...THEME_LEAD,
            }),
          ),
          { icon: 'sun', ...THEME_LEAD },
        ),
        item('Hide subscription details', { icon: 'hidden' }),
        page(
          'Switch flag…',
          data.flags.map((flag) =>
            page(
              flag.title,
              flag.choices.map((choice) =>
                item(choice, { current: choice === 'Off' }),
              ),
              { icon: 'flag', detail: 'Off' },
            ),
          ),
          { icon: 'flag', keywords: ['feature flag', 'experiment'] },
        ),
        // Looking already: off, saying so (`appCommands.ts`).
        item('Check for updates', {
          icon: 'download',
          disabled: true,
          detail: 'Checking…',
        }),
        item('Refresh models', { icon: 'refresh' }),
      ],
    },
    {
      kind: 'group',
      label: 'Developer',
      items: [
        item('Turn on Developer mode', { icon: 'code' }),
        item('Turn on debug info', { icon: 'bug' }),
        item('Annotate', { icon: 'annotate' }),
        item('Show the dev bar', { icon: 'code' }),
        ...data.developerTools.map((tool) => item(tool, { icon: 'code' })),
      ],
    },
  ]
}

/** The first page's rows the arrow keys stop on, in order: a disabled row is passed over. */
export function firstPageRows(data: CommandKData): string[] {
  const rows: string[] = []
  const walk = (entries: readonly Entry[]) => {
    for (const entry of entries) {
      if (entry.kind === 'group') walk(entry.items)
      else if (
        entry.kind !== 'separator' &&
        !('disabled' in entry && entry.disabled)
      )
        rows.push(entry.label)
    }
  }
  walk(build(data))
  return rows
}

/** What it shows: its items, the context of its heading, and the page it opens on. */
export interface Shown {
  readonly open: boolean
  readonly items: readonly Entry[]
  readonly context?: CommandMenuContext
  readonly page?: string
}

/** Opens ⌘K, or opens it on one of the chat's pages (`openCommandMenuOn`). */
export interface CommandKOpener {
  current: ((page?: string) => void) | null
}

/**
 * ⌘K opens or closes the command menu, wherever the window is (Ctrl+K off a
 * Mac). Not when something already took it.
 */
function useCommandMenuShortcut(toggle: () => void, on: boolean) {
  React.useEffect(() => {
    if (!on) return
    const mac = navigator.platform.toLowerCase().startsWith('mac')
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.shiftKey) return
      if (
        mac ? !event.metaKey || event.ctrlKey : !event.ctrlKey || event.metaKey
      )
        return
      if (event.key.toLowerCase() !== 'k') return
      // Held down, it opens once: it toggles.
      event.preventDefault()
      if (event.repeat) return
      toggle()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [toggle, on])
}

/**
 * Ship's `CommandMenu` component's own state: open, the page it's asked to
 * open on, and what it shows, made as it opens and kept while it's open.
 */
export function useCommandMenuItems(
  data: CommandKData,
  hotkey: boolean,
  opener: CommandKOpener | undefined,
) {
  const start = performance.now()
  const [open, setOpen] = React.useState(false)
  const [toggle] = React.useState(() => () => setOpen((was) => !was))
  useCommandMenuShortcut(toggle, hotkey)
  // The chat page it's to open on, set as it's asked to; none for ⌘K's own.
  const on = React.useRef<string | null>(null)
  React.useEffect(() => {
    if (!opener) return
    opener.current = (page) => {
      on.current = page ?? null
      setOpen(true)
    }
    return () => {
      opener.current = null
    }
  }, [opener])
  const chatContext: CommandMenuContext = {
    kind: 'Chat',
    title: data.chat.title,
  }
  /** The chat's own commands alone, on one of its pages. */
  const buildOn = (pageId: string): Shown => ({
    open: true,
    items: [{ kind: 'group', label: 'Chat', items: chatCommands(data) }],
    context: chatContext,
    page: pageId,
  })
  // Made as it opens, and kept while it's open.
  const [made, setMade] = React.useState<Shown>({ open: false, items: [] })
  let shown = made
  if (open !== made.open) {
    shown = open
      ? on.current === null
        ? { open: true, items: build(data), context: chatContext }
        : buildOn(on.current)
      : { ...made, open }
    setMade(shown)
  }
  // Closed: ⌘K next opens as ever, not on the page this one did.
  React.useLayoutEffect(() => {
    if (!open) on.current = null
  }, [open])
  addAppTime(start)
  return { open, setOpen, shown }
}
