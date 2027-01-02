/**
 * Writes the unstyled version of every styled example of a menu.
 *
 *   bun run docs:examples
 *
 * The package's part takes the styled one's place, with the class of its own
 * name when the stylesheets have a rule for it. What the styled file adds that a
 * class can't is in `additions` and `pieces`. For anything an
 * example itself does with Tailwind, `base.module.css` or the menu's own
 * stylesheet needs a rule whose comment says which classes it stands for, as in
 * "for: flex items-center gap-2" above `.Row`.
 */

import { execFileSync } from 'node:child_process'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import postcss, { type Container, type Root } from 'postcss'
import type {
  Expression,
  ImportDeclaration,
  JsxAttribute,
  JsxOpeningElement,
  JsxSelfClosingElement,
  Node,
  SourceFile,
} from 'typescript/unstable/ast'
import {
  isBinaryExpression,
  isCallExpression,
  isConditionalExpression,
  isExpressionStatement,
  isImportDeclaration,
  isJsxAttribute,
  isJsxElement,
  isJsxExpression,
  isJsxOpeningElement,
  isJsxSelfClosingElement,
  isNamedImports,
  isPropertyAssignment,
  isStringLiteral,
} from 'typescript/unstable/ast/is'
import { compile, MADE_UP } from '../check/project'
import { type Menu, menus, namespaceOf } from '../lib/menus'

const site = resolve(import.meta.dirname, '..')
const examples = join(site, 'registry/examples')
const sources = join(site, 'registry/unstyled')

/** Examples that only `/playground` shows, and only styled. */
const onlyStyled = [
  'dropdown-menu/deep-search-linear',
  'dropdown-menu/deep-search-linear-async',
  'dropdown-menu/deep-search-linear-async-tanstack',
  'dropdown-menu/deep-search-subpages-linear',
  'dropdown-menu/linear-subpage-label-creation',
]

/** What the styled file does for a part that the package leaves to you. Props an example sets itself win. */
interface Addition {
  readonly props?: Record<string, string>
  /** Instead of `props`, on a part inside a submenu. */
  readonly submenuProps?: Record<string, string>
  /** What's in it when the example puts nothing there. */
  readonly children?: string
  /** Goes after what the example puts in it. */
  readonly after?: string
}
const noResults = 'No matching options.'
const additions: Record<string, Addition> = {
  Positioner: {
    props: { align: '"start"', sideOffset: '{8}' },
    submenuProps: { align: '"list-start"', sideOffset: '{-2}' },
  },
  Input: { props: { placeholder: '"Search..."' } },
  CheckboxItemIndicator: {
    props: { keepMounted: '' },
    children: '<CheckIcon />',
  },
  RadioItemIndicator: { props: { keepMounted: '' }, children: '<CheckIcon />' },
  SubmenuTrigger: {
    after:
      '<Menu.SubmenuTriggerIndicator className={styles.SubmenuTriggerIndicator}><ChevronRightIcon /></Menu.SubmenuTriggerIndicator>',
  },
  Empty: { children: noResults },
  Loading: { children: '<Spinner />' },
}
/** The same, where one menu's styled file differs from the others. */
const ownAdditions: Partial<Record<Menu, Record<string, Addition>>> = {
  'command-menu': {
    Input: { props: { placeholder: '"Type a command or search..."' } },
    Empty: { children: 'No commands found.' },
    SubpageBack: { children: '<ChevronLeftIcon /> Back' },
  },
  'context-menu': {
    // It opens at the pointer itself.
    Positioner: {
      submenuProps: { align: '"list-start"', sideOffset: '{-2}' },
    },
  },
  select: {
    Surface: { props: { autoHighlightFirst: '"selected"' } },
    ItemIndicator: { props: { keepMounted: '' }, children: '<CheckIcon />' },
  },
  combobox: {
    // Its placeholder comes from the `Root`.
    Input: {},
    Clear: { children: '<XIcon />' },
    Icon: { children: '<ChevronDownIcon />' },
    Surface: { props: { autoHighlightFirst: '"selected"' } },
    ItemIndicator: { props: { keepMounted: '' }, children: '<CheckIcon />' },
  },
  'suggestion-menu': {
    Positioner: { props: { sideOffset: '{8}' } },
    Empty: { children: 'No results.' },
  },
}

