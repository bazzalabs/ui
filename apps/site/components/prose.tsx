import type { MDXComponents } from 'mdx/types'
import Link from 'next/link'
import {
  Children,
  type ComponentProps,
  isValidElement,
  type ReactNode,
} from 'react'
import { CopyCode } from './copy'
import { Icon } from './icons'

const A = ({ href = '', ...props }: ComponentProps<'a'>) => (
  <Link className="md-link" href={href} {...props} />
)

/** A section's heading, which links to itself so a reader can copy its address. */
const H2 = ({ children, id, ...props }: ComponentProps<'h2'>) => (
  <h2 className="md-h2" id={id} {...props}>
    <a className="md-heading-link" href={`#${id}`}>
      {children}
      <Icon name="link" />
    </a>
  </h2>
)
const H3 = ({ children, id, ...props }: ComponentProps<'h3'>) => (
  <h3 className="md-h3" id={id} {...props}>
    <a className="md-heading-link" href={`#${id}`}>
      {children}
      <Icon name="link" />
    </a>
  </h3>
)

const Strong = (props: ComponentProps<'strong'>) => (
  <strong className="md-strong" {...props} />
)

/** A warning: a paragraph that opens with a whole sentence in bold. */
function isWarning(children: ReactNode): boolean {
  const [first] = Children.toArray(children)
  if (!isValidElement<{ children?: ReactNode }>(first) || first.type !== Strong)
    return false
  const last = Children.toArray(first.props.children).at(-1)
  return typeof last === 'string' && last.endsWith('.')
}

const P = ({ children, ...props }: ComponentProps<'p'>) => (
  <p className={isWarning(children) ? 'md-p md-warning' : 'md-p'} {...props}>
    {children}
  </p>
)

const Ul = (props: ComponentProps<'ul'>) => <ul className="md-ul" {...props} />
const Ol = (props: ComponentProps<'ol'>) => <ol className="md-ol" {...props} />
const Li = (props: ComponentProps<'li'>) => <li className="md-li" {...props} />

/** Code in a line of text, and the text of a code block. */
const Code = (props: ComponentProps<'code'>) => (
  <code className="md-code" {...props} />
)

/** A code block, with its file's name when it has one. */
const Pre = ({ children, title }: ComponentProps<'pre'>) => (
  <figure className="code-block">
    {title && <figcaption className="code-title">{title}</figcaption>}
    <CopyCode />
    {/* biome-ignore lint/a11y/noNoninteractiveTabindex: a keyboard scrolls long lines only from inside */}
    <pre className="code-pre" tabIndex={0}>
      {children}
    </pre>
  </figure>
)

const Table = (props: ComponentProps<'table'>) => (
  <div className="table-scroll">
    <table className="md-table" {...props} />
  </div>
)
const Th = (props: ComponentProps<'th'>) => <th className="md-th" {...props} />
const Td = (props: ComponentProps<'td'>) => <td className="md-td" {...props} />

/**
 * What a page's markdown is made of. Each element carries its own class, so the
 * styles of a page's text never reach a component shown on it.
 */
export const prose = {
  a: A,
  h2: H2,
  h3: H3,
  p: P,
  strong: Strong,
  ul: Ul,
  ol: Ol,
  li: Li,
  code: Code,
  pre: Pre,
  table: Table,
  th: Th,
  td: Td,
} satisfies MDXComponents
