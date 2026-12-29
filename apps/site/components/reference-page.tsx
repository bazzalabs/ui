import Link from 'next/link'
import { Fragment, type ReactNode } from 'react'
import type { Branch } from '@/lib/anatomy'
import {
  findable,
  type List,
  type Row,
  rowId,
  type Section,
  sectionId,
} from '@/lib/reference'
import {
  alsoIn,
  introOf,
  type PageLink,
  type ReferencePage,
  typeLinks,
} from '@/lib/reference-data'
import { DocComment } from './doc-comment'
import { Finder, type Place } from './finder'
import { ReferenceRow } from './reference-row'

const toPlaces = (branches: readonly Branch[]): Place[] =>
  branches.map(({ name, inside }) => ({
    title: name,
    url: `#${sectionId({ name })}`,
    inside: toPlaces(inside),
  }))

/** The parts as they nest, then what else the page has. */
const placesOf = ({ tree, entry }: ReferencePage): Place[] => [
  ...toPlaces(tree),
  ...toPlaces(entry.rest.map(({ name }) => ({ name, inside: [] }))),
]

interface Links {
  readonly explained: (anchor: string) => readonly PageLink[]
  readonly also: (anchor: string) => readonly PageLink[]
  readonly types: ReadonlyMap<string, string>
}

/** Everything an import has: its parts with what each takes and sets, then its functions and types. */
export function ReferenceBody({
  page,
  explained,
}: {
  page: ReferencePage
  /** The pages that explain what's at an address of this page. */
  explained: (anchor: string) => readonly PageLink[]
}) {
  const links: Links = {
    explained,
    also: (anchor) => alsoIn(page, anchor),
    types: typeLinks(page),
  }
  return (
    <>
      <div className="reference-intro">
        <DocComment>{introOf(page).join('\n\n')}</DocComment>
      </div>
      <Finder places={placesOf(page)} namespace={page.namespace} />
      <div className="reference-sections">
        {page.sections.map((section) => (
          <SectionOf key={section.name} section={section} links={links} />
        ))}
      </div>
    </>
  )
}

const Code = ({ children, id }: { children: ReactNode; id?: string }) => (
  <code className="md-code" id={id}>
    {children}
  </code>
)

function SectionOf({ section, links }: { section: Section; links: Links }) {
  const { name, description, part, lists } = section
  const id = sectionId(section)
  // The first line of a doc comment says what a part does, the others how.
  const [line, ...more] = description?.split('\n') ?? []
  const others = <Others section={section} />
  const takesOthers = (part?.shared.length ?? 0) > 0
  return (
    <section
      className="reference-section"
      id={id}
      aria-labelledby={`${id}-title`}
      {...findable(name)}
    >
      <h2 className="md-h3" id={`${id}-title`}>
        <a className="md-heading-link" href={`#${id}`}>
          {name}
        </a>
        {part?.element && (
          <code className="reference-element">{`<${part.element}>`}</code>
        )}
      </h2>
      {line && (
        <div className="reference-line">
          <DocComment>{line}</DocComment>
        </div>
      )}
      {more.length > 0 && (
        <div className="reference-more">
          <DocComment>{more.join('\n').trim()}</DocComment>
        </div>
      )}
      {part && <SeeAlso anchor={id} links={links} />}
      {takesOthers && !lists.some(({ title }) => title === 'Props') && (
        <ListOf
          list={{ title: 'Props', rows: [] }}
          section={section}
          links={links}
        >
          {others}
        </ListOf>
      )}
      {lists.map((list) => (
        <ListOf
          key={list.title ?? ''}
          list={list}
          section={section}
          links={links}
        >
          {takesOthers && list.title === 'Props' && others}
        </ListOf>
      ))}
    </section>
  )
}

const ListOf = ({
  list,
  section,
  links,
  children,
}: {
  list: List
  section: Section
  links: Links
  children?: ReactNode
}) => (
  <div className="reference-list">
    {list.title && <h3 className="reference-title">{list.title}</h3>}
    <ul className="rows">
      {list.rows.map((row) => {
        const id = rowId(section, list, row)
        return (
          <li
            key={row.name}
            id={id}
            {...findable(row.name, ...(row.aliases ?? []), section.name)}
          >
            {list.title === 'State' ||
            list.title === 'Data attributes' ||
            list.title === 'CSS variables' ? (
              <Fact row={row} id={id} />
            ) : (
              <Opening row={row} id={id} links={links} />
            )}
          </li>
        )
      })}
      {children}
    </ul>
  </div>
)

/** The props every part takes, and its element's own. */
function Others({ section }: { section: Section }) {
  const { shared = [], native, element } = section.part ?? {}
  return (
    <li className="row-others" {...findable(...shared, section.name)}>
      Also takes{' '}
      {shared.map((name, index) => (
        <Fragment key={name}>
          {index > 0 &&
            (index === shared.length - 1 && !native ? ' and ' : ', ')}
          <Code id={`${sectionId(section)}.${name}`}>{name}</Code>
        </Fragment>
      ))}
      {native && (
        <>
          {' and the props of '}
          {element ? <Code>{`<${element}>`}</Code> : 'its element'}
        </>
      )}
      .
    </li>
  )
}