/** Components written by hand in `registry/unstyled`, each copied into the folder of an example that uses it. */
const pieces: Record<string, string> = {
  LabelWithBreadcrumbs: 'label-with-breadcrumbs',
  Spinner: 'spinner',
  VirtualList: 'virtual-list',
}

/** Icons the additions use. */
const icons = [
  'CheckIcon',
  'ChevronDownIcon',
  'ChevronLeftIcon',
  'ChevronRightIcon',
  'XIcon',
]

/** What a styled example imports that has no place in an unstyled one. */
const importsWeReplace = ['@/components/ui/button', '@/lib/utils']

/** Every file of every unstyled example, by its path in `registry/examples/unstyled`. */
export function unstyleExamples(): Map<string, string> {
  const written = new Map<string, string>()
  for (const menu of menus)
    for (const [path, text] of unstyleMenu(menu)) written.set(path, text)
  return format(written)
}

function unstyleMenu(menu: Menu): Map<string, string> {
  const styled = join(examples, 'styled', menu)
  const names = readdirSync(styled).filter(
    (name) =>
      existsSync(join(styled, name, 'index.tsx')) &&
      !onlyStyled.includes(`${menu}/${name}`),
  )
  const files = names.flatMap((name) =>
    readdirSync(join(styled, name)).map((file) => `${name}/${file}`),
  )
  const css = readStylesheet(menu)
  /** What can't be turned, and the examples it's in. */
  const missing = new Map<string, Set<string>>()
  const miss = (what: string, name: string) =>
    missing.set(what, (missing.get(what) ?? new Set()).add(name))
  const written = new Map<string, string>()

  compile(
    new Map(
      files.map((file) => [file, readFileSync(join(styled, file), 'utf8')]),
    ),
    ({ program }) => {
      for (const file of files) {
        const source = program.getSourceFile(join(MADE_UP, file))
        if (!source) throw new Error(`The compiler didn't read ${file}`)
        written.set(
          file,
          unstyle(source, menu, css, (what) => miss(what, dirname(file))),
        )
      }
    },
  )

  for (const name of names) {
    const own = () =>
      [...written].filter(([file]) => file.startsWith(`${name}/`))
    // A piece can use another.
    for (let found = true; found; ) {
      found = false
      for (const piece of Object.values(pieces))
        if (
          !written.has(`${name}/${piece}.tsx`) &&
          own().some(([, text]) => text.includes(`from './${piece}'`))
        ) {
          written.set(
            `${name}/${piece}.tsx`,
            pieceFor(menu, readFileSync(join(sources, `${piece}.tsx`), 'utf8')),
          )
          found = true
        }
    }
    const used = new Set(
      own().flatMap(([, text]) =>
        [...text.matchAll(/\bstyles\.(\w+)/g)].map(([, name = '']) => name),
      ),
    )
    for (const className of used)
      if (!css.classes.has(className)) miss(`.${className}`, name)
    if (used.size > 0)
      written.set(`${name}/index.module.css`, rulesFor(css.root, used))
  }

  if (missing.size > 0)
    throw new Error(
      `Give these a rule with a "for:" comment in registry/unstyled, in base.module.css or ${menu}.module.css:\n${[...missing].map(([what, names]) => `  ${what} in ${[...names].join(', ')}`).join('\n')}`,
    )
  return new Map(
    [...written].map(([file, text]) => [
      `${menu}/${file}`,
      withHeader(file, text),
    ]),
  )
}

/** Context Menu has no `Loading` of its own. Dropdown Menu's works in it. */
const loadingOf = (menu: Menu) =>
  `${namespaceOf(menu === 'context-menu' ? 'dropdown-menu' : menu)}.Loading`

/** A piece, which is written for Dropdown Menu, with the parts of another menu. */
function pieceFor(menu: Menu, text: string) {
  const namespace = namespaceOf(menu)
  if (menu === 'dropdown-menu') return text
  const own = text
    .replace(/^ {2}DropdownMenu,\n/m, '')
    .replaceAll('DropdownMenu.Loading', loadingOf(menu))
    .replace(/\bDropdownMenu\.(?!Loading)/g, `${namespace}.`)
  const imports = [
    [namespace, menu],
    ['DropdownMenu', 'dropdown-menu'],
  ].flatMap(([name, from]) =>
    own.includes(`${name}.`)
      ? `import { ${name} } from '@bazza-ui/react/${from}'\n`
      : [],
  )
  return own.replace(/^import /m, `${imports.join('')}import `)
}

