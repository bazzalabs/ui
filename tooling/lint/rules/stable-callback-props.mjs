/**
 * `bazza/stable-callback-props`: a consumer's callback prop reaches a hook's
 * dependencies, or a context value, only through `useStableCallback`.
 *
 * A callback prop passed inline is a new function on every render. Used as
 * a dependency (`useMemo`, `useCallback`, an effect) or in a context value,
 * it redoes that work on every render of the consumer, and a context value
 * re-renders everything that reads it. A handler is only ever called, so its
 * identity means nothing: give it to the hook or the context through
 * `useStableCallback` (from `@base-ui/utils`), which keeps one function that
 * calls the latest, where the prop enters the part.
 *
 * A prop is a binding taken out of a part's first parameter (`props`) or any
 * of a hook's (`params`) under a key named `on` and a capital letter:
 * destructured in the parameter list (`function Part({ onSelect })`), from
 * the parameter (`const { onValueChange: onChange } = props`, through
 * `const p = props` too), or read from it or from a rest object taken out of
 * it (`props.onSelect`, `rest.onSelect`). A part is a function passed to
 * `forwardRef` or `memo`, or a PascalCase function; a hook is a function
 * named `use…`. A hook whose callers hand it their own stable callbacks takes
 * a reasoned inline exception.
 *
 * Reported: such a prop as an element of a hook's dependency array
 * (`useMemo`, `useCallback`, `useEffect`, `useLayoutEffect`,
 * `useInsertionEffect`, `useIsoLayoutEffect`, `useImperativeHandle`, under
 * any local name they're imported as), and as a value in a context
 * Provider's `value` (`<X.Provider value={…}>`), at any depth of its object:
 * written inline, held by a variable, or built by a `useMemo` it names (its
 * returned object, or the variable it returns).
 *
 * Known limits, each pinned by a test (bazza-plugin.test.ts): a prop copied
 * into another variable first (`const cb = onSelect`), passed on to another
 * hook or component (it's checked where that one takes it, if it's a part or
 * a hook), spread into a context value (`{ ...props }`), a React 19 context
 * rendered as its own provider (`<Context value={…}>`), a destructured
 * binding written again later (`let { onSelect } = props`, never judged,
 * whatever it's given), and a computed key.
 */
import {
  forwardRefNames,
  importedNames,
  isCallTo,
  isForwardRefCall,
  isFunction,
  keyName,
  memberName,
  renderFunctionOf,
  unwrap,
  variableOf,
  walk,
} from './ast.mjs'

const CALLBACK_PROP = /^on[A-Z]/

const DEPENDENCY_HOOKS = [
  'useMemo',
  'useCallback',
  'useEffect',
  'useLayoutEffect',
  'useInsertionEffect',
  'useIsoLayoutEffect',
  'useImperativeHandle',
]

/**
 * Local names of the dependency hooks: their own, and any alias an import
 * gives them (`import { useIsoLayoutEffect as useLE } from '…'`).
 */
function dependencyHookNames(program) {
  const names = new Map()
  for (const hook of DEPENDENCY_HOOKS) {
    for (const local of importedNames(program, () => true, hook)) {
      names.set(local, hook)
    }
  }
  return names
}

/** The hook a call makes, by its own name: `useLE(…)`, `React.useMemo(…)`. */
function hookOf(call, hookNames) {
  const callee = unwrap(call.callee)
  if (callee?.type === 'Identifier') return hookNames.get(callee.name)
  if (callee?.type === 'MemberExpression' && !callee.computed) {
    const name = callee.property.name
    return DEPENDENCY_HOOKS.includes(name) ? name : undefined
  }
  return undefined
}

const isHookName = (name) => typeof name === 'string' && /^use[A-Z]/.test(name)
const isPascalCase = (name) => typeof name === 'string' && /^[A-Z]/.test(name)

/** The parts (`'part'`) and hooks (`'hook'`) in `program`. */
function propFunctions(program) {
  const names = forwardRefNames(program)
  const memoNames = importedNames(program, 'react', 'memo')
  const functions = new Map()
  const kindOf = (name) =>
    isHookName(name) ? 'hook' : isPascalCase(name) ? 'part' : undefined
  walk(
    program,
    (node) => {
      if (isForwardRefCall(node, names)) {
        const render = renderFunctionOf(node, program)
        if (render) functions.set(render, 'part')
      } else if (isCallTo(node, 'memo', memoNames)) {
        const render = unwrap(node.arguments[0])
        if (isFunction(render)) functions.set(render, 'part')
      } else if (node.type === 'FunctionDeclaration' && kindOf(node.id?.name)) {
        functions.set(node, kindOf(node.id.name))
      } else if (
        node.type === 'VariableDeclarator' &&
        node.id.type === 'Identifier' &&
        kindOf(node.id.name) &&
        isFunction(unwrap(node.init))
      ) {
        functions.set(unwrap(node.init), kindOf(node.id.name))
      }
    },
    { enterFunctions: true },
  )
  return functions
}

/** A parameter's binding, looking through a default value. */
const paramBinding = (param) =>
  param?.type === 'AssignmentPattern' ? param.left : param

/** The parameters of `fn` that hold props: a part's first, a hook's all. */
function propParams(functions, fn) {
  const kind = functions.get(fn)
  if (!kind) return []
  const params = kind === 'part' ? fn.params.slice(0, 1) : fn.params
  return params.map(paramBinding)
}

/** The key a pattern property binds `id` under, if it does. */
function keyBinding(pattern, id) {
  for (const property of pattern.properties) {
    if (property.type !== 'Property') continue
    let value = property.value
    if (value?.type === 'AssignmentPattern') value = value.left
    if (value === id) return keyName(property)
  }
  return undefined
}

