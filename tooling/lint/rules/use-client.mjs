/**
 * `bazza/use-client`: a module a Server Component can't run starts with
 * `'use client'`.
 *
 * A React Server Components app runs a module without the directive on the
 * server when a Server Component imports it (through an entry, from the
 * chunk tsdown puts it in), with React's server build, where the client APIs
 * (`createContext`, the state hooks, `Component`, `flushSync`) don't exist,
 * and where a `'use client'` module's exports are references that can't be
 * called or extended. So a module needs the directive when:
 *
 * - it's a part or a context module (a `.tsx` file, or a `-context.ts`);
 * - at its top level (outside any function body) it calls a client-only
 *   React or React DOM API, or calls, constructs or extends an export of a
 *   `'use client'` module, ours or a package's (Base UI's `ReactStore`);
 * - it defines a hook (a function or method named `use…`) or a component
 *   (`forwardRef`, `memo`, `lazy`).
 *
 * Which files the rule applies to is set in `.oxlintrc.json`.
 */
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { hasClientDirective } from '../../../packages/react/scripts/client-directive.mjs'

/** React's exports its server build (`react-server`) doesn't have. */
const CLIENT_ONLY_REACT = new Set([
  'Component',
  'PureComponent',
  'createContext',
  'startTransition',
  'useActionState',
  'useContext',
  'useDeferredValue',
  'useEffect',
  'useEffectEvent',
  'useImperativeHandle',
  'useInsertionEffect',
  'useLayoutEffect',
  'useOptimistic',
  'useReducer',
  'useRef',
  'useState',
  'useSyncExternalStore',
  'useTransition',
])
/** React DOM's exports its server build has; every other one is client-only. */
const SERVER_REACT_DOM = new Set([
  'prefetchDNS',
  'preconnect',
  'preinit',
  'preinitModule',
  'preload',
  'preloadModule',
  'version',
])
const COMPONENT_FACTORIES = new Set(['forwardRef', 'memo', 'lazy'])
const HOOK_NAME = /^use[A-Z0-9]/

function isClientOnlyApi(source, name) {
  if (source === 'react') return CLIENT_ONLY_REACT.has(name)
  if (source === 'react-dom') return !SERVER_REACT_DOM.has(name)
  return false
}

// --- Resolving what a module imports -----------------------------------------

const fileCache = new Map()
function read(file) {
  let code = fileCache.get(file)
  if (code === undefined) {
    code = existsSync(file) ? readFileSync(file, 'utf8') : null
    fileCache.set(file, code)
  }
  return code
}

const SOURCE_EXTENSIONS = ['.ts', '.tsx', '.mts', '.js', '.mjs', '.jsx']
function resolveRelative(from, specifier) {
  const base = resolve(dirname(from), specifier)
  const stem = base.replace(/\.(?:[mc]?js|jsx)$/, '')
  for (const candidate of [
    base,
    ...SOURCE_EXTENSIONS.map((extension) => stem + extension),
    ...SOURCE_EXTENSIONS.map((extension) => join(base, `index${extension}`)),
  ]) {
    if (/\.[cm]?[jt]sx?$/.test(candidate) && read(candidate) !== null) {
      return candidate
    }
  }
  return null
}

/** The ES module file a package's `exports` gives `subpath` (`import`). */
function exportsTarget(value) {
  if (typeof value === 'string') return value
  if (!value || typeof value !== 'object') return null
  for (const condition of ['import', 'default']) {
    const target = exportsTarget(value[condition])
    if (target) return target
  }
  return null
}

function resolvePackage(from, specifier) {
  const parts = specifier.split('/')
  const name = specifier.startsWith('@')
    ? parts.slice(0, 2).join('/')
    : parts[0]
  const subpath = `.${specifier.slice(name.length)}`
  for (let dir = dirname(from); ; dir = dirname(dir)) {
    const root = join(dir, 'node_modules', name)
    const manifest = read(join(root, 'package.json'))
    if (manifest !== null) {
      const pkg = JSON.parse(manifest)
      const target =
        pkg.exports &&
        typeof pkg.exports === 'object' &&
        !Array.isArray(pkg.exports)
          ? exportsTarget(
              subpath in pkg.exports || subpath !== '.'
                ? pkg.exports[subpath]
                : pkg.exports,
            )
          : subpath === '.'
            ? (pkg.module ?? pkg.main ?? 'index.js')
            : subpath
      return target ? resolveRelative(join(root, 'package.json'), target) : null
    }
    if (dirname(dir) === dir) return null
  }
}

function resolveSpecifier(from, specifier) {
  return specifier.startsWith('.')
    ? resolveRelative(from, specifier)
    : resolvePackage(from, specifier)
}

const escapeName = (name) => name.replace(/[$]/g, '\\$')