function withHeader(file: string, text: string) {
  const header =
    'Generated by `bun run docs:examples`. Change the styled example instead.'
  return file.endsWith('.css')
    ? `/* ${header} */\n\n${text}`
    : `// ${header}\n${text}`
}

interface Stylesheet {
  readonly root: Root
  readonly classes: ReadonlySet<string>
  /** The class that stands for a string of Tailwind classes, if it needs one. */
  readonly standsFor: ReadonlyMap<string, string | undefined>
}

const oneSpace = (text: string) => text.trim().replace(/\s+/g, ' ')
const classesIn = (selector: string) =>
  [...selector.matchAll(/\.([A-Z]\w*)/g)].map(([, name = '']) => name)

/** The shared rules and the menu's own, which win over a shared rule with the same selector. */
function readStylesheet(menu: Menu): Stylesheet {
  const read = (name: string) =>
    postcss.parse(readFileSync(join(sources, `${name}.module.css`), 'utf8'))
  const root = read('base')
  const own = read(menu)
  // What a stylesheet says about itself isn't about its first rule.
  for (const sheet of [root, own])
    if (sheet.first?.type === 'comment') sheet.first.remove()
  own.each((node) => {
    if (node.type !== 'rule') return
    root.each((other) => {
      if (other.type === 'rule' && other.selector === node.selector)
        other.remove()
    })
  })
  root.append(own.nodes)

  const standsFor = new Map<string, string | undefined>()
  root.walkComments((comment) => {
    const [, nothing, strings] =
      /^[\s*]*(nothing )?for:([\s\S]*)$/.exec(comment.text) ?? []
    if (!strings) return
    const rule = comment.next()
    const [name] = rule?.type === 'rule' ? classesIn(rule.selector) : []
    if (!name && !nothing)
      throw comment.error('This needs a rule for a class under it')
    for (const line of strings.split('\n')) {
      const string = line.replace(/^\s*\*/, '')
      if (string.trim())
        standsFor.set(oneSpace(string), nothing ? undefined : name)
    }
    comment.remove()
  })
  const classes = new Set<string>()
  root.walkRules((rule) => {
    for (const name of classesIn(rule.selector)) classes.add(name)
  })
  return { root, classes, standsFor }
}

/** The part of a stylesheet that some classes need. */
function rulesFor(stylesheet: Root, used: ReadonlySet<string>): string {
  const root = stylesheet.clone()
  const keep = (container: Container) => {
    for (const node of [...(container.nodes ?? [])])
      if (node.type === 'rule') {
        const selectors = node.selectors.filter((selector) =>
          classesIn(selector).every((name) => used.has(name)),
        )
        if (selectors.length > 0) node.selectors = selectors
        else {
          const before = node.prev()
          if (before?.type === 'comment') before.remove()
          node.remove()
        }
      } else if (node.type === 'atrule' && node.name !== 'keyframes') {
        keep(node)
        if (node.nodes?.length === 0) node.remove()
      }
  }
  keep(root)
  root.walkAtRules('keyframes', (keyframes) => {
    let runs = false
    root.walkDecls('animation', ({ value }) => {
      runs ||= value.split(' ').includes(keyframes.params)
    })
    if (!runs) keyframes.remove()
  })
  return `${root.toString().trim()}\n`
}

type Opening = JsxOpeningElement | JsxSelfClosingElement

