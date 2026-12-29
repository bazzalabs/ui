import { createMarkdownRenderer } from 'fumadocs-core/content/md'
import { remarkGfm } from 'fumadocs-core/mdx-plugins'
import { asMarkdown, md } from 'fumadocs-core/server'
import type { ReactNode } from 'react'
import typesMeta from '@/.types/types-meta.json'
import { ownType, shortType } from '@/lib/short-type'
import type {
  EnumMemberMeta,
  MetaOutput,
  PropMeta,
  TypeMeta,
} from '@/scripts/build-types-meta'
import { CopySnippet } from './copy'
import { PropRow } from './prop-row'
import { prose } from './prose'

/*
 * The tables of a reference page, from the types `bun run docs:type-gen` reads
 * out of the packages. Each calls `asMarkdown` first, so `renderToMarkdown`
 * renders it instead of leaving it as a component.
 */

const packages = typesMeta as MetaOutput

interface TypeName {
  readonly type: string
  /** The package the type is in. Without one, the first that has it. */
  readonly pkg?: string
}

const findType = ({ type, pkg }: TypeName): TypeMeta | undefined =>
  pkg
    ? packages[pkg]?.types[type]
    : Object.values(packages).find(({ types }) => types[type])?.types[type]

const { MarkdownServer } = createMarkdownRenderer({
  remarkPlugins: [remarkGfm],
})

/** What a table's cell says when there's nothing to say. */
const none = '—'

/** A description from a doc comment, which is markdown. */
function Description({ children }: { children?: string }) {
  const isMarkdown = asMarkdown()
  if (!children) return none
  return isMarkdown ? (
    children.replace(/\s+/g, ' ')
  ) : (
    <MarkdownServer components={prose}>{children}</MarkdownServer>
  )
}

function Code({ children }: { children: string }) {
  asMarkdown()
  return <code className="md-code">{children.replace(/\s+/g, ' ')}</code>
}

const markdownRow = (cells: readonly string[]) => `| ${cells.join(' | ')} |`

const markdownCell = async (cell: ReactNode) =>
  (await md`${cell}`).trim().replaceAll('|', '\\|')

