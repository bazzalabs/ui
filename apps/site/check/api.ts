import { join } from 'node:path'
import {
  isMethodDeclaration,
  isPropertyDeclaration,
  SyntaxKind,
} from 'typescript/unstable/ast'
import {
  type Checker,
  isUnionType,
  type Project,
  SignatureKind,
  SymbolFlags,
  type Symbol as TsSymbol,
  type Type,
} from 'typescript/unstable/sync'
import { menus, namespaceOf } from '../lib/menus'
import { shouldIncludeProp } from '../scripts/build-types-meta'
import { MADE_UP } from './project'

/** Every name of something a page can explain, with the one it's listed under: a function may have two. */
export type Api = ReadonlyMap<string, string>

/** A file that names every entry whose exports the pages must explain. */
export const apiFile = 'api.ts'
const entries = [
  ...menus.map((menu) => ({
    from: `@bazza-ui/react/${menu}`,
    // Several menus export the same hooks, so theirs are read as `DropdownMenu.useItemContext`.
    under: `${namespaceOf(menu)}.`,
  })),
  ...[
    '@bazza-ui/react/loaders',
    '@bazza-ui/react/kbd',
    '@bazza-ui/react/video-player',
    '@bazza-ui/filters',
    '@bazza-ui/filters/tanstack-table',
    '@/components/ui/filter',
    '@/components/ui/filter/dropdown-menu',
  ].map((from) => ({ from, under: '' })),
]
export const apiSource = entries
  .map(({ from }, index) => `export * as entry${index} from '${from}'`)
  .join('\n')

/** Props every part takes. A page explains them once, for all. */
const onEveryPart = new Set([
  'className',
  'style',
  'render',
  'ref',
  'children',
  'asChild',
])

/** Reads what the packages and the installed Filters component export from their source. */
export function readApi({ program, checker }: Project): Api {
  const names = new Map<string, string>()
  const file = program.getSourceFile(join(MADE_UP, apiFile))
  const module = file && checker.getSymbolAtLocation(file)
  if (!module) throw new Error("The packages' entries didn't compile")

  const isOwnProp = remembered((prop: TsSymbol) =>
    shouldIncludeProp(prop, checker),
  )
  for (const [index, symbol] of checker.getExportsOfModule(module).entries()) {
    const { from = '', under = '' } = entries[index] ?? {}
    const seen = new Map<number, string>()
    const exports = valuesIn(symbol, checker)
    if (exports.length === 0) throw new Error(`${from} exports nothing`)
    const isNamespace = ({ flags }: TsSymbol) =>
      (flags & (SymbolFlags.Value & ~SymbolFlags.ValueModule)) === 0
    // A namespace first: `DropdownMenu.Item` is also exported as the type `DropdownMenuItem`.
    for (const [name, value] of exports)
      if (isNamespace(value))
        for (const [member, part] of valuesIn(value, checker))
          add(`${name}.${member}`, part)
    for (const [name, value] of exports)
      if (!isNamespace(value)) add(`${under}${name}`, value)

    function add(name: string, symbol: TsSymbol) {
      const known = seen.get(symbol.id)
      if (known) {
        names.set(name, known)
        return
      }
      const signature = callOf(symbol, checker)
      if (!signature) return
      seen.set(symbol.id, name)
      names.set(name, name)
      const [, last = name] = /\.(\w+)$/.exec(name) ?? []
      if (!/^[A-Z]/.test(last)) return
      const props = checker.getParameterType(signature, 0)
      for (const prop of props ? propertiesOf(props, checker) : [])
        if (!onEveryPart.has(prop.name) && isOwnProp(prop))
          names.set(`${name}.${prop.name}`, `${name}.${prop.name}`)
    }
  }
  for (const name of filtersMembers(module, checker)) names.set(name, name)
  return names
}

/** What a module exports that exists when it runs, by name. */
const valuesIn = (module: TsSymbol, checker: Checker) =>
  checker
    .getExportsOfModule(real(module, checker))
    .map((symbol) => [symbol.name, real(symbol, checker)] as const)
    .filter(([, { flags }]) => (flags & SymbolFlags.Value) !== 0)

const real = (symbol: TsSymbol, checker: Checker) =>
  (symbol.flags & SymbolFlags.Alias) !== 0
    ? checker.getAliasedSymbol(symbol)
    : symbol

const callOf = (symbol: TsSymbol, checker: Checker) => {
  const type = checker.getTypeOfSymbol(symbol)
  return type && checker.getSignaturesOfType(type, SignatureKind.Call)[0]
}

/** Every property a type has in any of its forms. */
function propertiesOf(type: Type, checker: Checker): readonly TsSymbol[] {
  const forms = isUnionType(type) ? type.getTypes() : [type]
  return forms.flatMap((form) => checker.getPropertiesOfType(form))
}

/** The hook's options, the actions it returns, and what builds a column: these are no exports of their own. */
function filtersMembers(module: TsSymbol, checker: Checker): string[] {
  const entry = entries.findIndex(({ from }) => from === '@bazza-ui/filters')
  const filters = checker.getExportsOfModule(module)[entry]
  const exports = new Map(filters && valuesIn(filters, checker))
  const call = (name: string) => {
    const symbol = exports.get(name)
    const signature = symbol && callOf(symbol, checker)
    if (!signature) throw new Error(`@bazza-ui/filters doesn't export ${name}`)
    return signature
  }
  const members = (type: Type | undefined) =>
    type ? checker.getPropertiesOfType(type).filter(isPublic) : []
  const typeOf = (symbol: TsSymbol | undefined) =>
    symbol && checker.getTypeOfSymbol(symbol)

  const hook = call('useDataTableFilters')
  const instance = members(checker.getReturnTypeOfSignature(hook))
  const actions = members(
    typeOf(instance.find(({ name }) => name === 'actions')),
  )
  const columnTypes = members(
    checker.getReturnTypeOfSignature(call('createColumnConfigHelper')),
  )
  const builder = columnTypes[0] && callOf(columnTypes[0], checker)
  const steps = members(builder && checker.getReturnTypeOfSignature(builder))
  const under = (prefix: string, symbols: readonly TsSymbol[]) => {
    if (symbols.length === 0) throw new Error(`${prefix} has no members`)
    return symbols.map(({ name }) => `${prefix}.${name}`)
  }
  return [
    ...under('useDataTableFilters', members(checker.getParameterType(hook, 0))),
    ...under('actions', actions),
    ...under('createColumnConfigHelper', [...columnTypes, ...steps]),
  ]
}

function isPublic(symbol: TsSymbol) {
  const member = symbol.valueDeclaration?.resolve()
  return !(
    member &&
    (isMethodDeclaration(member) || isPropertyDeclaration(member)) &&
    member.modifiers?.some(({ kind }) => kind === SyntaxKind.PrivateKeyword)
  )
}

/** Menus share most of their props, and asking the compiler about one takes a while. */
function remembered(ask: (symbol: TsSymbol) => boolean) {
  const answers = new Map<number, boolean>()
  return (symbol: TsSymbol) => {
    const answer = answers.get(symbol.id) ?? ask(symbol)
    answers.set(symbol.id, answer)
    return answer
  }
}