/** One file of an example, on the package's own parts. Tells `miss` about what it can't turn. */
function unstyle(
  source: SourceFile,
  menu: Menu,
  css: Stylesheet,
  miss: (what: string) => void,
): string {
  const namespace = namespaceOf(menu)
  const loading = loadingOf(menu)
  const text = source.text
  const edits: Edit[] = []
  const edit = (start: number, end: number, text: string) =>
    edits.push({ start, end, text })
  const textOf = (node: Node) => text.slice(node.getStart(source), node.end)

  const classFor = (string: string): string[] => {
    const key = oneSpace(string)
    if (!css.standsFor.has(key)) miss(`"${key}"`)
    const name = css.standsFor.get(key)
    return name ? [`styles.${name}`] : []
  }
  /** An expression that gives classes, as the arguments of a `clsx`. */
  const classes = (node: Expression): string[] => {
    if (isStringLiteral(node)) return classFor(node.text)
    if (isCallExpression(node) && textOf(node.expression) === 'cn')
      return node.arguments.flatMap((argument) => classes(argument))
    const one = (part: Expression) => {
      const [first = "''", ...rest] = classes(part)
      return rest.length > 0 ? `clsx(${[first, ...rest].join(', ')})` : first
    }
    if (isBinaryExpression(node)) {
      const operator = textOf(node.operatorToken)
      const left = operator === '&&' ? textOf(node.left) : one(node.left)
      return [`${left} ${operator} ${one(node.right)}`]
    }
    if (isConditionalExpression(node))
      return [
        `${textOf(node.condition)} ? ${one(node.whenTrue)} : ${one(node.whenFalse)}`,
      ]
    return [textOf(node)]
  }
  const classAttribute = (names: string[]) =>
    names.length > 0
      ? ` className={${names.length > 1 ? `clsx(${names.join(', ')})` : names[0]}}`
      : ''
  const ownClasses = (attribute: JsxAttribute | undefined): string[] => {
    const value = attribute?.initializer
    if (!value) return []
    if (isStringLiteral(value)) return classes(value)
    return isJsxExpression(value) && value.expression
      ? classes(value.expression)
      : []
  }
  // The trigger of a Context Menu is an area of the page, not a button.
  const partClass = (part: string) =>
    css.classes.has(part) && !(menu === 'context-menu' && part === 'Trigger')
      ? [`styles.${part}`]
      : []

  const attributesOf = (element: Opening) => {
    const named = new Map<string, JsxAttribute>()
    for (const attribute of element.attributes.properties)
      if (isJsxAttribute(attribute))
        named.set(textOf(attribute.name), attribute)
    return named
  }
  const removeAttributes = (element: Opening, names: readonly string[]) => {
    for (const [name, attribute] of attributesOf(element))
      if (names.includes(name))
        edit(attribute.getFullStart(), attribute.end, '')
  }
  const closingOf = (element: Opening) =>
    isJsxOpeningElement(element) && isJsxElement(element.parent)
      ? element.parent.closingElement
      : undefined
  const childrenOf = (element: Opening): string => {
    const closing = closingOf(element)
    return closing ? text.slice(element.end, closing.getStart(source)) : ''
  }
  /** The text of the closest `part` around a node, or none. */
  const around = (node: Node, part: string): string => {
    for (let at = node.parent; at; at = at.parent)
      if (
        isJsxElement(at) &&
        textOf(at.openingElement.tagName) === `${namespace}.${part}`
      )
        return textOf(at)
    return ''
  }

  /** Gives an element another tag, puts attributes first in it, and children in it. */
  const rewrite = (
    element: Opening,
    {
      tag = textOf(element.tagName),
      attributes = '',
      children = '',
      after = '',
    }: { tag?: string; attributes?: string; children?: string; after?: string },
  ) => {
    edit(
      element.tagName.getStart(source),
      element.tagName.end,
      tag + attributes,
    )
    const inside = (childrenOf(element).trim() ? '' : children) + after
    const closing = closingOf(element)
    if (closing) {
      const at = closing.getStart(source)
      if (inside) edit(at, at, inside)
      edit(closing.tagName.getStart(source), closing.tagName.end, tag)
    } else if (inside) {
      edit(element.end - 2, element.end, `>${inside}</${tag}>`)
    }
  }

  let added = ''
  const visitPart = (element: Opening, part: string) => {
    const attributes = attributesOf(element)
    if (part === 'List' && attributes.has('virtualized')) {
      removeAttributes(element, ['virtualized'])
      return rewrite(element, { tag: 'VirtualList' })
    }

    // A styled button that a part renders as: the part is a button already.
    const render = attributes.get('render')?.initializer
    const button =
      render &&
      isJsxExpression(render) &&
      render.expression &&
      isJsxSelfClosingElement(render.expression) &&
      textOf(render.expression.tagName) === 'Button'
        ? attributesOf(render.expression)
        : undefined
    if (button) {
      removeAttributes(element, ['render'])
      for (const name of button.keys())
        if (!['variant', 'size', 'className'].includes(name))
          miss(`${part} renders a Button with ${name}`)
    }

    const addition: Addition =
      ownAdditions[menu]?.[part] ?? additions[part] ?? {}
    const props =
      (around(element, 'Submenu') && addition.submenuProps) ||
      addition.props ||
      {}
    let after = addition.after ?? ''
    if (part === 'List') {
      // The styled list ends with one. A menu that can't be searched doesn't need it.
      const surface = around(element, 'Surface')
      const isOwnComponent = /^\s*<[A-Z]\w* \/>\s*$/.test(childrenOf(element))
      const has = (part: string) =>
        (isOwnComponent ? text : surface).includes(`<${namespace}.${part}`)
      if (surface.includes(`<${namespace}.Input`) && !has('Empty'))
        after = `<${namespace}.Empty className={styles.Empty}>${ownAdditions[menu]?.Empty?.children ?? noResults}</${namespace}.Empty>`
      // It ends with one of these too, for rows that are on their way.
      if (surface.includes('asyncContent=') && !has('Loading'))
        after = `<${loading} className={styles.Loading}><Spinner /></${loading}>${after}`
    }
    // The package's own connector only needs to know how deep its item is.
    const tree = attributes.get('tree')
    if (part === 'TreeConnector' && tree)
      edit(
        tree.getStart(source),
        tree.end,
        tree.getText(source).replace(/^tree={(.*)}$/, 'depth={$1.depth}'),
      )

    // The styled list scrolls in a viewport around it, the package's own does it itself.
    const viewport = attributes.get('viewportRef')
    if (viewport) edit(viewport.name.getStart(source), viewport.name.end, 'ref')

    removeAttributes(element, ['className'])
    added +=
      (childrenOf(element).trim() ? '' : (addition.children ?? '')) + after
    rewrite(element, {
      attributes:
        classAttribute([
          ...partClass(part),
          ...ownClasses(attributes.get('className')),
          ...ownClasses(button?.get('className')),
        ]) +
        Object.entries(props)
          .filter(([name]) => !attributes.has(name))
          .map(([name, value]) => ` ${name}${value && `=${value}`}`)
          .join(''),
      children: addition.children,
      after: after.replace(/(<\/?)Menu\./g, `$1${namespace}.`),
    })
  }

  const visitElement = (element: Opening) => {
    const tag = textOf(element.tagName)
    const className = attributesOf(element).get('className')
    if (tag.startsWith(`${namespace}.`))
      return visitPart(element, tag.slice(namespace.length + 1))
    if (tag === 'Button') {
      removeAttributes(element, ['variant', 'size', 'className'])
      return rewrite(element, {
        tag: 'button',
        attributes: ` type="button"${classAttribute([...partClass('Button'), ...ownClasses(className)])}`,
      })
    }
    if (className)
      edit(
        className.getFullStart(),
        className.end,
        classAttribute(ownClasses(className)),
      )
  }

  /** The names the new file imports. */
  const taken = new Set<string>()
  const visitImport = (node: ImportDeclaration) => {
    const from = isStringLiteral(node.moduleSpecifier)
      ? node.moduleSpecifier.text
      : ''
    if (!from.startsWith('@/') && from !== 'lucide-react') return
    const names = node.importClause?.namedBindings
    for (const name of names && isNamedImports(names) ? names.elements : [])
      if (!importsWeReplace.includes(from)) taken.add(textOf(name))
    edit(node.getStart(source), node.end, '')
  }
  const visit = (node: Node) => {
    if (isImportDeclaration(node)) return visitImport(node)
    if (isJsxOpeningElement(node) || isJsxSelfClosingElement(node)) {
      // The button in a `render` goes with it.
      const parent = node.parent
      const isRendered =
        isJsxExpression(parent) &&
        isJsxAttribute(parent.parent) &&
        textOf(parent.parent.name) === 'render' &&
        textOf(node.tagName) === 'Button'
      if (isRendered) return
      visitElement(node)
    }
    // A table of colours, as in `{ red: 'bg-red-500' }`
    if (
      isPropertyAssignment(node) &&
      isStringLiteral(node.initializer) &&
      /^bg-[a-z]+-\d+$/.test(node.initializer.text)
    )
      edit(
        node.initializer.getStart(source),
        node.initializer.end,
        classFor(node.initializer.text).join(),
      )
    node.forEachChild(visit)
  }
  visit(source)

  // The imports go where they were, or before the first line of code.
  const first =
    source.statements.find(isImportDeclaration) ??
    source.statements.find((statement) => !isExpressionStatement(statement))
  const top = first
    ? isImportDeclaration(first)
      ? first.getStart(source)
      : first.getFullStart()
    : 0
  const before = apply(
    text.slice(0, top),
    edits.filter(({ end }) => end < top),
  )
  const body = apply(
    text.slice(top),
    edits
      .filter(({ end }) => end >= top)
      .map(({ start, end, text }) => ({
        start: start - top,
        end: end - top,
        text,
      })),
  )

  const from = (name: string) => {
    if (name === namespace) return `@bazza-ui/react/${menu}`
    if (loading === `${name}.Loading`) return '@bazza-ui/react/dropdown-menu'
    if (name === 'clsx') return 'clsx'
    if (name in pieces) return `./${pieces[name]}`
    if (/^[A-Z]\w*Icon\b/.test(name)) return 'lucide-react'
    miss(`uses ${name}, which an unstyled example can't import`)
    return ''
  }
  for (const name of ['clsx', ...Object.keys(pieces)])
    if (
      new RegExp(`<${name}\\b|\\b${name}\\(`).test(body) &&
      !body.includes(`function ${name}(`)
    )
      taken.add(name)
  if (body.includes(`<${loading}`)) taken.add(loading.replace('.Loading', ''))
  for (const icon of icons) if (added.includes(`<${icon} />`)) taken.add(icon)
  const imports = [...taken].map(
    (name) => `import { ${name} } from '${from(name)}'`,
  )
  if (/\bstyles\./.test(body))
    imports.push("import styles from './index.module.css'")
  return `${before}\n${imports.join('\n')}\n${body}`
}

