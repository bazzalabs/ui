import { describe, expect, it } from 'vitest'
import {
  commandScore,
  formatAsciiCode,
  formatInput,
  prepareText,
} from '../command-score.js'
import { deburr } from '../normalize.js'
import {
  frozenCommandScore,
  deburr as frozenDeburr,
} from './frozen-command-score.js'

// Scores must be the same doubles the original scorer gave, not just close:
// they order rows and break ties.

function random(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 0x100000000
  }
}

const PIECES = [
  ...'abcdefghijklmnopqrstuvwxyz',
  ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  ...'0123456789',
  ...'      ',
  ...'-_/\\+.#"@[({&)]}^`~!?,;:\t\n',
  'é',
  'e\u0301',
  'ñ',
  'n\u0303',
  'Ü',
  'ø',
  'İ',
  'ß',
  'Σ',
  'ς',
  '한',
  'ü',
  '\u00a0',
  '\u2003',
  '\u3000',
  '\u0301',
  'ˆ',
  'ﬁ',
  '😀',
]

function text(next: () => number, length: number): string {
  let value = ''
  for (let index = 0; index < length; index += 1) {
    value += PIECES[Math.floor(next() * PIECES.length)]
  }
  return value
}

/** A query a person might type at `value`: a run of it, with slips. */
function queryFor(next: () => number, value: string): string {
  const roll = next()
  if (roll < 0.15 || value.length === 0) {
    return text(next, 1 + Math.floor(next() * 4))
  }
  const start = Math.floor(next() * value.length)
  const chars = [...value.slice(start, start + 1 + Math.floor(next() * 6))]
  for (let slip = 0; slip < 2; slip += 1) {
    const at = Math.floor(next() * chars.length)
    const kind = next()
    if (kind < 0.25 && at + 1 < chars.length) {
      // Transpose two letters.
      ;[chars[at], chars[at + 1]] = [chars[at + 1]!, chars[at]!]
    } else if (kind < 0.4) {
      chars.splice(at, 1)
    } else if (kind < 0.55) {
      chars[at] = chars[at]?.toUpperCase() ?? ''
    } else if (kind < 0.65) {
      chars.splice(at, 0, chars[at] ?? 'a')
    }
  }
  return chars.join('')
}

describe('commandScore keeps every score bit-identical', () => {
  it('on 60,000 random texts, queries and keywords', () => {
    const next = random(832)
    const mismatches: unknown[] = []
    for (let round = 0; round < 60_000; round += 1) {
      const value = text(next, Math.floor(next() * 40))
      const keywords =
        next() < 0.3
          ? Array.from({ length: 1 + Math.floor(next() * 3) }, () =>
              text(next, Math.floor(next() * 12)),
            )
          : undefined
      const query = queryFor(next, value)
      const expected = frozenCommandScore(value, query, keywords)
      const actual = commandScore(value, query, keywords)
      if (!Object.is(actual, expected)) {
        mismatches.push({ value, query, keywords, expected, actual })
      }
    }
    expect(mismatches.slice(0, 5)).toEqual([])
    // A busy CI machine needs more than the usual five seconds.
  }, 30_000)

  it('on every UTF-16 code unit as a word break and as skipped text', () => {
    const mismatches: unknown[] = []
    for (let code = 0; code <= 0xffff; code += 1) {
      const char = String.fromCharCode(code)
      for (const [value, query] of [
        [`a${char}b`, 'ab'],
        [`x${char}${char}${char}b`, 'xb'],
        [`A${char}b`, `${char}B`],
      ] as const) {
        const expected = frozenCommandScore(value, query)
        const actual = commandScore(value, query)
        if (!Object.is(actual, expected)) {
          mismatches.push({ code, value, query, expected, actual })
        }
      }
    }
    expect(mismatches.slice(0, 5)).toEqual([])
    // Slow on a busy CI machine too.
  }, 30_000)

  it('on long texts with distant matches', () => {
    const next = random(7)
    for (let round = 0; round < 300; round += 1) {
      const value = text(next, 200 + Math.floor(next() * 400))
      const query = queryFor(next, value) + text(next, 1)
      expect(
        Object.is(commandScore(value, query), frozenCommandScore(value, query)),
      ).toBe(true)
    }
  })
})

describe('prefix narrowing', () => {
  // The index narrows only when the formatted query extends the last one
  // (lowercasing a final sigma, say, can change a letter before the end).
  it('never drops a match: a text an extended query matches, every shorter query matches', () => {
    const next = random(1234)
    const broken: unknown[] = []
    for (let round = 0; round < 30_000; round += 1) {
      const value = text(next, 1 + Math.floor(next() * 30))
      const query = queryFor(next, value) + text(next, Math.floor(next() * 2))
      for (let length = 1; length < query.length; length += 1) {
        const longer = query.slice(0, length + 1)
        const shorter = query.slice(0, length)
        if (!prepareText(longer).lower.startsWith(prepareText(shorter).lower)) {
          continue
        }
        if (
          commandScore(value, longer) > 0 &&
          commandScore(value, shorter) === 0
        ) {
          broken.push({ value, shorter, longer })
        }
      }
    }
    expect(broken.slice(0, 5)).toEqual([])
  })
})

describe("keywords that aren't a list of strings", () => {
  // A score, or the error thrown, as the frozen scorer gives it.
  const outcome = (score: () => number) => {
    try {
      return { score: score() }
    } catch (error) {
      return { error: (error as Error).constructor.name }
    }
  }

  it.each([
    ['null', null],
    ['undefined', undefined],
    ['a string', 'apple'],
    ['an empty string', ''],
    ['a number', 7],
    ['a list with holes and non-strings', ['pear', undefined, null, 3]],
  ])('reads %s as it did', (_, keywords) => {
    for (const [value, query] of [
      ['Banana', 'ap'],
      ['Banana', 'ban'],
      ['Banana', 'zz'],
    ] as const) {
      const as = keywords as unknown as string[]
      expect(outcome(() => commandScore(value, query, as))).toEqual(
        outcome(() => frozenCommandScore(value, query, as)),
      )
    }
  })
})

describe('formatting', () => {
  const formattedAsItWas = (value: string) =>
    frozenDeburr(value.toLowerCase()).replace(/[\s-]/g, ' ')

  it('maps every ASCII code unit as the regex-based formatting does', () => {
    for (let code = 0; code < 0x80; code += 1) {
      const char = String.fromCharCode(code)
      expect(String.fromCharCode(formatAsciiCode(code))).toBe(
        formattedAsItWas(char),
      )
      expect(formatInput(char)).toBe(formattedAsItWas(char))
    }
  })

  it('formats random text as it did', () => {
    const next = random(21)
    for (let round = 0; round < 5000; round += 1) {
      const value = text(next, Math.floor(next() * 20))
      expect(formatInput(value)).toBe(formattedAsItWas(value))
    }
  })
})

describe('deburr', () => {
  it('folds as it did, for ASCII and random text', () => {
    for (let code = 0; code < 0x80; code += 1) {
      const char = String.fromCharCode(code)
      expect(deburr(char)).toBe(frozenDeburr(char))
    }
    const next = random(11)
    for (let round = 0; round < 5000; round += 1) {
      const value = text(next, Math.floor(next() * 20))
      expect(deburr(value)).toBe(frozenDeburr(value))
    }
  })
})
