/**
 * The `command-k` fixture: Ship's ⌘K, ported from Ship's
 * `apps/desktop/src/renderer/shell/CommandMenu.tsx` (what it shows, built as
 * it opens, and `openCommandMenuOn`), `shell/commands/*.ts` (each group's
 * commands: `chatCommands.ts`, `placeCommands.ts`, `stackCommands.ts`,
 * `workspaceCommands.ts`, `openCodeCommands.ts`, `appCommands.ts`,
 * `modelCommands.ts`) and its wrapper over `@bazza-ui/react`,
 * `packages/ui/src/primitives/command-menu/command-menu.tsx` (with
 * `primitives/menu/menu.tsx`, ported in `ship-menu.tsx`).
 *
 * Behaviours copied: ⌘K (Ctrl+K off a Mac) toggles it from anywhere; it's
 * data-first (`items` → node definitions), its rows virtualized; what's on
 * screen first under its kind (the chat on screen: "Chat", its heading saying
 * the chat's title), then Repo, the chat's worktree, its pull requests,
 * Preview, Go to, Create, Advanced, App and Developer; pages (Go to chat…:
 * every chat on every device, newest first; Go to repo…; Go to pull request…,
 * which `#` typed first opens; Merge a stack…; Go to settings…; Snooze…,
 * Watch… and its pages; the model, effort and access pickers; Switch flag…
 * and each flag's); typing two letters on the first page searches every
 * page (deep search) and shows where a match lives; Backspace in a page's
 * empty search box goes back; the first page and each page stop at their
 * first and last rows (`loop={false}`); searches clear after the exit;
 * `openCommandMenuOn` opens it on the chat's own commands, straight onto its
 * Watch… page (`OpensOn`).
 *
 * Also copied, as Ship's rows carry them: forced order (Change interface
 * theme and its choices lead the results they match with a score of 0.5 or
 * more, `THEME_LEAD`, the library's `forceOrder` and `forceOrderMinScore`);
 * a page found by its row alone (Restart OpenCode…, `searchedInside: false`,
 * the library's `includeInDeepSearch: 'trigger-only'`; it's also disabled
 * here, as Ship's is while OpenCode restarts, so a search never reaches its
 * rows either way); disabled rows with
 * why (New aside, Reload OpenCode, Check for updates, a stack whose merge is
 * running, watched or merged pull requests).
 *
 * Not copied (no bearing on the menu's work, or needing the app): ⌥↵ and the
 * scoped pull request's commands; GitHub's search under Go to pull
 * request… (its rows are Ship's own, `local`); the file pages (fetched);
 * keys typed while it opens onto a page (`Carry`); the panel's motion and
 * eased height; focus return (`finalFocus`); a page's notice (Restart
 * OpenCode…'s words on what it stops); `variant: "danger"` (a style); the
 * pull request on screen's own pages (Checks…, Submit review…, Copy…: none
 * with a chat on screen); Ship's model, effort and agent pickers' marks and
 * descriptions. Ship's Go to chat… is one list,
 * newest first, each chat's device among its keywords: copied as is.
 *
 * Changed: Watch… › Pull requests… lists each stack and then its pull
 * requests as rows, where Ship draws them as a tree (`tree-item`); Go to
 * settings… nests its sections as pages, `depth` deep, so 10x and 100x reach
 * 4 and 6 pages deep (Ship's deepest today is 2, Watch… › Pull requests…).
 */
import * as React from 'react'
import { CommandMenu as Parts } from '../../src/command-menu/index.js'
import type { NodeDef } from '../../src/dropdown-menu/index.js'
import { asApp } from './app-time.js'
import { type CommandKOpener, useCommandMenuItems } from './command-k-items.js'
import type { CommandKData } from './data.js'
import {
  CommandContext,
  type CommandMenuContext,
  type Entry,
  freshOpening,
  menuPrefixes,
  type Opening,
  OpensOn,
  type PageEntry,
  pagePathOf,
  toNodeDefs,
  VirtualRows,
} from './ship-menu.js'

/** ⌘K as Ship's app renders it: its items made as it opens, over Ship's wrapper. */
export function CommandKFixture({
  data,
  hotkey = true,
  trigger = false,
  opener,
}: {
  readonly data: CommandKData
  /** Binds ⌘K: one menu on the page does. */
  readonly hotkey?: boolean
  /** A control that opens it, as a search button in the sidebar. */
  readonly trigger?: boolean
  readonly opener?: CommandKOpener
}) {
  const { open, setOpen, shown } = useCommandMenuItems(data, hotkey, opener)
  return (
    <CommandMenuWrapper
      open={open}
      onOpenChange={setOpen}
      items={shown.items}
      label="Command menu"
      placeholder="Type a command or search…"
      trigger={trigger}
      {...(shown.context === undefined ? {} : { context: shown.context })}
      {...(shown.page === undefined ? {} : { page: shown.page })}
    />
  )
}