/** Whether `id` is the rest element of an object pattern. */
const isRestOf = (pattern, id) =>
  pattern?.type === 'ObjectPattern' &&
  pattern.properties.some((p) => p.type === 'RestElement' && p.argument === id)

export const stableCallbackProps = {
  meta: {
    type: 'problem',
    docs: {
      description:
        "A callback prop reaches a hook's dependencies or a context value only through useStableCallback.",
    },
  },
  create(context) {
    let functions
    let hookNames

    /**
     * Whether `identifier` names a part's or a hook's props object, or a rest
     * object taken out of one.
     */
    const isPropsObject = (identifier, seen = new Set()) => {
      const variable = variableOf(context, identifier)
      const def = variable?.defs[0]
      if (!def || seen.has(variable)) return false
      seen.add(variable)
      if (def.type === 'Parameter') {
        return propParams(functions, def.node).some(
          (param) => param === def.name || isRestOf(param, def.name),
        )
      }
      if (def.type !== 'Variable') return false
      const init = unwrap(def.node.init)
      if (init?.type !== 'Identifier') return false
      if (def.node.id === def.name || isRestOf(def.node.id, def.name)) {
        return isPropsObject(init, seen)
      }
      return false
    }

    /** The callback prop `node` reads, by its key, or undefined. */
    const callbackProp = (node) => {
      const value = unwrap(node)
      if (value?.type === 'MemberExpression') {
        const key = memberName(value)
        const object = unwrap(value.object)
        return CALLBACK_PROP.test(key ?? '') &&
          object?.type === 'Identifier' &&
          isPropsObject(object)
          ? key
          : undefined
      }
      if (value?.type !== 'Identifier') return undefined
      const variable = variableOf(context, value)
      const def = variable?.defs[0]
      if (!def) return undefined
      // A binding written after its declaration (`onSelect =
      // useStableCallback(onSelect)`) can't be judged from it.
      if (variable.references.some((r) => r.isWrite?.() && !r.init)) {
        return undefined
      }
      let key
      if (def.type === 'Parameter') {
        const param = propParams(functions, def.node).find(
          (p) => p?.type === 'ObjectPattern' && keyBinding(p, def.name),
        )
        if (!param) return undefined
        key = keyBinding(param, def.name)
      } else if (def.type === 'Variable') {
        const { id, init } = def.node
        const source = unwrap(init)
        if (id.type !== 'ObjectPattern' || source?.type !== 'Identifier') {
          return undefined
        }
        if (!isPropsObject(source)) return undefined
        key = keyBinding(id, def.name)
      }
      return CALLBACK_PROP.test(key ?? '') ? key : undefined
    }

    const report = (node, key, where) => {
      context.report({
        node,
        message: `\`${key}\` is a consumer's callback, a new function on every render when it's written inline, so ${where} changes on every render. Take it through \`useStableCallback\` where it enters the part (\`const ${key} = useStableCallback(props.${key})\`), which keeps one function that calls the latest. See "Prop identity" in packages/react/AGENTS.md.`,
      })
    }

    /** Reports the callback props an object literal holds, at any depth. */
    const checkObject = (object) => {
      for (const property of object.properties) {
        if (property.type !== 'Property') continue
        const value = unwrap(property.value)
        if (value?.type === 'ObjectExpression') {
          checkObject(value)
          continue
        }
        const key = callbackProp(value)
        if (key) report(property, key, 'the context value')
      }
    }

    /** The object literal an identifier is initialised with, if it is one. */
    const initialObject = (identifier) => {
      const def = variableOf(context, identifier)?.defs[0]
      const init = def?.type === 'Variable' ? unwrap(def.node.init) : null
      return init?.type === 'ObjectExpression' ? init : undefined
    }

    /**
     * The object a `useMemo` returns, if it's a literal: returned at once,
     * or held by a variable it returns.
     */
    const memoObject = (call) => {
      const factory = unwrap(call.arguments[0])
      if (!isFunction(factory)) return undefined
      let body = unwrap(factory.body)
      if (body?.type === 'BlockStatement') {
        const returned = body.body.find((s) => s.type === 'ReturnStatement')
        body = unwrap(returned?.argument)
      }
      if (body?.type === 'Identifier') return initialObject(body)
      return body?.type === 'ObjectExpression' ? body : undefined
    }

    /** The object a Provider's `value` is, if it can be read. */
    const valueObject = (expression) => {
      if (expression?.type === 'ObjectExpression') return expression
      if (expression?.type !== 'Identifier') return undefined
      const def = variableOf(context, expression)?.defs[0]
      const init = def?.type === 'Variable' ? unwrap(def.node.init) : null
      if (init?.type === 'ObjectExpression') return init
      if (
        init?.type === 'CallExpression' &&
        hookOf(init, hookNames) === 'useMemo'
      ) {
        return memoObject(init)
      }
      return undefined
    }

    return {
      Program(program) {
        functions = propFunctions(program)
        hookNames = dependencyHookNames(program)
      },
      CallExpression(node) {
        const hook = hookOf(node, hookNames)
        if (!hook) return
        const deps = unwrap(node.arguments.at(-1))
        if (node.arguments.length < 2 || deps?.type !== 'ArrayExpression') {
          return
        }
        for (const element of deps.elements) {
          const key = element && callbackProp(element)
          if (key) report(element, key, `\`${hook}\``)
        }
      },
      JSXAttribute(node) {
        if (node.name.name !== 'value') return
        const name = node.parent?.name
        if (
          name?.type !== 'JSXMemberExpression' ||
          name.property.name !== 'Provider'
        ) {
          return
        }
        const object = valueObject(unwrap(node.value?.expression))
        if (object) checkObject(object)
      },
    }
  },
}