/** The name of a row that doesn't open. */
const NameLink = ({ name, id }: { name: string; id: string }) => (
  <a className="row-name" href={`#${id}`}>
    <code>{name}</code>
  </a>
)

/** Something a part sets, all on one row. */
const Fact = ({
  row: { name, type, description },
  id,
}: {
  row: Row
  id: string
}) => (
  <div className="row-fact">
    <NameLink name={name} id={id} />
    <div>
      {description && <DocComment>{description}</DocComment>}
      {type && !(description && type === 'boolean') && (
        <code className="row-type">{type}</code>
      )}
    </div>
  </div>
)

/** How many letters fit in a row's columns. What doesn't is also in what the row opens to. */
const wide = { type: 33, default: 15 }
const narrow = { type: 17 }

function Opening({ row, id, links }: { row: Row; id: string; links: Links }) {
  const { name, type = '', description, parameters = [], returns } = row
  const short = row.short ?? type
  const isLinked = [...namesIn(type)].some((name) => links.types.has(name))
  const more = [
    description && <DocComment key="description">{description}</DocComment>,
    type && (type !== short || isLinked || short.length > narrow.type) && (
      <div
        key="type"
        className={
          type === short && !isLinked && short.length <= wide.type
            ? 'row-narrow'
            : undefined
        }
      >
        <TypeText text={type} own={name} types={links.types} />
      </div>
    ),
    row.default && (
      <p
        key="default"
        className={
          row.default.length <= wide.default ? 'row-narrow' : undefined
        }
      >
        Default: <Code>{row.default}</Code>
      </p>
    ),
    parameters.length > 0 && (
      <dl key="parameters" className="row-parameters">
        {parameters.map(({ name, description }) => (
          <div key={name}>
            <dt>
              <code className="row-name">{name}</code>
            </dt>
            <dd>
              <DocComment>{description}</DocComment>
            </dd>
          </div>
        ))}
      </dl>
    ),
    returns && <DocComment key="returns">{`Returns ${returns}`}</DocComment>,
    row.internal && <p key="internal">Not exported.</p>,
    row.aliases && (
      <p key="aliases">
        Also exported as{' '}
        {row.aliases.map((name, index) => (
          <Fragment key={name}>
            {index > 0 && ', '}
            <Code>{name}</Code>
          </Fragment>
        ))}
        .
      </p>
    ),
    hasLinks(id, links) && <SeeAlso key="links" anchor={id} links={links} />,
  ].filter(Boolean)
  const line = (
    <>
      <code className="row-short">{short}</code>
      {row.required ? (
        <span className="row-default">Required</span>
      ) : (
        row.default && (
          <code className="row-default">
            <span className="sr-only">Default: </span>
            {row.default}
          </code>
        )
      )}
    </>
  )
  // Without anything to add, there's nothing to open.
  return more.length > 0 ? (
    <ReferenceRow
      id={id}
      summary={
        <>
          <code className="row-name">{name}</code>
          {line}
        </>
      }
    >
      {more}
    </ReferenceRow>
  ) : (
    <div className="row-summary">
      <NameLink name={name} id={id} />
      {line}
    </div>
  )
}

/** Names, and what looks like one and isn't: a comment or a value in quotes. */
const tokens = /\/\/.*|'[^'\n]*'|[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*/g
const namesIn = (type: string) => new Set(type.match(tokens))

/** A type, with a link on each name that has a place of its own. */
function TypeText({
  text,
  own,
  types,
}: {
  text: string
  own: string
  types: ReadonlyMap<string, string>
}) {
  const pieces: ReactNode[] = []
  let from = 0
  for (const { 0: token, index } of text.matchAll(tokens)) {
    const url = token === own ? undefined : types.get(token)
    if (!url && !token.startsWith('//')) continue
    pieces.push(
      text.slice(from, index),
      url ? (
        <a key={index} className="md-link" href={url}>
          {token}
        </a>
      ) : (
        <span key={index} className="row-comment">
          {token}
        </span>
      ),
    )
    from = index + token.length
  }
  return (
    <pre className="row-code">
      <code>
        {pieces}
        {text.slice(from)}
      </code>
    </pre>
  )
}

const hasLinks = (anchor: string, { explained, also }: Links) =>
  explained(anchor).length > 0 || also(anchor).length > 0

/** The pages that explain it, and the menus that have it too. */
function SeeAlso({ anchor, links }: { anchor: string; links: Links }) {
  const lines = [
    ['Explained in', links.explained(anchor)],
    ['Also in', links.also(anchor)],
  ] as const
  return lines.map(
    ([label, pages]) =>
      pages.length > 0 && (
        <p key={label} className="see-also">
          {label}{' '}
          {pages.map(({ title, url }, index) => (
            <Fragment key={url}>
              {index > 0 && ', '}
              <Link className="md-link" href={url} prefetch={false}>
                {title}
              </Link>
            </Fragment>
          ))}
        </p>
      ),
  )
}
