import { globSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { format } from 'prettier'
import {
  isEnumDeclaration,
  isFunctionTypeNode,
  isIndexedAccessTypeNode,
  isInterfaceDeclaration,
  isLiteralTypeNode,
  isMethodDeclaration,
  isParenthesizedTypeNode,
  isPropertyDeclaration,
  isTypeAliasDeclaration,
  isTypeLiteralNode,
  isTypeReferenceNode,
  isUnionTypeNode,
  type Node,
  SyntaxKind,
  type TypeNode,
} from 'typescript/unstable/ast'
import {
  type Checker,
  isUnionType,
  type Project,
  SignatureKind,
  SymbolFlags,
  type Symbol as TsSymbol,
  type Type,
  TypeFlags,
} from 'typescript/unstable/sync'
import {
  type Entry,
  entries,
  type List,
  type Reference,
  type Row,
  type Section,
} from '../lib/reference'
import { MADE_UP } from './project'

/** A file that names every import the reference describes. */
export const referenceFile = 'reference.ts'
const imports = entries.flatMap((entry) => entry.imports)
const packages = resolve(import.meta.dirname, '../../../packages/react/src')
/** The files that list attributes and variables. Nothing imports some of them. */
const listing = globSync('**/*.{data-attrs,data-attributes,css-vars}.ts', {
  cwd: packages,
}).map((file) => join(packages, file))
export const referenceSource = [
  ...imports.map((from, index) => `export * as import${index} from '${from}'`),
  ...listing.map((file) => `import '${file.replace(/\.ts$/, '')}'`),
].join('\n')

/** Nearly every part takes these, so its section names them in one line. */
const shared = ['className', 'style', 'render', 'children']

/** Defaults that a menu gets from the engine's code, which its description leaves out. */
const defaults: Readonly<Record<string, string>> = {
  'ContextMenu.Positioner.align': "'start'",
}

/** The groups of an import that has a lot of functions, by the file they're in. */
const groups: Readonly<Record<string, readonly (readonly [RegExp, string])[]>> =
  {
    loaders: [
      [/tanstack-query/, 'TanStack Query'],
      [/swr/, 'SWR'],
      [/vanilla/, 'Without a library'],
    ],
    filters: [
      [/core\/operators/, 'Operators'],
      [/lib\/filter-fns/, 'Filter a value'],
      [/lib\/helpers/, 'Filter rows and make values'],
      [/lib\/order-fns/, 'Order options'],
      [/lib\/type-guards/, 'Type guards'],
      [/lib\/i18n/, 'Translate'],
      [/lib\/array/, 'Lists and numbers'],
    ],
  }

/** What each import of a page exports, by its name. */
function modulesOf({ program, checker }: Project) {
  const file = program.getSourceFile(join(MADE_UP, referenceFile))
  const module = file && checker.getSymbolAtLocation(file)
  if (!module) throw new Error("The packages' entries didn't compile")
  const modules = new Map(
    checker
      .getExportsOfModule(module)
      .map((symbol, index) => [imports[index], exportsOf(symbol, checker)]),
  )
  return (from: string) => {
    const found = modules.get(from) ?? []
    if (found.length === 0) throw new Error(`${from} exports nothing`)
    return found
  }
}

/** Every name a page's imports export, types too: what the page has to list. */
export function exportedNames(project: Project): Record<string, string[]> {
  const exported = modulesOf(project)
  return Object.fromEntries(
    entries.map(({ name, imports }) => [
      name,
      imports
        .flatMap(exported)
        .flatMap(([name, symbol]) =>
          isNamespace(symbol)
            ? exportsOf(symbol, project.checker).map(
                ([member]) => `${name}.${member}`,
              )
            : [name],
        ),
    ]),
  )
}

/** Reads what the packages and the installed Filters component export, from their source. */
export function readReference(project: Project): Reference {
  const { program, checker } = project
  const exported = modulesOf(project)
  /** The lists of attributes and variables in the packages, also those no import has. */
  const enums = new Map(
    listing.flatMap((name) => {
      const file = program.getSourceFile(name)
      const module = file && checker.getSymbolAtLocation(file)
      return module ? exportsOf(module, checker) : []
    }),
  )
  const pages = entries.map(
    ({ name, imports, namespace }) =>
      new Reader(checker, name, namespace, imports.flatMap(exported), enums),
  )
  return Object.fromEntries(pages.map((page) => [page.page, page.read(pages)]))
}

type Named = readonly [name: string, symbol: TsSymbol]

/** What a module exports, by the name it exports it under. */
const exportsOf = (module: TsSymbol, checker: Checker): Named[] =>
  checker
    .getExportsOfModule(real(module, checker))
    .map((symbol) => [symbol.name, real(symbol, checker)])

const real = (symbol: TsSymbol, checker: Checker) =>
  symbol.flags & SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol

/** Whether it's declared in this repo, and not by React, the DOM or another package. */
const isOurs = ({ declarations: [first] }: TsSymbol) =>
  first === undefined || !isTheirs(first)
const isTheirs = ({ path }: { readonly path: string }) =>
  /\/node_modules\/|^bundled:/.test(path)

const isNamespace = ({ flags }: TsSymbol) =>
  (flags & SymbolFlags.ValueModule) !== 0 &&
  (flags & SymbolFlags.Value & ~SymbolFlags.ValueModule) === 0

const folderOf = (symbol: TsSymbol | undefined) =>
  dirname(symbol?.declarations[0]?.path ?? '')

const wordy = (text: string) => text.trim().replace(/\s+/g, ' ')

/** Reads one page. */
class Reader {
  /** What the page calls something the source has another name for. */
  private readonly shownAs = new Map<number, string>()
  private readonly symbols = new Map<number, TsSymbol>()
  private readonly aliases = new Map<number, string[]>()
  /** The types the page's text names. */
  private readonly mentioned = new Set<TsSymbol>()

  private readonly elsewhere = new Map<string, string>()
  private others: readonly Reader[] = []

  constructor(
    private readonly checker: Checker,
    readonly page: string,
    private readonly namespace: string | undefined,
    exported: readonly Named[],
    private readonly enums: ReadonlyMap<string, TsSymbol>,
  ) {
    // A namespace first: `DropdownMenu.Item` is also exported as the type `DropdownMenuItem`.
    for (const [name, symbol] of exported)
      if (isNamespace(symbol))
        for (const [member, one] of exportsOf(symbol, checker))
          this.name(`${name}.${member}`, one)
    for (const [name, symbol] of exported)
      if (!isNamespace(symbol)) this.name(name, symbol)
  }

  private name(name: string, symbol: TsSymbol) {
    const { id } = symbol
    const first = this.shownAs.get(id)
    if (first === undefined) {
      this.shownAs.set(id, name)
      this.symbols.set(id, symbol)
      this.aliases.set(id, [])
    } else if (first !== name && !this.aliases.get(id)?.includes(name))
      this.aliases.get(id)?.push(name)
  }

  /** Whether another page has a type that this one doesn't. Its name then links there. */
  private isElsewhere(symbol: TsSymbol) {
    if (this.symbols.has(symbol.id)) return false
    for (const other of this.others) {
      const name = other.exported(symbol)
      if (!name) continue
      this.elsewhere.set(this.shown(symbol), `${other.page}#${name}`)
      return true
    }
    return false
  }

  /** What this page has a row for under a name of its own. */
  exported(symbol: TsSymbol) {
    return this.symbols.has(symbol.id) ? this.shown(symbol) : undefined
  }

  read(pages: readonly Reader[]): Entry {
    this.others = pages.filter((page) => page !== this)
    const symbols = [...this.symbols.values()]
    const parts = symbols.filter((symbol) => this.isPart(symbol))
    const taken = new Set<number>(parts.map(({ id }) => id))
    const read = parts.map((symbol) => this.part(symbol, taken))
    const others = symbols.filter(({ id }) => !taken.has(id))
    const isValue = ({ flags }: TsSymbol) => (flags & SymbolFlags.Value) !== 0
    const values = others.filter(isValue)
    const told =
      this.page === 'filters' ? this.filters(values) : ([] as Section[])
    const rows = values
      .filter((symbol) => !told.some(({ name }) => name === this.shown(symbol)))
      .map((symbol) => [this.groupOf(symbol), this.value(symbol)] as const)
    const titles = [
      ...(groups[this.page] ?? []).map(([, title]) => title),
      'Functions',
      'Hooks',
      'Other exports',
    ]
    const types = this.types(others.filter((symbol) => !isValue(symbol)))
    return {
      ...(this.elsewhere.size > 0 && {
        elsewhere: Object.fromEntries([...this.elsewhere].toSorted()),
      }),
      parts: merged(read),
      rest: [
        ...told,
        ...titles.map((title) => ({
          name: title,
          lists: [
            {
              rows: rows.filter(([group]) => group === title).map(([, r]) => r),
            },
          ],
        })),
        { name: 'Types', lists: [{ rows: types }] },
      ].filter(({ lists }) => lists.some(({ rows }) => rows.length > 0)),
    }
  }

  private groupOf(symbol: TsSymbol) {
    const path = symbol.declarations[0]?.path ?? ''
    const group = groups[this.page]?.find(([file]) => file.test(path))?.[1]
    if (group) return group
    if (!this.callOf(symbol) || this.isContext(symbol)) return 'Other exports'
    return /(?:^|\.)use[A-Z]/.test(this.shown(symbol)) ? 'Hooks' : 'Functions'
  }

  // Parts

  private isPart(symbol: TsSymbol) {
    return (
      this.namespace !== undefined &&
      /(?:^|\.)[A-Z]\w*$/.test(this.shown(symbol)) &&
      this.callOf(symbol) !== undefined &&
      !this.isContext(symbol)
    )
  }

  private part(symbol: TsSymbol, taken: Set<number>): Section {
    const full = this.shown(symbol)
    const name = full.slice(full.indexOf('.') + 1)
    const call = this.callOf(symbol)
    const type = call && this.checker.getParameterType(call, 0)
    const props = type ? this.propertiesOf(type) : []
    const find = (name: string) => props.find((prop) => prop.name === name)
    const listed = props.filter(
      (prop) =>
        this.isDocumented(prop) &&
        (!shared.includes(prop.name) ||
          // Children that are anything else than what's inside, like a function.
          (prop.name === 'children' && this.row(prop).short !== 'ReactNode')),
    )
    const description = this.descriptionOf(symbol)
    const state =
      this.stateOf(find('className')) ?? this.stateOf(find('render'))
    const attributes = this.enumOf(symbol, name, 'DataAttributes')
    const variables = this.enumOf(symbol, name, 'CssVars')

    const own = [
      type && (type.getAliasSymbol() ?? type.getSymbol()),
      state?.symbol,
    ]
    const names = ['Props', 'State'].map((end) => `${symbol.name}${end}`)
    const exports = [...this.symbols.values()].filter(
      (one) =>
        own.some((mine) => mine?.id === one.id) ||
        names.includes(one.name) ||
        [...attributes.from, ...variables.from].includes(one),
    )
    for (const { id } of exports) taken.add(id)
    return {
      name,
      description,
      part: {
        element: this.elementOf(symbol, find('ref')),
        shared: shared.filter(
          (name) =>
            find(name) !== undefined &&
            !listed.some((prop) => prop.name === name),
        ),
        native: find('tabIndex')?.declarations.every(isTheirs) ?? false,
        exports: [
          ...(this.aliases.get(symbol.id) ?? []),
          ...exports.flatMap((one) => [
            this.shown(one),
            ...(this.aliases.get(one.id) ?? []),
          ]),
        ],
      },
      lists: this.lists({
        Props: this.withOwnDefaults(this.rows(listed), full, symbol),
        State: this.given(state?.properties ?? []),
        'Data attributes': attributes.rows,
        'CSS variables': variables.rows,
      }),
    }
  }

  /** The engine describes a prop for all menus. Where a menu's own part starts it with something else, that's the default. */
  private withOwnDefaults(rows: Row[], part: string, symbol: TsSymbol): Row[] {
    const code = symbol.declarations[0]?.resolve()?.getText() ?? ''
    return rows.map((row) => {
      const [, written] =
        new RegExp(
          `[{,]\\s*${row.name}(?:: \\w+)? = (true|false|-?\\d+|'[^']*'|"[^"]*")\\s*[,}]`,
        ).exec(code) ?? []
      const own = defaults[`${part}.${row.name}`] ?? written
      const isSame =
        own?.replaceAll('"', "'") === row.default?.replaceAll('"', "'")
      if (!own || !row.default || isSame) return row
      // Which value it calls the default is about the engine's.
      const description = row.description?.replaceAll(' (default)', '')
      return { ...row, default: own, description }
    })
  }

  private readonly lists = (
    rows: Partial<Record<NonNullable<List['title']>, readonly Row[]>>,
  ): List[] =>
    Object.entries(rows).flatMap(([title, rows]) =>
      rows.length > 0 ? [{ title: title as List['title'], rows }] : [],
    )

  /** What a part gives a function in `className`, or else in `render`: its state. */
  private stateOf(prop: TsSymbol | undefined) {
    const type = prop && this.checker.getTypeOfSymbol(prop)
    const forms =
      type && isUnionType(type) ? type.getTypes() : type ? [type] : []
    for (const form of forms) {
      const [call] = this.checker.getSignaturesOfType(form, SignatureKind.Call)
      if (!call) continue
      const last = call.getParameters().at(-1)
      const state = last && this.checker.getTypeOfSymbol(last)
      const properties = (state ? this.propertiesOf(state) : []).filter(isOurs)
      if (properties.length > 0)
        return {
          symbol: state?.getAliasSymbol() ?? state?.getSymbol(),
          properties,
        }
    }
  }

  /** The element a part says it renders, or the one its `ref` or its code names. */
  private elementOf(symbol: TsSymbol, ref: TsSymbol | undefined) {
    const said = /Renders an? `<(\w+)>`/.exec(
      symbol.getDocumentationComment(this.checker),
    )?.[1]
    if (said || !ref) return said
    const type = this.checker.getTypeOfSymbol(ref)
    const [, name = ''] =
      /HTML(\w+)Element/.exec(type ? this.checker.typeToString(type) : '') ?? []
    const elements: Record<string, string> = {
      Anchor: 'a',
      Button: 'button',
      Canvas: 'canvas',
      Div: 'div',
      Input: 'input',
      Span: 'span',
      Video: 'video',
      Track: 'track',
    }
    return (
      elements[name] ?? /defaultTagName: '(\w+)'/.exec(this.codeOf(symbol))?.[1]
    )
  }

  /** The file a part is written in. */
  private codeOf(symbol: TsSymbol) {
    return symbol.declarations[0]?.resolve()?.getSourceFile().text ?? ''
  }

  /** What the lists of attributes or variables for a part say, the menu's own before the engine's. */
  private enumOf(
    symbol: TsSymbol,
    part: string,
    kind: 'DataAttributes' | 'CssVars',
  ) {
    const whole = (name: string) =>
      name.replace(/Scroll(?:Up|Down)Arrow$/, 'ScrollArrow')
    const names = [
      `${this.namespace}${part}`,
      symbol.name,
      part,
      // A part that is the engine's own, or made of it, has what that has. The
      // engine's own lists are partly under Dropdown Menu's name.
      ...(symbol.name === `PopupMenu${part}` ||
      new RegExp(`<(?:PopupMenu|Overlay)${part}\\b`).test(this.codeOf(symbol))
        ? [`PopupMenu${part}`, `DropdownMenu${part}`]
        : []),
    ].map((name) => `${whole(name)}${kind}`)
    const exported = new Map(
      [...this.symbols.values()].flatMap((one) =>
        [this.shown(one), ...(this.aliases.get(one.id) ?? [])].map(
          (name) => [name.replace(/^\w+\./, ''), one] as const,
        ),
      ),
    )
    const from = [
      ...new Set(
        names.flatMap((name) => {
          const found = exported.get(name) ?? this.enums.get(name)
          // Every package may have a `RootDataAttributes`.
          const isIts =
            name !== `${whole(part)}${kind}` ||
            folderOf(found) === folderOf(symbol)
          return found && isIts ? [found] : []
        }),
      ),
    ]
    const rows = new Map<string, Row>()
    for (const one of from)
      for (const { name, value, member } of this.membersOfEnum(one)) {
        const [, arrow] = /^slot(Up|Down)$/.exec(name) ?? []
        if (arrow && !part.includes(arrow)) continue
        const shown = value
          .replace(/\[component\]|(?<=^bazzaui-)dropdown-menu/, this.page)
          .replace('[up|down]', part.includes('Up') ? 'up' : 'down')
        const isSlot = name.startsWith('slot')
        if (rows.has(shown)) continue
        rows.set(shown, {
          name: shown,
          ...(!isSlot && this.typeTag(member)),
          description: isSlot
            ? 'Always there, to find the part in a stylesheet.'
            : this.descriptionOf(member),
        })
      }
    const isSlot = ({ name }: Row) => !/^(?:data|-)-/.test(name)
    return {
      from,
      rows: [...rows.values()].toSorted((a, b) => +isSlot(b) - +isSlot(a)),
    }
  }

  /** `enum`s and `as const` objects both list names. */
  private membersOfEnum(symbol: TsSymbol) {
    const node = symbol.declarations[0]?.resolve()
    if (node && isEnumDeclaration(node))
      return [...symbol.getExports().values()].map((member) => {
        const at = member.valueDeclaration?.resolve()
        const value = at && this.checker.getConstantValue(at)
        return { name: member.name, value: String(value), member }
      })
    const type = this.checker.getTypeOfSymbol(symbol)
    return (type ? this.checker.getPropertiesOfType(type) : []).map(
      (member) => {
        const value = this.checker.getTypeOfSymbol(member)
        const text = value ? this.checker.typeToString(value) : ''
        return { name: member.name, value: text.replace(/^"|"$/g, ''), member }
      },
    )
  }

  private typeTag(member: TsSymbol): Pick<Row, 'type' | 'short'> | undefined {
    const type = this.tag(member, 'type')?.replace(/^\{|\}$/g, '')
    return type ? { type, short: type } : undefined
  }

  // Functions and constants

  private value(symbol: TsSymbol): Row {
    const type = this.checker.getTypeOfSymbol(symbol)
    const calls = type
      ? this.checker.getSignaturesOfType(type, SignatureKind.Call)
      : []
    const aliases = this.aliases.get(symbol.id) ?? []
    const common = {
      name: this.shown(symbol),
      description: this.descriptionOf(symbol),
      ...(aliases.length > 0 && { aliases }),
    }
    if (symbol.flags & SymbolFlags.Class)
      return {
        ...common,
        kind: 'class',
        short: 'class',
        type: this.has(symbol),
      }
    const text = type ? this.textOfType(type) : undefined
    if (calls.length === 0 || this.isContext(symbol))
      return {
        ...common,
        kind: this.isContext(symbol) ? 'context' : 'constant',
        // A constant's type repeats all it holds: its keys say enough.
        ...(type && text && text.length > 200
          ? {
              short: 'object',
              type: written(
                this.checker
                  .getPropertiesOfType(type)
                  .map(({ name }) => `${quoted(name)}: …`),
              ),
            }
          : { type: text, short: text }),
      }
    const parameters = this.parameters(symbol)
    return {
      ...common,
      kind: 'function',
      type: text,
      short:
        calls[0] &&
        this.shortCall(
          calls[0].getParameters(),
          this.checker.getReturnTypeOfSignature(calls[0]),
        ),
      ...(parameters.length > 0 && { parameters }),
      returns: this.tag(symbol, 'returns'),
    }
  }

  private shortCall(parameters: readonly TsSymbol[], result: Type | undefined) {
    const names = parameters.map(({ name }) =>
      name.startsWith('__') ? 'options' : name,
    )
    return `(${names.join(', ')}) => ${result ? this.textOfType(result) : 'void'}`
  }

  private parameters(symbol: TsSymbol): NonNullable<Row['parameters']> {
    const said = symbol
      .getJsDocTags(this.checker)
      .filter(({ name }) => name === 'param')
      .flatMap(({ text = '' }) => {
        const [, name, description] =
          /^(\S+)\s+(?:-\s+)?([\s\S]+)$/.exec(text) ?? []
        return name && description ? [[name, wordy(description)] as const] : []
      })
    // Each form of a function has a comment of its own, about the same parameters.
    return [...new Map(said)].map(([name, description]) => ({
      name,
      description,
    }))
  }

  // Types

  /** The types an import exports, then those its parts and functions name that nothing exports. */
  private types(exported: readonly TsSymbol[]): Row[] {
    const named = [...this.mentioned]
    const rows = new Map<string, Row>()
    for (const symbol of exported) {
      const row = this.type(symbol)
      // The two versions of a component have types with the same name.
      if (!rows.has(row.name)) rows.set(row.name, row)
    }
    // What only these types name gets a link when a page has it, and no row here.
    for (const symbol of this.mentioned) this.isElsewhere(symbol)
    this.mentioned.clear()
    for (const symbol of named) this.mentioned.add(symbol)
    const internal: Row[] = []
    // Reading one can mention another, which the loop then gets to.
    for (const symbol of this.mentioned)
      if (!this.symbols.has(symbol.id) && !this.isElsewhere(symbol))
        internal.push({ ...this.type(symbol), internal: true })
    const byName = (a: Row, b: Row) => a.name.localeCompare(b.name, 'en')
    return [
      ...[...rows.values()].toSorted(byName),
      ...internal.toSorted(byName),
    ]
  }

  private type(symbol: TsSymbol): Row {
    const node = this.definitionOf(symbol)
    const aliases = this.aliases.get(symbol.id) ?? []
    const common = {
      name: this.shown(symbol),
      kind: 'type' as const,
      description: this.descriptionOf(symbol),
      ...(aliases.length > 0 && { aliases }),
    }
    if (symbol.flags & SymbolFlags.Class)
      return { ...common, short: 'class', type: this.has(symbol) }
    if (!node) return common
    if (
      isInterfaceDeclaration(node) ||
      (isTypeAliasDeclaration(node) && isTypeLiteralNode(node.type))
    )
      return { ...common, short: 'object', type: this.has(symbol) }
    if (!isTypeAliasDeclaration(node)) return common
    return {
      ...common,
      type: this.written(node.type),
      short: this.short(node.type),
    }
  }

  /** What's in an object type or a class, as code, with what's said about each. */
  private has(symbol: TsSymbol) {
    const type = this.checker.getDeclaredTypeOfSymbol(symbol)
    const rows = this.rows(type ? this.membersOf(type) : [])
    return written(
      rows.map(({ name, required, description, ...row }) => {
        const said = [description, row.default && `@default ${row.default}`]
          .filter(Boolean)
          .join('\n')
        const comment = said && `${said.replace(/^/gm, '// ')}\n`
        return `${comment}${quoted(name)}${required ? '' : '?'}: ${row.type}`
      }),
    )
  }

  /** Where a type says what it is: not where it only gives another type its name. */
  private definitionOf(symbol: TsSymbol): Node | undefined {
    const node = symbol.declarations
      .map((one) => one.resolve())
      .find(
        (one) =>
          one && (isInterfaceDeclaration(one) || isTypeAliasDeclaration(one)),
      )
    if (
      !node ||
      !isTypeAliasDeclaration(node) ||
      !isTypeReferenceNode(node.type)
    )
      return node
    const at = this.checker.getSymbolAtLocation(node.type.typeName)
    const target = at && real(at, this.checker)
    return target &&
      isOurs(target) &&
      !this.symbols.has(target.id) &&
      (!node.type.typeArguments || target.name === symbol.name)
      ? this.definitionOf(target)
      : node
  }

  private membersOf(type: Type) {
    return this.checker
      .getPropertiesOfType(type)
      .filter((member) => isOurs(member) && this.isPublic(member))
  }

  private isPublic(member: TsSymbol) {
    if (/^(?:__|#)/.test(member.name)) return false
    const node = member.valueDeclaration?.resolve()
    return !(
      node &&
      (isMethodDeclaration(node) || isPropertyDeclaration(node)) &&
      node.modifiers?.some(
        ({ kind }) =>
          kind === SyntaxKind.PrivateKeyword ||
          kind === SyntaxKind.ProtectedKeyword,
      )
    )
  }

  // `@bazza-ui/filters` is one hook, what it returns, and what builds its columns.

  private filters(values: readonly TsSymbol[]): Section[] {
    const call = (name: string) => {
      const symbol = values.find((one) => this.shown(one) === name)
      const signature = symbol && this.callOf(symbol)
      if (!signature)
        throw new Error(`@bazza-ui/filters doesn't export ${name}`)
      return { symbol, signature }
    }
    const members = (type: Type | undefined) =>
      type ? this.membersOf(type) : []
    const typeOf = (symbol: TsSymbol | undefined) =>
      symbol && this.checker.getTypeOfSymbol(symbol)

    const hook = call('useDataTableFilters')
    const helper = call('createColumnConfigHelper')
    const instance = members(
      this.checker.getReturnTypeOfSignature(hook.signature),
    )
    const actions = instance.find(({ name }) => name === 'actions')
    const columnTypes = members(
      this.checker.getReturnTypeOfSignature(helper.signature),
    )
    const builder = columnTypes[0] && this.callOf(columnTypes[0])
    const steps = members(
      builder && this.checker.getReturnTypeOfSignature(builder),
    )
    return [
      {
        name: 'useDataTableFilters',
        description: this.descriptionOf(hook.symbol),
        lists: this.lists({
          Options: this.rows(
            members(this.checker.getParameterType(hook.signature, 0)),
          ),
          Returns: this.given(instance),
        }),
      },
      {
        name: 'actions',
        description: actions && this.descriptionOf(actions),
        lists: this.lists({ Methods: this.given(members(typeOf(actions))) }),
      },
      {
        name: 'createColumnConfigHelper',
        description: this.descriptionOf(helper.symbol),
        lists: this.lists({
          'Column types': this.given(columnTypes),
          'Column methods': this.given(steps),
        }),
      },
    ]
  }

  // Props, and anything else with a name and a type

  /** Every property a type has in any of its forms. */
  private propertiesOf(type: Type): readonly TsSymbol[] {
    const forms = isUnionType(type) ? type.getTypes() : [type]
    const found = new Map<string, TsSymbol>()
    for (const prop of forms.flatMap((form) =>
      this.checker.getPropertiesOfType(form),
    ))
      if (!found.has(prop.name)) found.set(prop.name, prop)
    return [...found.values()]
  }

  private isDocumented(prop: TsSymbol) {
    return (
      isOurs(prop) &&
      !/^(?:aria|data)-|^(?:ref|key|virtualAnchor)$/.test(prop.name) &&
      prop.getJsDocTags(this.checker).every(({ name }) => name !== 'ignore')
    )
  }

  /** Those you have to give come first. */
  private rows(symbols: readonly TsSymbol[]): Row[] {
    return symbols
      .map((symbol) => this.row(symbol))
      .toSorted(
        (a, b) => Number(b.required ?? false) - Number(a.required ?? false),
      )
  }

  /** What a reader gets, and doesn't give: all of it is always there. */
  private given(symbols: readonly TsSymbol[]): Row[] {
    return symbols.map((symbol) => {
      const { default: _, required, ...row } = this.row(symbol)
      return row
    })
  }

  private row(symbol: TsSymbol): Row {
    const node =
      symbol.valueDeclaration?.resolve() ?? symbol.declarations[0]?.resolve()
    const written =
      node && 'type' in node ? (node.type as TypeNode | undefined) : undefined
    const isMethod = (symbol.flags & SymbolFlags.Method) !== 0
    const type = this.checker.getTypeOfSymbol(symbol)
    const plain = type ? this.textOfType(type) : undefined
    const optional = (symbol.flags & SymbolFlags.Optional) !== 0
    const call = isMethod ? this.callOf(symbol) : undefined
    const given = (text: string | undefined) =>
      optional ? text?.replace(/ \| undefined$/, '') : text
    // What follows a default on lines of its own is about the prop.
    const [value, ...more] = this.tag(symbol, 'default')?.split('\n') ?? []
    return {
      name: symbol.name,
      type: given(
        written && !isMethod
          ? (this.definedAs(written) ?? this.written(written))
          : plain,
      ),
      short: given(
        written && !isMethod
          ? this.short(written)
          : call
            ? this.shortCall(
                call.getParameters(),
                this.checker.getReturnTypeOfSignature(call),
              )
            : plain,
      ),
      ...(!optional && { required: true }),
      default: value,
      description:
        [this.descriptionOf(symbol), more.join('\n').trim()]
          .filter(Boolean)
          .join('\n\n') || undefined,
    }
  }

  /** What's behind the name when a type is only a name, unless that's long or on another page. */
  private definedAs(node: TypeNode): string | undefined {
    const one = isUnionTypeNode(node)
      ? node.types.filter(({ kind }) => kind !== SyntaxKind.UndefinedKeyword)
      : [node]
    const [name] = one
    if (!name || one.length > 1 || !isTypeReferenceNode(name)) return
    if (name.typeArguments) return
    const at = this.checker.getSymbolAtLocation(name.typeName)
    const symbol = at && real(at, this.checker)
    if (
      !symbol ||
      !isOurs(symbol) ||
      !(symbol.flags & (SymbolFlags.TypeAlias | SymbolFlags.Interface)) ||
      this.isElsewhere(symbol)
    )
      return
    const { type } = this.type(symbol)
    return type && type.length < 400 ? type : undefined
  }

  private descriptionOf(symbol: TsSymbol) {
    return (
      symbol
        .getDocumentationComment(this.checker)
        // The page says these itself.
        .replace(/^Documentation: \[.*\]\(.*\)$/gm, '')
        .replace(/(?:^|(?<=\s))Renders an? `<\w+>`(?: element)?\.\s*/g, '')
        .trim() || undefined
    )
  }

  private tag(symbol: TsSymbol, name: string) {
    const found = symbol
      .getJsDocTags(this.checker)
      .find((tag) => tag.name === name)
    return found?.text?.trim() || undefined
  }

  private callOf(symbol: TsSymbol) {
    const type = this.checker.getTypeOfSymbol(symbol)
    return type && this.checker.getSignaturesOfType(type, SignatureKind.Call)[0]
  }

  private isContext(symbol: TsSymbol) {
    const type = this.checker.getTypeOfSymbol(symbol)
    return type?.getSymbol()?.name === 'Context'
  }

  // The text of a type

  private shown(symbol: TsSymbol) {
    return this.shownAs.get(symbol.id) ?? symbol.name
  }

  /** A type as its source has it, with our names as the page's, and short lists of values in their place. */
  private written(node: Node): string {
    const source = node.getSourceFile()
    const edits: { start: number; end: number; text: string }[] = []
    const visit = (at: Node) => {
      if (isTypeReferenceNode(at) || isIndexedAccessTypeNode(at)) {
        const text = this.reference(at)
        if (text !== undefined) {
          const end =
            isTypeReferenceNode(at) && text.whole === false
              ? at.typeName.end
              : at.end
          edits.push({ start: at.getStart(source), end, text: text.text })
          if (text.whole) return
        }
      }
      // One line has no line breaks between an object's members.
      if (isTypeLiteralNode(at))
        for (const { end } of at.members.slice(0, -1))
          if (!/[;,]/.test(source.text[end - 1] ?? ''))
            edits.push({ start: end, end, text: ';' })
      at.forEachChild(visit)
    }
    visit(node)
    let text = ''
    let from = node.getStart(source)
    for (const edit of edits.toSorted((a, b) => a.start - b.start)) {
      text += source.text.slice(from, edit.start) + edit.text
      from = edit.end
    }
    text += source.text.slice(from, node.end)
    return tidy(text)
  }

  /** What stands for a named type, if anything has to. `whole` when its type arguments go too. */
  private reference(node: Node): { text: string; whole: boolean } | undefined {
    const type = this.checker.getTypeFromTypeNode(node as TypeNode)
    const isInArray = node.parent.kind === SyntaxKind.ArrayType
    const values = type && this.valuesOf(type)
    if (values) return { text: isInArray ? `(${values})` : values, whole: true }
    // `Props['side']` says nothing on a page. `T[number]` can't be more than it is.
    if (isIndexedAccessTypeNode(node))
      return type && isLiteralTypeNode(node.indexType)
        ? { text: this.textOfType(type), whole: true }
        : undefined
    if (!isTypeReferenceNode(node)) return
    const symbol = this.checker.getSymbolAtLocation(node.typeName)
    const target = symbol && real(symbol, this.checker)
    if (!target || !isOurs(target) || target.flags & SymbolFlags.TypeParameter)
      return
    this.mention(target, node.typeName.getText())
    return { text: this.shown(target), whole: false }
  }

  /** What an alias for a list of values lists: `'start' | 'end'`. */
  private valuesOf(type: Type) {
    const isList =
      isUnionType(type) &&
      type.getTypes().every(({ flags }) => (flags & VALUE) !== 0)
    const alias = isList && type.getAliasSymbol()?.declarations[0]?.resolve()
    if (!alias || !isTypeAliasDeclaration(alias)) return
    // Written out, they're in the order they were written in.
    return isUnionTypeNode(alias.type)
      ? this.written(alias.type)
      : type
          .getTypes()
          .map((value) => this.textOfType(value))
          .join(' | ')
  }

  private mention(symbol: TsSymbol, written: string) {
    // `PopupMenuSubmenuRoot.Actions` is under the name its part has here.
    const [, holder, member] = /^(\w+)\.(\w+)$/.exec(written) ?? []
    if (holder && member && !this.shownAs.has(symbol.id)) {
      const part = [...this.symbols.values()].find(
        ({ name }) => name === holder,
      )
      this.shownAs.set(
        symbol.id,
        `${part ? this.shown(part) : holder}.${member}`,
      )
    }
    if (!(symbol.flags & SymbolFlags.Class)) this.mentioned.add(symbol)
  }

  /** What the compiler makes of a type, for one that isn't written anywhere. */
  private textOfType(type: Type): string {
    const text = this.checker.typeToString(type, undefined, NO_TRUNCATION)
    return tidy(
      text
        // A type that isn't imported where it's used comes with its file's path.
        .replace(/\bimport\("[^"]*"\)\./g, '')
        .replace(/\b__\d\b/g, 'options')
        .replace(/"([^"'\n]*)"/g, "'$1'")
        .replace(/\b[A-Z]\w+\b/g, (name) => {
          const symbol = [...this.symbols.values()].find(
            (one) => one.name === name,
          )
          if (!symbol) return name
          this.mentioned.add(symbol)
          return this.shown(symbol)
        }),
    )
  }

  /** A type on a prop's own line: a function by its parameters' names, an object by the word. */
  private short(node: TypeNode): string {
    if (isParenthesizedTypeNode(node)) return this.short(node.type)
    if (isUnionTypeNode(node)) {
      const parts = node.types.map((one) => this.short(one))
      const isCall = (part: string) => part.includes('=>')
      return [...new Set(parts)]
        .filter((part) => part !== 'undefined')
        .map((part) => (isCall(part) && parts.length > 1 ? 'function' : part))
        .join(' | ')
    }
    if (isFunctionTypeNode(node)) {
      const names = node.parameters.map(({ name }) => name.getText())
      return `(${names.join(', ')}) => ${this.short(node.type as TypeNode)}`
    }
    if (isTypeLiteralNode(node)) return 'object'
    return this.written(node).replace(/ \| undefined$/, '')
  }
}

const quoted = (name: string) => (/^[\w$]+$/.test(name) ? name : `'${name}'`)

/** An object type with one member to a line. */
const written = (members: readonly string[]) =>
  members.length > 0
    ? `{\n${members.map((member) => `  ${member}`).join('\n')}\n}`
    : '{}'

/** What can be in a list of values. */
const VALUE = TypeFlags.Literal | TypeFlags.Undefined | TypeFlags.Null

/** The API takes TypeScript's flags by number. */
const NO_TRUNCATION = 1

/** A type on one line, without comments and React's prefix. */
const tidy = (text: string) =>
  wordy(text.replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, ''))
    .replace(/(^|[<(]) ?\| /g, '$1')
    .replaceAll('React.', '')
    .replace(
      /ReactElement<unknown, string \| JSXElementConstructor<any>>/g,
      'ReactElement',
    )
    .replace(/,(?= [)>\]])/g, '')
    .replace(/([(<[]) /g, '$1')
    .replace(/ ([)>\]])(?!=)/g, '$1')
    .replace(/(?<==) >/g, '>')

/** One section for a part that the two versions of a component both have. */
function merged(sections: readonly Section[]): Section[] {
  const found = new Map<string, Section>()
  for (const section of sections) {
    const first = found.get(section.name)
    found.set(section.name, first ? both(first, section) : section)
  }
  return [...found.values()]
}

const both = (first: Section, second: Section): Section => ({
  ...first,
  lists: first.lists.map((list) => {
    const others = second.lists.find(({ title }) => title === list.title)?.rows
    const known = new Set(list.rows.map(({ name }) => name))
    return {
      ...list,
      rows: [
        ...list.rows.map((row) => {
          const other = others?.find(({ name }) => name === row.name)
          const differs = other?.type !== undefined && other.type !== row.type
          return {
            ...row,
            ...(differs && { type: `${row.type} | ${other.type}` }),
            description: row.description ?? other?.description,
          }
        }),
        ...(others ?? []).filter(({ name }) => !known.has(name)),
      ],
    }
  }),
})

/** The reference with its longer types over several lines, as the pages show them. */
export async function formatted(reference: Reference): Promise<Reference> {
  const type = async (text: string) => {
    if (text.length <= 60 && !text.includes('\n')) return text
    const code = await format(`type T = ${text}`, {
      parser: 'typescript',
      printWidth: 68,
      semi: false,
      singleQuote: true,
    }).catch(() => `type T = ${text}`)
    const formatted = code.trim().replace(/^type T =\s*/, '')
    // A list of types starts at the margin, like any other type.
    return formatted.startsWith('| ')
      ? formatted.slice(2).replace(/^ {2}/gm, '')
      : formatted
  }
  const row = async (one: Row): Promise<Row> => {
    const long = one.type && (await type(one.type))
    return {
      ...one,
      ...(long && { type: long }),
      ...(one.short === long && { short: undefined }),
    }
  }
  const section = async (one: Section): Promise<Section> => ({
    ...one,
    lists: await Promise.all(
      one.lists.map(async (list) => ({
        ...list,
        rows: await Promise.all(list.rows.map(row)),
      })),
    ),
  })
  const read = Object.entries(reference).map(
    async ([name, { parts, rest, ...entry }]) =>
      [
        name,
        {
          ...entry,
          parts: await Promise.all(parts.map(section)),
          rest: await Promise.all(rest.map(section)),
        },
      ] as const,
  )
  return Object.fromEntries(await Promise.all(read))
}
