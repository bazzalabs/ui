/**
 * Loads every `dist` entry the way a React Server Components app does, for
 * `dist-server.ts`, which runs it under Node in two passes:
 *
 *   node react-server-probe.mjs client <package root> <out.json>
 *   node --conditions=react-server react-server-probe.mjs server <package root> <client.json>
 *
 * `client` loads each entry (ES module and CommonJS) with React's client
 * build, and writes down what each `'use client'` module it loads exports
 * (ours and the packages', Base UI's) and what each entry exports: a
 * component, a hook, a context, or a value (with its keys, and its JSON
 * when it's plain data).
 *
 * `server` loads each entry again with React's server build, as a Server
 * Component's import does: every `'use client'` module becomes a client
 * reference module, whose exports can't be called, constructed or
 * extended, and every other module runs. An entry that throws as it loads
 * fails, and so does an export that's a client reference there but isn't a
 * component, a hook or a context (a `*DataAttributes` enum, `defineNodes`,
 * `createHandle`); every other value is read (an object's every key, a
 * namespace's every member) and has to match what the client pass saw.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire, registerHooks } from 'node:module'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { hasClientDirective } from '../../scripts/client-directive.mjs'

const [mode, root, file] = process.argv.slice(2)
if ((mode !== 'client' && mode !== 'server') || !root || !file) {
  throw new Error('usage: react-server-probe.mjs client|server <root> <file>')
}
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
/** Each entry's ES module and CommonJS file, by its `exports` path. */
const entries = Object.entries(pkg.exports).map(([path, conditions]) => ({
  path,
  import: join(root, conditions.import),
  require: join(root, conditions.require),
}))
const require = createRequire(join(root, 'package.json'))

const CLIENT_REFERENCE = Symbol.for('react.client.reference')
const isClientReference = (value) =>
  typeof value === 'function' && value.$$typeof === CLIENT_REFERENCE

function sourceOf(url, result) {
  if (result.source != null) return String(result.source)
  return url.startsWith('file:') ? readFileSync(fileURLToPath(url), 'utf8') : ''
}

/**
 * The loaders' factories (`createStaticLoader`, `createLoaderComponent`…),
 * which make components: what they return holds a component that only the
 * client renders, so they're `'use client'`, as components are.
 */
const COMPONENT_FACTORY = /^create\w*Loader(?:Component)?$/

/** What `value`, exported as `name`, is on the client. */
function kindOf(name, value) {
  if (typeof value === 'function' && COMPONENT_FACTORY.test(name)) {
    return { kind: 'component factory' }
  }
  const type = value?.$$typeof
  if (
    type === Symbol.for('react.context') ||
    type === Symbol.for('react.provider') ||
    type === Symbol.for('react.consumer')
  ) {
    return { kind: 'context' }
  }
  if (
    type === Symbol.for('react.forward_ref') ||
    type === Symbol.for('react.memo') ||
    type === Symbol.for('react.lazy') ||
    (typeof value === 'function' && /^[A-Z]/.test(name))
  ) {
    return { kind: 'component' }
  }
  if (typeof value === 'function' && /^use[A-Z0-9]/.test(name)) {
    return { kind: 'hook' }
  }
  if (value && typeof value === 'object') {
    const keys = Object.keys(value).sort()
    const members = Object.fromEntries(
      keys.map((key) => [key, kindOf(key, value[key])]),
    )
    // Plain data (an enum) is compared whole; anything else member by member
    const plain = keys.every(
      (key) =>
        value[key] === null ||
        (typeof value[key] !== 'object' && typeof value[key] !== 'function'),
    )
    return {
      kind: 'value',
      type: 'object',
      members,
      json: plain ? JSON.stringify(value) : null,
    }
  }
  return {
    kind: 'value',
    type: typeof value,
    json: typeof value === 'function' ? null : JSON.stringify(value),
  }
}

async function loadEntries() {
  const loaded = {}
  for (const entry of entries) {
    for (const format of ['import', 'require']) {
      const id = `${entry.path} (${format === 'import' ? 'ES module' : 'CommonJS'})`
      try {
        loaded[id] =
          format === 'import'
            ? await import(pathToFileURL(entry.import).href)
            : require(entry.require)
      } catch (error) {
        loaded[id] = { error }
      }
    }
  }
  return loaded
}

