import type { ReactNode } from 'react'
import { Icon } from '../icons'
import { Input, List, Popup, Row } from '../kit'
import { chats, filterFields, searchFilters, subagentStates } from './data'
import type { FilterState } from './filters'
import { ModelMark, modelIds, models } from './marks'

/** Where the menu opens: under the sidebar's Filter button. */
export const FILTER_MENU_LEFT = 288
export const FILTER_MENU_TOP = 78

const INPUT_HEIGHT = 38
const LIST_PADDING = 4
const HEADING_HEIGHT = 27
const ROW_HEIGHT = 32
/** How far down the menu a field's row starts. */
function fieldTop(id: string) {
  let top = INPUT_HEIGHT + LIST_PADDING
  for (const { fields } of filterFields) {
    top += HEADING_HEIGHT
    for (const field of fields) {
      if (field.id === id) return top
      top += ROW_HEIGHT
    }
  }
  return top
}

/** Every field, under its heading. */
export const FieldRows = ({
  highlight,
  submenu,
}: {
  highlight?: string
  submenu?: string
}) =>
  filterFields.map(({ heading, fields }) => (
    <div key={heading}>
      <div className="flex h-[27px] items-end px-3.5 pb-1 text-[12px] leading-4 text-muted-foreground">
        {heading}
      </div>
      {fields.map(({ id, name, icon }) => (
        <Row
          key={id}
          target={`field-${id}`}
          submenu
          icon={<Icon name={icon} />}
          highlighted={highlight === id}
          submenuOpen={submenu === id}
        >
          {name}
        </Row>
      ))}
    </div>
  ))

const ChatCount = ({ count }: { count: number }) => (
  <span
    className="ml-auto shrink-0 whitespace-nowrap pl-3 text-[12px] tabular-nums"
    style={{ color: 'var(--ship-text-quaternary)' }}
  >
    {count} chat{count === 1 ? '' : 's'}
  </span>
)

export type FilterMenuState = {
  menuOpen?: boolean
  /** What's typed in the menu. It searches the submenus too. */
  query?: string
  /** A field, or an option in the open submenu. */
  highlight?: string
  submenu?: 'model' | 'subagents'
}

export function FilterMenu({
  state: { query, highlight, submenu, models: picked, failed },
}: {
  state: FilterMenuState & FilterState
}) {
  const option = (
    id: string,
    name: string,
    icon: ReactNode,
    checked: boolean,
    right?: ReactNode,
  ) => (
    <Row
      key={id}
      target={`option-${id}`}
      highlighted={highlight === id}
      checked={checked}
      icon={icon}
      right={right}
    >
      {name}
    </Row>
  )
  const found = query ? searchFilters(query) : null
  return (
    <>
      <Popup
        className={found ? 'w-[288px]' : 'w-[232px]'}
        style={{ left: FILTER_MENU_LEFT, top: FILTER_MENU_TOP }}
      >
        <Input
          value={query}
          placeholder="Filter by…"
          className="!px-3.5 !text-[13px]"
        />
        <List>
          {found ? (
            <>
              {found.fields.map(({ id, name, icon }) => (
                <Row key={id} submenu icon={<Icon name={icon} />}>
                  {name}
                </Row>
              ))}
              {found.options.map(({ id, name, icon, field }) => (
                <Row
                  key={id}
                  target={`option-${id}`}
                  highlighted={highlight === id}
                  checked={!!picked?.some((model) => model === id)}
                  path={[field]}
                  icon={icon}
                >
                  {name}
                </Row>
              ))}
            </>
          ) : (
            <FieldRows highlight={highlight} submenu={submenu} />
          )}
        </List>
      </Popup>
      {submenu && (
        <Popup
          instant
          sub
          className="w-[256px]"
          style={{
            left: FILTER_MENU_LEFT + 230,
            top:
              FILTER_MENU_TOP +
              fieldTop(submenu) -
              (INPUT_HEIGHT + LIST_PADDING),
          }}
        >
          <Input
            placeholder={submenu === 'model' ? 'Model…' : 'Subagents…'}
            className="!px-3.5 !text-[13px]"
          />
          <List>
            {submenu === 'model'
              ? modelIds.map((id) =>
                  option(
                    id,
                    models[id],
                    <ModelMark model={id} />,
                    !!picked?.includes(id),
                    <ChatCount
                      count={chats.filter((chat) => chat.model === id).length}
                    />,
                  ),
                )
              : subagentStates.map(({ id, name, icon, color }) =>
                  option(
                    id,
                    name,
                    <Icon name={icon} color={color} />,
                    id === 'failed' && !!failed,
                  ),
                )}
          </List>
        </Popup>
      )}
    </>
  )
}