// ─── Ship's `CommandMenu` wrapper (`primitives/command-menu`) ────────────────

/** This opening's own: how far it has gone opening on `page`. */
interface Visit {
  readonly opening: { current: Opening }
}

const freshVisit = (): Visit => ({ opening: { current: freshOpening() } })

function CommandMenuWrapper({
  items,
  open,
  onOpenChange,
  trigger,
  placeholder,
  label,
  context,
  page,
}: {
  readonly items: readonly Entry[]
  readonly open: boolean
  readonly onOpenChange: (open: boolean) => void
  readonly trigger: boolean
  readonly placeholder: string
  readonly label: string
  readonly context?: CommandMenuContext
  readonly page?: string
}) {
  const [visit, setVisit] = React.useState(freshVisit)
  const [shownOpen, setShownOpen] = React.useState(open)
  if (open !== shownOpen) {
    setShownOpen(open)
    if (open) setVisit(freshVisit())
  }
  const content = React.useMemo(
    () =>
      asApp(() =>
        toNodeDefs(items, 'command', {
          density: 'command',
          renderPage: (entry, defs, pageId) => (
            <DrawnPage entry={entry} content={defs} pageId={pageId} />
          ),
        }),
      ),
    [items],
  )
  const pagePath = React.useMemo(
    () =>
      page === undefined
        ? undefined
        : asApp(() => pagePathOf(items, page, 'command')),
    [items, page],
  )
  return (
    <Parts.Root
      open={open}
      onOpenChange={(next: boolean) => {
        if (next) visit.opening.current = freshOpening()
        onOpenChange(next)
      }}
    >
      {trigger ? (
        <Parts.Trigger render={<button type="button" />}>Search</Parts.Trigger>
      ) : null}
      <Parts.Portal>
        {/* No dim: the palette floats over the page. It still takes outside clicks. */}
        <Parts.Backdrop className="backdrop" />
        <Parts.Popup aria-label={label} className="command-popup">
          <CommandContext.Provider value={context}>
            {pagePath === undefined ? null : (
              <OpensOn path={pagePath} opening={visit.opening} />
            )}
            <FirstPage
              items={items}
              content={content}
              placeholder={placeholder}
            />
          </CommandContext.Provider>
        </Parts.Popup>
      </Parts.Portal>
    </Parts.Root>
  )
}

/** The first page: its search box and its list. A page's `prefix` typed first opens that page. */
function FirstPage({
  items,
  content,
  placeholder,
}: {
  readonly items: readonly Entry[]
  readonly content: NodeDef[]
  readonly placeholder: string
}) {
  const [search, setSearch] = React.useState('')
  const [jump, setJump] = React.useState<{
    path: readonly string[]
    opening: { current: Opening }
  }>()
  const pages = React.useMemo(() => menuPrefixes(items, 'command'), [items])
  const onSearchChange = (next: string) => {
    // Only the prefix alone, typed into an empty box.
    const hit =
      search === '' ? pages.find((each) => next === each.prefix) : undefined
    if (hit === undefined) {
      setSearch(next)
      return
    }
    setSearch('')
    setJump({ path: hit.path, opening: { current: freshOpening() } })
  }
  return (
    <>
      {jump === undefined ? null : (
        <OpensOn path={jump.path} opening={jump.opening} />
      )}
      <Parts.Surface
        content={content}
        clearSearchOnClose="after-exit"
        search={search}
        onSearchChange={onSearchChange}
        // The highlight stops at the first and last rows.
        loop={false}
        // Typing searches inside pages too, and shows the page a match lives on.
        deepSearch={{ enabled: true, minLength: 2 }}
      >
        <SearchBox placeholder={placeholder} />
        <Parts.List className="list">
          <VirtualRows density="command" />
        </Parts.List>
      </Parts.Surface>
    </>
  )
}

function SearchBox({
  placeholder,
  crumb,
}: {
  readonly placeholder: string
  readonly crumb?: string
}) {
  return (
    <div className="well">
      {crumb ? <span className="crumb">{crumb}</span> : null}
      <Parts.Input
        aria-label={crumb ? `Search ${crumb}` : 'Search commands'}
        placeholder={placeholder}
        className="input"
      />
    </div>
  )
}

/** A page: its own surface, search box and list. */
function DrawnPage({
  entry,
  content,
  pageId,
}: {
  readonly entry: PageEntry
  readonly content: NodeDef[]
  readonly pageId: string
}) {
  return (
    <Parts.Subpage pageId={pageId}>
      <Parts.Surface
        content={content}
        clearSearchOnClose="after-exit"
        loop={false}
      >
        <SearchBox
          placeholder={entry.placeholder ?? 'Search…'}
          crumb={entry.label.replace(/…$/, '')}
        />
        <Parts.List className="list">
          <VirtualRows density="command" />
        </Parts.List>
      </Parts.Surface>
    </Parts.Subpage>
  )
}
