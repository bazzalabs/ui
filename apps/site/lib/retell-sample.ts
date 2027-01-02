import { has } from './menu-api'
import { type Menu, menus, namespaceOf, styledFile } from './menus'

/** The menu a sample is written for, or none when it has no menu in it. */
export const menuIn = (code: string): Menu | undefined =>
  menus.find((menu) =>
    new RegExp(
      `\\b${namespaceOf(menu)}\\w*\\b|'@bazza-ui/react/${menu}'|bazzaui-${menu}-`,
    ).test(code),
  )

/** The end of what opens at `from`, which is a bracket or a quote. */
function endOf(code: string, from: number): number {
  const open = code[from]
  if (open === '"' || open === "'" || open === '`')
    return code.indexOf(open, from + 1)
  let depth = 0
  for (let at = from; at < code.length; at++) {
    if (/[{([]/.test(code[at] ?? '')) depth++
    if (/[})\]]/.test(code[at] ?? '') && --depth === 0) return at
  }
  return code.length
}

/** The props an element is given, from the text after its name. */
function propsAt(code: string, from: number): string[] {
  const props: string[] = []
  let at = from
  // A type argument: `<Select.Value<string>>`.
  if (code[at] === '<') at = code.indexOf('>', at) + 1
  while (at < code.length) {
    const char = code[at] ?? ''
    if (char === '>' || char === '/') break
    const [name] = /^[\w-]+/.exec(code.slice(at)) ?? []
    if (name) {
      props.push(name)
      at += name.length
      if (code[at] === '=') at = endOf(code, at + 1) + 1
    } else at = char === '{' ? endOf(code, at) + 1 : at + 1
  }
  return props
}

/** What a sample takes from its menu: parts, their props, and functions. */
export function usedIn(code: string, menu: Menu): string[] {
  const namespace = namespaceOf(menu)
  const used = new Set<string>()
  for (const { 0: found, 1: name = '', index } of code.matchAll(
    new RegExp(`(?:<\\/?|\\b)${namespace}\\.(\\w+)`, 'g'),
  )) {
    used.add(name)
    if (found.startsWith('<') && !found.startsWith('</'))
      for (const prop of propsAt(code, index + found.length))
        used.add(`${name}.${prop}`)
  }
  for (const [, names = ''] of code.matchAll(
    new RegExp(
      `import (?:type )?\\{([^}]*)\\} from '@bazza-ui/react/${menu}'`,
      'g',
    ),
  ))
    for (const name of names
      .split(',')
      .map((name) => name.trim().replace('type ', '')))
      if (name && name !== namespace) used.add(name)
  return [...used]
}

/** Takes an element off the lines it's alone on, and moves what's in it to the left. */
function unwrap(code: string, name: string): string {
  const lines = code.split('\n')
  const kept: string[] = []
  let depth = 0
  for (let at = 0; at < lines.length; at++) {
    const line = lines[at] ?? ''
    if (line.trim().startsWith(`<${name}`)) {
      // Its props may each have a line.
      while (!/>\s*$/.test(lines[at] ?? '') && at < lines.length) at++
      depth++
    } else if (line.trim() === `</${name}>`) depth--
    else kept.push(line.replace(' '.repeat(2 * depth), ''))
  }
  return kept.join('\n')
}

/** An element left with nothing in it says that something goes there. */
const filled = (code: string) =>
  code.replace(
    /^( *)(<(\w+\.\w+)(?:[^>]|=>)*>)\n( *<\/\3>)$/gm,
    '$1$2\n$1  …\n$4',
  )

/**
 * Changes what opens a menu that has no button. Combobox has a field in its
 * place, outside the popup. Suggestion Menu is opened by a field of your own,
 * which a handle connects to it.
 */
function withoutTrigger(code: string, to: Menu): string {
  if (to === 'combobox')
    return filled(
      code
        .replace(/^ *<Combobox\.Input\b(?:[^>]|=>)*\/>\n/gm, '')
        .replace(
          /<Combobox\.Trigger([^>]*)>\s*<Combobox\.Value([^>]*?) \/>\s*<\/Combobox\.Trigger>/g,
          '<Combobox.Input$1$2 />',
        )
        .replace(
          /<Combobox\.Trigger>([^<{]+)<\/Combobox\.Trigger>/g,
          '<Combobox.Input aria-label="$1" />',
        ),
    )
  if (to === 'suggestion-menu')
    return filled(
      code
        .replace(/^ *<SuggestionMenu\.Input\b(?:[^>]|=>)*\/>\n/gm, '')
        .replace(/<SuggestionMenu\.Root\b(?!\.)/g, '$& handle={menu}')
        .replace(
          /^ *<SuggestionMenu\.Trigger>[^<{]+<\/SuggestionMenu\.Trigger>\n/gm,
          '',
        ),
    )
  return code
}

/** Writes a menu's code for another menu: its imports, its names, and how its parts nest. */
export function renamed(code: string, from: Menu, to: Menu): string {
  const text = code
    .replaceAll(styledFile(from), styledFile(to))
    .replaceAll(`'@bazza-ui/react/${from}'`, `'@bazza-ui/react/${to}'`)
    .replaceAll(namespaceOf(from), namespaceOf(to))
    .replaceAll(`bazzaui-${from}-`, `bazzaui-${to}-`)
  // A dialog in the middle of the screen has no place to be put in.
  return to === 'command-menu'
    ? unwrap(text, 'CommandMenu.Positioner')
    : withoutTrigger(text, to)
}

/** A sample for another menu, or the first thing in it that the menu doesn't have. */
export function retellSample(
  code: string,
  to: Menu,
): { readonly code: string } | { readonly lacks: string } {
  const from = menuIn(code)
  if (!from || from === to) return { code }
  const text = renamed(code, from, to)
  // What the package has in neither is from the styled file, which the types of a sample check.
  const lacks = usedIn(text, to).find(
    (name) => has(from, name) && !has(to, name),
  )
  return lacks ? { lacks } : { code: text }
}