function ReferenceTable({
  head,
  rows,
}: {
  head: readonly string[]
  rows: readonly { readonly name: string; readonly cells: ReactNode[] }[]
}) {
  // A `<table>` becomes markdown too, with every cell as wide as the longest type.
  if (asMarkdown())
    return Promise.all(
      rows.map(async ({ cells }) =>
        markdownRow(await Promise.all(cells.map(markdownCell))),
      ),
    ).then((lines) =>
      [
        '',
        markdownRow(head),
        markdownRow(head.map(() => '---')),
        ...lines,
        '',
        '',
      ].join('\n'),
    )
  return (
    <div className="table-scroll">
      <table className="md-table reference">
        <thead>
          <tr>
            {head.map((title) => (
              <th key={title} className="md-th">
                {title}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ name, cells }) => (
            <tr key={name}>
              {cells.map((cell, index) => (
                <td key={head[index]} className="md-td">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** What stands in for a table whose type has nothing to list. */
function Nothing({
  what,
  has,
  type,
  pkg,
}: TypeName & { what: string; has: string }) {
  asMarkdown()
  return (
    <p className="md-p reference-nothing">
      {what} <Code>{type}</Code> not found or has no {has}
      {pkg ? ` in package ${pkg}` : ''}
    </p>
  )
}

const Detail = ({ name, children }: { name: string; children: ReactNode }) => (
  <div className="prop-detail">
    <dt>{name}</dt>
    <dd>{children}</dd>
  </div>
)

/** Props with their types and defaults. On the site each opens to its description and whole type. */
function PropTable({ props }: { props: readonly PropMeta[] }) {
  if (asMarkdown())
    return (
      <ReferenceTable
        head={['Property', 'Type', 'Default', 'Description']}
        rows={props.map((prop) => ({
          name: prop.name,
          cells: [
            <Code key="name">{`${prop.name}${prop.required ? '' : '?'}`}</Code>,
            <Code key="type">{ownType(prop)}</Code>,
            prop.default ? <Code key="default">{prop.default}</Code> : none,
            <Description key="description">{prop.description}</Description>,
          ],
        }))}
      />
    )
  return (
    <div className="props">
      <div className="props-head">
        <span>Property</span>
        <span>Type</span>
        <span className="prop-default">Default</span>
      </div>
      {props.map((prop) => (
        <PropRow
          key={prop.name}
          summary={
            <>
              <code className="prop-name">
                {prop.name}
                {!prop.required && '?'}
              </code>
              <code className="prop-type">{shortType(prop)}</code>
              <code className="prop-default">{prop.default ?? none}</code>
            </>
          }
        >
          <dl>
            <Detail name="Property">
              <Code>{prop.name}</Code>
            </Detail>
            <Detail name="Required">
              {prop.required ? 'Yes' : 'Optional'}
            </Detail>
            {prop.default && (
              <Detail name="Default">
                <Code>{prop.default}</Code>
              </Detail>
            )}
            {prop.description && (
              <Detail name="Description">
                <Description>{prop.description}</Description>
              </Detail>
            )}
            <Detail name="Type">
              <code className="prop-whole-type">
                {prop.formattedType ?? ownType(prop)}
              </code>
            </Detail>
            {prop.referencePath && (
              <Detail name="Reference">
                <Code>{prop.referencePath}</Code>
              </Detail>
            )}
          </dl>
        </PropRow>
      ))}
    </div>
  )
}

/** The props of a type. */
export function TypeTableAuto(name: TypeName) {
  asMarkdown()
  const props = findType(name)?.props
  return props?.length ? (
    <PropTable props={props} />
  ) : (
    <Nothing what="Type" has="properties" {...name} />
  )
}

/** The state a part gives its `render`, `className` and `style` functions. */
export function StateTableAuto(name: TypeName) {
  asMarkdown()
  const props = findType(name)?.props
  if (!props?.length)
    return <Nothing what="State type" has="properties" {...name} />
  return (
    <ReferenceTable
      head={['State', 'Type', 'Description']}
      rows={props.map((prop) => ({
        name: prop.name,
        cells: [
          <Code key="name">{prop.name}</Code>,
          <Code key="type">{prop.type}</Code>,
          <Description key="description">{prop.description}</Description>,
        ],
      }))}
    />
  )
}

interface TypeDiffProps {
  readonly baseType: string
  readonly basePackage: string
  readonly derivedType: string
  readonly derivedPackage: string
}

/** The props a type adds to another, or changes. */
export function TypeDiff({
  baseType,
  basePackage,
  derivedType,
  derivedPackage,
}: TypeDiffProps) {
  asMarkdown()
  const base = findType({ type: baseType, pkg: basePackage })?.props ?? []
  const derived =
    findType({ type: derivedType, pkg: derivedPackage })?.props ?? []
  const isInBase = (prop: PropMeta) =>
    base.some(
      ({ name, type, required, default: value }) =>
        name === prop.name &&
        type === prop.type &&
        required === prop.required &&
        value === prop.default,
    )
  const own = derived.filter((prop) => !isInBase(prop))
  if (own.length > 0) return <PropTable props={own} />
  return (
    <p className="md-p reference-nothing">
      <Code>{derivedType}</Code> has no additional or modified properties
      compared to <Code>{baseType}</Code>
    </p>
  )
}

/** A part's own name in the DOM, which a stylesheet finds it by. It's in the same enum as its data attributes. */
const isSlot = ({ name, value }: EnumMemberMeta) =>
  name === 'slot' && value.startsWith('bazzaui-')

/** The data attributes a part sets. */
export function DataAttrsTable(name: TypeName) {
  asMarkdown()
  const attributes = findType(name)?.members?.filter((one) => !isSlot(one))
  if (!attributes?.length) return null
  return (
    <ReferenceTable
      head={['Attribute', 'Description']}
      rows={attributes.map(({ name, value, description, valueType }) => ({
        name,
        cells: [
          <Code key="name">{value}</Code>,
          <>
            <Description>{description}</Description>
            {valueType && (
              <>
                {' '}
                <Code>{valueType}</Code>
              </>
            )}
          </>,
        ],
      }))}
    />
  )
}

/** The CSS variables a part sets. */
export function CssVarsTable(name: TypeName) {
  asMarkdown()
  const variables = findType(name)?.members
  if (!variables?.length)
    return <Nothing what="CSS variables enum" has="members" {...name} />
  return (
    <ReferenceTable
      head={['Variable', 'Type', 'Description']}
      rows={variables.map(({ name, value, description, valueType }) => ({
        name,
        cells: [
          <Code key="name">{value}</Code>,
          valueType ? (
            <Code key="type">{valueType.replace(/^\{|\}$/g, '')}</Code>
          ) : (
            none
          ),
          <Description key="description">{description}</Description>,
        ],
      }))}
    />
  )
}

/** The selector that finds a part in a stylesheet. */
export function CssSelector(name: TypeName) {
  const slot = findType(name)?.members?.find(isSlot)?.value
  if (asMarkdown())
    return (
      slot && (
        <p>
          CSS selector: <code>{`[${slot}]`}</code>
        </p>
      )
    )
  return (
    slot && (
      <p className="md-p css-selector">
        CSS selector <CopySnippet code={`[${slot}]`} />
      </p>
    )
  )
}
