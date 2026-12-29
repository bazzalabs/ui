import { Icon } from '../icons'
import { Caret, GroupLabel, List, Popup, Row } from '../kit'
import { chats } from './data'
import { ModelMark, RepoMark, repoIds, repos } from './marks'

export type ComposerState = {
  /** What's typed so far. */
  reply?: string
  /** An `@` and the letters after it, which open the list of things to mention. */
  mention?: string
  mentionHighlight?: string
}

function MentionMenu({
  query,
  highlight,
}: {
  query: string
  highlight?: string
}) {
  const matches = (name: string) => name.toLowerCase().includes(query)
  const foundRepos = repoIds.filter((id) => matches(repos[id].name))
  return (
    <Popup
      origin="0 100%"
      className="bottom-[calc(100%+8px)] left-0 w-[372px] whitespace-normal"
    >
      <List>
        <GroupLabel first>Chats</GroupLabel>
        {chats
          .filter((chat) => matches(chat.title))
          .slice(0, 4)
          .map((chat) => (
            <Row
              key={chat.id}
              highlighted={highlight === chat.id}
              icon={<Icon name="chat" />}
              right={
                <span className="ml-auto shrink-0 pl-3 text-[12px] text-muted-foreground">
                  {repos[chat.repo].name}
                </span>
              }
            >
              {chat.title}
            </Row>
          ))}
        {foundRepos.length > 0 && (
          <>
            <GroupLabel>Repositories</GroupLabel>
            {foundRepos.map((id) => (
              <Row key={id} icon={<RepoMark repo={id} />}>
                {repos[id].name}
              </Row>
            ))}
          </>
        )}
      </List>
    </Popup>
  )
}

/** Where a reply to the agent is written. */
export function Composer({
  state: { reply, mention, mentionHighlight },
  width,
}: {
  state: ComposerState
  width: number
}) {
  const typed = !!reply || mention !== undefined
  return (
    <div className="relative text-left" style={{ width }}>
      <div
        data-target="composer"
        className="relative rounded-xl bg-popover"
        style={{
          height: 108,
          boxShadow:
            '0 0 0 .5px var(--ship-border-base), var(--ship-shadow-low)',
          color: 'var(--ship-text-primary)',
        }}
      >
        <div
          className="relative z-10 whitespace-pre-wrap px-3 pt-3"
          style={{ fontSize: 15, lineHeight: 1.6 }}
        >
          {!typed && (
            <span style={{ color: 'var(--ship-text-quaternary)' }}>
              <Caret />
              Reply…
            </span>
          )}
          {reply && <span>{reply}</span>}
          {mention !== undefined && (
            <span className="relative">
              {mention}
              <Caret />
              <MentionMenu
                query={mention.slice(1).toLowerCase()}
                highlight={mentionHighlight}
              />
            </span>
          )}
          {typed && mention === undefined && <Caret />}
        </div>
        <div
          className="absolute inset-x-2 bottom-2 flex h-7 items-center gap-1 text-[13px]"
          style={{ color: 'var(--ship-text-secondary)' }}
        >
          <span className="flex items-center gap-1.5 px-2">
            <ModelMark model="claude" />
            Claude Opus 5.5
            <span className="pl-1 text-muted-foreground">High</span>
          </span>
          <span className="flex items-center gap-1.5 px-2">
            <Icon name="access" />
            Full access
          </span>
          <span className="ml-auto flex items-center gap-1.5 px-1.5">
            <svg
              width="14"
              height="14"
              viewBox="0 0 14 14"
              fill="none"
              strokeWidth="2"
              className="-rotate-90"
              aria-hidden="true"
            >
              <circle
                cx="7"
                cy="7"
                r="5.6"
                stroke="var(--ship-border-strong)"
              />
              <circle
                cx="7"
                cy="7"
                r="5.6"
                stroke="var(--ship-text-tertiary)"
                strokeDasharray="14.8 40"
              />
            </svg>
            42%
          </span>
          <span className="grid size-7 place-items-center">
            <Icon name="add" size={16} />
          </span>
          <span
            className="grid size-6 place-items-center rounded-full transition-colors duration-150"
            style={
              typed
                ? { background: 'var(--ship-accent)', color: '#fff' }
                : {
                    background: 'var(--ship-bg-tint)',
                    color: 'var(--ship-text-tertiary)',
                  }
            }
          >
            <Icon name="arrow-up" />
          </span>
        </div>
      </div>
      <div className="flex h-8 items-center gap-5 px-3 text-[13px] text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <Icon name="device" />
          MacBook Pro
        </span>
        <span className="flex items-center gap-1.5">
          <Icon name="folder" />
          menu-search worktree
        </span>
        <span className="ml-auto flex items-center gap-1.5">
          <Icon name="git-branch" />
          menu-search
        </span>
      </div>
    </div>
  )
}
