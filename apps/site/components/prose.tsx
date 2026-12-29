import type { MDXComponents } from 'mdx/types'
import Image, { type ImageProps } from 'next/image'
import Link from 'next/link'
import {
  Children,
  type ComponentProps,
  cloneElement,
  isValidElement,
  type ReactNode,
} from 'react'
import { MENU } from '@/lib/chosen-menu'
import { CopyCode } from './copy'
import { Icon, type IconName } from './icons'
import { CodeTab, CodeTabPanel, CodeTabs, CodeTabsList } from './tabs'

const A = ({ href = '', ...props }: ComponentProps<'a'>) => (
  <Link
    className="md-link"
    href={href}
    // Loading a link that names a menu ahead of the click would choose that menu.
    prefetch={href.includes(`?${MENU}=`) ? false : undefined}
    {...props}
  />
)

/** A section's heading, which links to itself so a reader can copy its address. */
const heading = (Tag: 'h2' | 'h3' | 'h4' | 'h5' | 'h6') =>
  function Heading({ children, id, ...props }: ComponentProps<typeof Tag>) {
    return (
      <Tag className={`md-${Tag}`} id={id} {...props}>
        <a className="md-heading-link" href={`#${id}`}>
          {children}
          <Icon name="link" />
        </a>
      </Tag>
    )
  }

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

const callouts = {
  NOTE: { label: 'Note', icon: 'info' },
  TIP: { label: 'Tip', icon: 'bulb' },
  IMPORTANT: { label: 'Important', icon: 'star' },
  WARNING: { label: 'Warning', icon: 'alert' },
} satisfies Record<string, { label: string; icon: IconName }>

/** The kind of callout a quote is, when it opens with one's mark, and the quote without the mark. */
function readCallout(children: ReactNode) {
  const [first, ...rest] = Children.toArray(children).filter(isValidElement)
  if (!isValidElement<{ children?: ReactNode }>(first)) return
  const [text, ...others] = Children.toArray(first.props.children)
  const mark =
    typeof text === 'string' &&
    /^\[!(NOTE|TIP|IMPORTANT|WARNING)\]\s*/.exec(text)
  if (!mark) return
  const opening = text.slice(mark[0].length)
  return {
    ...callouts[mark[1] as keyof typeof callouts],
    // A mark on a line of its own leaves nothing of the paragraph it was in.
    opening:
      opening || others.length > 0
        ? cloneElement(first, {}, opening, ...others)
        : undefined,
    rest,
  }
}

/** A quote, or a callout when it opens with `[!NOTE]`, `[!TIP]`, `[!IMPORTANT]` or `[!WARNING]`. */
function Blockquote({ children }: ComponentProps<'blockquote'>) {
  const callout = readCallout(children)
  if (!callout) return <blockquote className="md-quote">{children}</blockquote>
  const { label, icon, opening, rest } = callout
  return (
    <aside className="callout" aria-label={label}>
      <Icon name={icon} />
      <div>
        {opening ?? (
          <P>
            <Strong>{label}</Strong>
          </P>
        )}
        {rest}
      </div>
    </aside>
  )
}

const Hr = () => <hr className="md-hr" />

const Ul = ({ className = '', ...props }: ComponentProps<'ul'>) => (
  <ul className={`md-ul ${className}`} {...props} />
)
const Ol = (props: ComponentProps<'ol'>) => <ol className="md-ol" {...props} />
const Li = ({ className = '', ...props }: ComponentProps<'li'>) => (
  <li className={`md-li ${className}`} {...props} />
)

/** Code in a line of text, and the text of a code block. */
const Code = (props: ComponentProps<'code'>) => (
  <code className="md-code" {...props} />
)

/** A code block, with its file's name when it has one. */
export const CodeBlock = ({ children, title }: ComponentProps<'pre'>) => (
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

/** A picture written in markdown, whose size the compiler adds. */
const Img = (props: ComponentProps<'img'>) => (
  <Image
    className="md-img"
    sizes="(min-width: 45rem) 41rem, 100vw"
    {...(props as ImageProps)}
  />
)

/**
 * What a page's markdown is made of. Each element carries its own class, so the
 * styles of a page's text never reach a component shown on it.
 */
export const prose = {
  a: A,
  h2: heading('h2'),
  h3: heading('h3'),
  h4: heading('h4'),
  h5: heading('h5'),
  h6: heading('h6'),
  p: P,
  strong: Strong,
  blockquote: Blockquote,
  hr: Hr,
  ul: Ul,
  ol: Ol,
  li: Li,
  code: Code,
  pre: CodeBlock,
  table: Table,
  th: Th,
  td: Td,
  img: Img,
  CodeBlockTabs: CodeTabs,
  CodeBlockTabsList: CodeTabsList,
  CodeBlockTabsTrigger: CodeTab,
  CodeBlockTab: CodeTabPanel,
} satisfies MDXComponents