/**
 * Whether `name`, as `file` exports it, comes from a `'use client'` module
 * (`file` itself, or a module it re-exports `name` from); `null` when `file`
 * doesn't export it.
 */
function isClientExport(file, name, seen = new Set()) {
  const key = `${file}#${name}`
  if (seen.has(key)) return null
  seen.add(key)
  const code = read(file)
  if (code === null) return null
  const client = hasClientDirective(code)
  if (name === '*') return client
  const declared = new RegExp(
    `export\\s+(?:declare\\s+)?(?:default\\s+)?(?:abstract\\s+)?(?:async\\s+)?(?:function\\*?|class|const|let|var|enum)\\s+${escapeName(name)}\\b`,
  )
  if (declared.test(code)) return client
  if (name === 'default' && /export\s+default\b/.test(code)) return client
  for (const match of code.matchAll(
    /export\s*(type\s*)?\{([^}]*)\}\s*(?:from\s*["']([^"']+)["'])?/g,
  )) {
    if (match[1]) continue
    for (const specifier of (match[2] ?? '').split(',')) {
      const [local, exported = local] = specifier
        .trim()
        .replace(/^type\s+/, '\0')
        .split(/\s+as\s+/)
        .map((part) => part.trim())
      if (!local || local.startsWith('\0') || exported !== name) continue
      if (client || !match[3]) return client
      const target = resolveSpecifier(file, match[3])
      return target ? (isClientExport(target, local, seen) ?? false) : false
    }
  }
  for (const match of code.matchAll(
    /export\s*\*\s*(?:as\s+([\w$]+)\s*)?from\s*["']([^"']+)["']/g,
  )) {
    if (match[1] && match[1] !== name) continue
    const target = resolveSpecifier(file, match[2] ?? '')
    if (!target) continue
    const found = isClientExport(target, match[1] ? '*' : name, seen)
    if (found !== null) return client || found
  }
  return null
}

// --- The module's own code -----------------------------------------------------

/** Each value import's local name, with where it's from and what it imports. */
function importBindings(program) {
  const bindings = new Map()
  for (const statement of program.body) {
    if (statement.type !== 'ImportDeclaration') continue
    if (statement.importKind === 'type') continue
    for (const specifier of statement.specifiers) {
      if (specifier.importKind === 'type') continue
      bindings.set(specifier.local.name, {
        source: statement.source.value,
        imported:
          specifier.type === 'ImportSpecifier'
            ? (specifier.imported.name ?? specifier.imported.value)
            : specifier.type === 'ImportDefaultSpecifier'
              ? 'default'
              : '*',
      })
    }
  }
  return bindings
}

/** `foo`, `ns.foo` or `ns['foo']`: its root identifier and the member read. */
function calleeParts(node) {
  let callee = node
  while (
    callee &&
    (callee.type === 'TSAsExpression' ||
      callee.type === 'TSNonNullExpression' ||
      callee.type === 'ParenthesizedExpression' ||
      callee.type === 'ChainExpression')
  ) {
    callee = callee.expression
  }
  if (callee?.type === 'Identifier') return { root: callee.name, member: null }
  if (
    callee?.type === 'MemberExpression' &&
    callee.object.type === 'Identifier'
  ) {
    const member = callee.computed
      ? typeof callee.property.value === 'string'
        ? callee.property.value
        : null
      : callee.property.name
    return { root: callee.object.name, member }
  }
  return null
}

const isFunction = (node) =>
  node?.type === 'FunctionExpression' ||
  node?.type === 'ArrowFunctionExpression' ||
  node?.type === 'FunctionDeclaration'

/**
 * Calls the code at a module's top level makes as the module loads: every
 * node outside a function body (an IIFE's body included), a class's
 * superclass, computed keys, static fields and static blocks.
 */
function* evaluated(node) {
  if (!node || typeof node.type !== 'string' || node.declare) return
  // Types, which don't run: every TypeScript node but the expressions and
  // the enums and namespaces, whose bodies do
  if (
    /^TS(?!AsExpression|NonNullExpression|SatisfiesExpression|TypeAssertion|Enum|Module|ExportAssignment)/.test(
      node.type,
    )
  ) {
    return
  }
  if (isFunction(node)) return
  if (
    node.type === 'CallExpression' ||
    node.type === 'NewExpression' ||
    node.type === 'TaggedTemplateExpression'
  ) {
    yield node
    const callee = node.callee ?? node.tag
    if (isFunction(callee)) yield* evaluated(callee.body)
  }
  if (node.type === 'ClassDeclaration' || node.type === 'ClassExpression') {
    if (node.superClass) yield { type: 'Extends', callee: node.superClass }
    yield* evaluated(node.superClass)
    for (const member of node.body.body) {
      if (member.computed) yield* evaluated(member.key)
      if (member.type === 'StaticBlock') {
        for (const statement of member.body) yield* evaluated(statement)
      } else if (member.static && member.type === 'PropertyDefinition') {
        yield* evaluated(member.value)
      }
    }
    return
  }
  for (const [key, value] of Object.entries(node)) {
    if (key === 'parent' || key === 'type') continue
    if (Array.isArray(value)) {
      for (const child of value) yield* evaluated(child)
    } else if (
      value &&
      typeof value === 'object' &&
      typeof value.type === 'string'
    ) {
      yield* evaluated(value)
    }
  }
}

