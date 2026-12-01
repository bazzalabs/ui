/**
 * `bazza/pure-annotation`: a call a module makes when it's imported carries
 * the `@__PURE__` annotation (a block comment just before it).
 *
 * The calls a module may make at its top level are `PURE_CALLS`
 * (`bazza/no-module-side-effects`): `React.forwardRef`, `createContext`,
 * Base UI's store primitives and a few built-ins. `dist` puts many modules in
 * one chunk, so an app's bundler can't drop a module an app doesn't use, only
 * the code in a chunk nothing reaches; and it keeps a call it can't prove has
 * no side effects, with everything the call's arguments reach. Unmarked, a
 * part's `React.forwardRef(…)` kept a Select app shipping DropdownMenu's
 * checkbox items and submenus (UI-733). The rule walks what
 * `bazza/no-module-side-effects` walks, and `--fix` adds the annotation.
 */
import { visitModule } from './no-module-side-effects.mjs'

/** The annotation, `@__PURE__` or `#__PURE__` in a block comment, just before. */
const ANNOTATED = /\/\*\s*[#@]__PURE__\s*\*\/\s*$/

const message = (callee) =>
  `\`${callee}(…)\` runs when the module is imported, without \`/* @__PURE__ */\`. \`dist\` puts many modules in one chunk, so an app's bundler drops a part the app doesn't use only when every call that builds it is marked pure; unmarked, it keeps the call and everything it reaches. Write \`/* @__PURE__ */ ${callee}(…)\` (\`--fix\` adds it). See "Module side effects" in packages/react/AGENTS.md.`

export const pureAnnotation = {
  meta: {
    type: 'problem',
    fixable: 'code',
    docs: {
      description:
        'A call a module makes when imported is marked `/* @__PURE__ */`.',
    },
  },
  create(context) {
    const source = context.sourceCode.text
    return visitModule(context, {
      report() {},
      onPureCall(node) {
        const start = node.range?.[0] ?? node.start
        if (ANNOTATED.test(source.slice(Math.max(0, start - 64), start))) return
        const callee = `${node.type === 'NewExpression' ? 'new ' : ''}${context.sourceCode.getText(node.callee)}`
        context.report({
          node,
          message: message(callee),
          fix: (fixer) =>
            fixer.insertTextBeforeRange([start, start], '/* @__PURE__ */ '),
        })
      },
    })
  },
}