interface Edit {
  readonly start: number
  readonly end: number
  readonly text: string
}

/** Makes changes to a text, none of which overlap. */
function apply(text: string, edits: readonly Edit[]): string {
  let result = ''
  let at = 0
  for (const { start, end, text: replacement } of edits.toSorted(
    (a, b) => a.start - b.start || a.end - b.end,
  )) {
    if (start < at) throw new Error(`Two changes to "${text.slice(start, at)}"`)
    result += text.slice(at, start) + replacement
    at = end
  }
  return result + text.slice(at)
}

/** Formats files as `bun run check:fix` would, imports in order. */
function format(files: ReadonlyMap<string, string>): Map<string, string> {
  // In the repo, for Biome to find its settings. Dot folders are ignored by everything else.
  const folder = mkdtempSync(join(site, '.unstyled-'))
  try {
    writeAll(folder, files)
    execFileSync(
      join(site, '../../node_modules/.bin/biome'),
      ['check', '--write', '--vcs-enabled=false', '--log-level=error', folder],
      { cwd: resolve(site, '../..'), stdio: ['ignore', 'ignore', 'inherit'] },
    )
    return new Map(
      [...files.keys()].map((path) => [
        path,
        readFileSync(join(folder, path), 'utf8'),
      ]),
    )
  } finally {
    rmSync(folder, { recursive: true })
  }
}

function writeAll(folder: string, files: ReadonlyMap<string, string>) {
  for (const [path, text] of files) {
    mkdirSync(dirname(join(folder, path)), { recursive: true })
    writeFileSync(join(folder, path), text)
  }
}

if (process.argv[1] === import.meta.filename) {
  const files = unstyleExamples()
  const unstyled = join(examples, 'unstyled')
  // One whose styled example is gone goes too. The others are written by hand.
  for (const menu of menus)
    rmSync(join(unstyled, menu), { recursive: true, force: true })
  writeAll(unstyled, files)
  console.log(`Wrote ${files.size} files to registry/examples/unstyled`)
}