/** Hooks a module defines: top-level functions and class methods `use…`. */
function* hooksDefined(program) {
  const visit = function* (node) {
    if (!node || typeof node.type !== 'string') return
    if (
      node.type === 'FunctionDeclaration' &&
      HOOK_NAME.test(node.id?.name ?? '')
    ) {
      yield node.id.name
    }
    if (
      node.type === 'VariableDeclarator' &&
      node.id.type === 'Identifier' &&
      HOOK_NAME.test(node.id.name) &&
      isFunction(node.init)
    ) {
      yield node.id.name
    }
    if (
      (node.type === 'MethodDefinition' ||
        node.type === 'PropertyDefinition') &&
      !node.computed &&
      HOOK_NAME.test(node.key.name ?? '') &&
      (node.type === 'MethodDefinition' || isFunction(node.value))
    ) {
      yield node.key.name
    }
    if (isFunction(node) && node.type !== 'FunctionDeclaration') return
    for (const [key, value] of Object.entries(node)) {
      if (key === 'parent') continue
      if (Array.isArray(value)) {
        for (const child of value) yield* visit(child)
      } else if (
        value &&
        typeof value === 'object' &&
        typeof value.type === 'string'
      ) {
        if (node.type === 'FunctionDeclaration' && key === 'body') continue
        yield* visit(value)
      }
    }
  }
  for (const statement of program.body) yield* visit(statement)
}

/** Why the module at `filename` needs `'use client'`, or `null`. */
function whyClient(program, filename) {
  if (/\.tsx$/.test(filename)) return 'it is a part (a `.tsx` module)'
  if (/-context\.ts$/.test(filename)) return 'it is a context module'
  const bindings = importBindings(program)
  for (const node of evaluated(program)) {
    const parts = calleeParts(node.callee ?? node.tag)
    const binding = parts && bindings.get(parts.root)
    if (!binding) continue
    const name = binding.imported === '*' ? parts.member : binding.imported
    if (!name) continue
    const verb = node.type === 'Extends' ? 'extends' : 'calls'
    if (isClientOnlyApi(binding.source, name)) {
      return `it ${verb} ${binding.source}'s \`${name}\` at its top level, which React's server build doesn't have`
    }
    if (
      (binding.source === 'react' || binding.source === 'react-dom') &&
      COMPONENT_FACTORIES.has(name)
    ) {
      return `it defines a component (\`${name}\`)`
    }
    if (binding.source === 'react' || binding.source === 'react-dom') continue
    const file = resolveSpecifier(filename, binding.source)
    const imported = binding.imported === '*' ? name : binding.imported
    if (file && isClientExport(file, imported)) {
      return `it ${verb} \`${name}\` from '${binding.source}', a 'use client' module, at its top level`
    }
  }
  for (const hook of hooksDefined(program)) {
    return `it defines the hook \`${hook}\``
  }
  return null
}

export const useClient = {
  meta: {
    type: 'problem',
    fixable: 'code',
    docs: {
      description:
        "Modules a Server Component can't run start with 'use client'.",
    },
  },
  create(context) {
    return {
      Program(program) {
        const prologue = []
        for (const statement of program.body) {
          if (typeof statement.directive !== 'string') break
          prologue.push(statement.directive)
        }
        if (prologue.includes('use client')) return
        const why = whyClient(
          program,
          context.physicalFilename ?? context.filename ?? '',
        )
        if (!why) return
        // Report on the first statement, so an `oxlint-disable-next-line`
        // comment above it can make an exception.
        const [first] = program.body
        context.report({
          ...(first
            ? { node: first }
            : {
                loc: {
                  start: { line: 1, column: 0 },
                  end: { line: 1, column: 0 },
                },
              }),
          message: `Missing \`'use client'\` directive: ${why}. A React Server Components app runs a module without it on the server, where that fails. Add \`'use client'\` as the first statement. See "Component Pattern" in packages/react/AGENTS.md.`,
          fix: (fixer) =>
            fixer.insertTextBeforeRange([0, 0], "'use client'\n\n"),
        })
      },
    }
  },
}