if (mode === 'client') {
  /** Every `'use client'` module loaded, by URL, with its format. */
  const clientModules = new Map()
  registerHooks({
    load(url, context, nextLoad) {
      const result = nextLoad(url, context)
      if (
        (result.format === 'module' || result.format === 'commonjs') &&
        hasClientDirective(sourceOf(url, result))
      ) {
        clientModules.set(url, result.format)
      }
      return result
    },
  })
  const loaded = await loadEntries()
  const failures = []
  const exports = {}
  for (const [id, value] of Object.entries(loaded)) {
    if ('error' in value && Object.keys(value).length === 1) {
      failures.push(
        `${id} doesn't load with React's client build: ${value.error}`,
      )
      continue
    }
    exports[id] = Object.fromEntries(
      Object.keys(value)
        .filter((name) => name !== '__esModule')
        .map((name) => [name, kindOf(name, value[name])]),
    )
  }
  const names = {}
  for (const [url, format] of clientModules) {
    try {
      const module =
        format === 'module' ? await import(url) : require(fileURLToPath(url))
      names[url] = { format, names: Object.keys(module) }
    } catch (error) {
      // An entry that loads it failed above already
      names[url] = { format, names: [] }
      failures.push(`${url} doesn't load with React's client build: ${error}`)
    }
  }
  writeFileSync(
    file,
    JSON.stringify({ failures, exports, clientModules: names }),
  )
} else {
  const client = JSON.parse(readFileSync(file, 'utf8'))
  const referenced = new Set()
  registerHooks({
    load(url, context, nextLoad) {
      const result = nextLoad(url, context)
      if (
        (result.format !== 'module' && result.format !== 'commonjs') ||
        !hasClientDirective(sourceOf(url, result))
      ) {
        return result
      }
      const known = client.clientModules[url]
      if (!known) {
        throw new Error(
          `${url} is a 'use client' module the client pass didn't load`,
        )
      }
      referenced.add(url)
      // Arrow functions: a client reference can't be constructed or
      // extended, only rendered (React's own throw when called, too)
      const reference = `(name) => Object.defineProperties(() => { throw new Error(\`\${name} from a 'use client' module was called on the server\`) }, { $$typeof: { value: Symbol.for('react.client.reference') }, $$id: { value: ${JSON.stringify(url)} + '#' + name } })`
      const names = known.names.filter((name) => name !== '__esModule')
      const source =
        result.format === 'module'
          ? `const reference = ${reference}\n${names
              .map(
                (name, index) =>
                  `const e${index} = reference(${JSON.stringify(name)})\nexport { e${index} as ${JSON.stringify(name)} }`,
              )
              .join('\n')}\n`
          : `const reference = ${reference}\nObject.defineProperty(exports, '__esModule', { value: true })\n${names
              .map(
                (name) =>
                  `exports[${JSON.stringify(name)}] = reference(${JSON.stringify(name)})`,
              )
              .join('\n')}\n`
      return { format: result.format, source, shortCircuit: true }
    },
  })
  const loaded = await loadEntries()
  const failures = [...client.failures]
  let values = 0
  /** Reads `value` (exported as `name` from `id`) as the client pass saw it. */
  const check = (where, value, expected) => {
    if (!expected) {
      failures.push(`${where} isn't exported with React's client build`)
      return
    }
    if (isClientReference(value)) {
      if (expected.kind === 'value') {
        failures.push(
          `${where} is a client reference on the server: it's a ${expected.type}, not a component (or a loader's factory), a hook or a context, so a Server Component can't use it`,
        )
      }
      return
    }
    if (expected.kind !== 'value') return
    values++
    if (
      typeof value !== expected.type &&
      !(value === null && expected.type === 'object')
    ) {
      failures.push(
        `${where} is a ${typeof value} on the server, a ${expected.type} on the client`,
      )
      return
    }
    if (value && typeof value === 'object') {
      const keys = Object.keys(value).sort()
      if (keys.join() !== Object.keys(expected.members).join()) {
        failures.push(`${where} has other keys on the server`)
      }
      for (const key of keys)
        check(`${where}.${key}`, value[key], expected.members[key])
    }
    if (expected.json !== null && typeof value !== 'function') {
      let json
      try {
        json = JSON.stringify(value)
      } catch {}
      if (json !== expected.json)
        failures.push(`${where} differs on the server`)
    }
  }
  for (const [id, value] of Object.entries(loaded)) {
    if ('error' in value && Object.keys(value).length === 1) {
      // The error, and the `dist` file its stack starts in
      const error = value.error
      const file =
        /(?:file:\/\/)?(\/[^\s():]*\/dist\/[^\s():]+)/
          .exec(String(error?.stack))?.[1]
          ?.replace(`${root.replace(/\/$/, '')}/`, '') ?? 'outside dist'
      failures.push(
        `${id} throws as a Server Component imports it: ${String(error).split('\n')[0]?.slice(0, 160)} (in ${file})`,
      )
      continue
    }
    const expected = client.exports[id]
    if (!expected) continue
    for (const name of Object.keys(value)) {
      if (name === '__esModule') continue
      check(`${id} ${name}`, value[name], expected[name])
    }
  }
  process.stdout.write(
    `${JSON.stringify({ failures, values, references: referenced.size })}\n`,
  )
}
