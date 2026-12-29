import type { PropMeta } from '@/scripts/build-types-meta'

const primitives = /^(boolean|string|number)(\[\])?$/

/** A prop's type without the `undefined` that being optional already says. */
export const ownType = ({ type, required }: PropMeta) =>
  required ? type : type.replace(/ \| undefined$/, '')

/** A prop's type, short enough for its line in a table. The line opens to the whole type. */
export function shortType(prop: PropMeta): string {
  const { name } = prop
  if (prop.shortType) return prop.shortType
  if (/^(on|get)[A-Z]/.test(name)) return 'function'
  if (name === 'className') return 'string | function'
  if (name === 'style') return 'React.CSSProperties | function'
  if (name === 'render') return 'ReactElement | function'

  const type = ownType(prop)
  if (type === 'React.ReactNode' || type === 'ReactNode') return 'ReactNode'
  if (name === 'children') return type.includes('=>') ? 'function' : type
  if (primitives.test(type)) return type
  if (/^React\.ReactElement(<.*>)?$|^ReactElement$/.test(type))
    return 'ReactElement'
  if (type.includes('=>') || /^\([^)]*\)\s*:/.test(type)) return 'function'
  if (name.endsWith('Ref') || type.includes('Ref<')) {
    const target = /^(?:React\.)?Ref<([^>]+)>$/.exec(type)?.[1]
    return target ? `Ref<${target}>` : 'Ref'
  }
  if (/^[A-Z][\w$]*$/.test(type)) return type.length <= 15 ? type : 'Union'

  const pipes = type.split('|').length - 1
  if (pipes === 0)
    return type.length <= 40
      ? type
      : (/^[A-Za-z_$][\w$]*/.exec(type)?.[0] ?? 'object')
  if (pipes < 3 && type.length <= 50) return type
  if (/^'[^']*'(\s*\|\s*'[^']*')+$/.test(type))
    return pipes < 4 && type.length <= 40
      ? type
      : `'...' (${pipes + 1} options)`
  return 'Union'
}
