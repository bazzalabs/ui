/**
 * Fuzzy matching algorithm for command palette-style filtering.
 * Vendored from cmdk (https://github.com/pacocoursey/cmdk)
 *
 * The scores are arranged so that a continuous match of characters will
 * result in a total score of 1.
 *
 * The matcher is cmdk's, step for step, with its regular expressions, string
 * memo keys and slices replaced by character code reads, so every score is
 * the same double it was (`__tests__/command-score-identity.test.ts` checks
 * it against a frozen copy of the original).
 */

import { deburr } from './normalize.js'

// The best case: this character is a match, and either this is the start
// of the string, or the previous character was also a match.
const SCORE_CONTINUE_MATCH = 1

// A new match at the start of a word scores better than a new match
// elsewhere as it's more likely that the user will type the starts
// of fragments.
// NOTE: We score word jumps between spaces slightly higher than slashes, brackets, hyphens, etc.
const SCORE_SPACE_WORD_JUMP = 0.9
const SCORE_NON_SPACE_WORD_JUMP = 0.8

// Any other match isn't ideal, but we include it for completeness.
const SCORE_CHARACTER_JUMP = 0.17

// If the user transposed two letters, it should be significantly penalized.
// i.e. "ouch" is more likely than "curtain" when "uc" is typed.
const SCORE_TRANSPOSITION = 0.1

// The goodness of a match should decay slightly with each missing character.
// i.e. "bad" is more likely than "bard" when "bd" is typed.
// This will not change the order of suggestions based on SCORE_* until
// 100 characters are inserted between matches.
const PENALTY_SKIPPED = 0.999

// The goodness of an exact-case match should be higher than a
// case-insensitive match by a small amount.
// i.e. "HTML" is more likely than "haml" when "HM" is typed.
// This will not change the order of suggestions based on SCORE_* until
// 1000 characters are inserted between matches.
const PENALTY_CASE_MISMATCH = 0.9999

// If the word has more characters than the user typed, it should
// be penalised slightly.
// i.e. "html" is more likely than "html5" if I type "html".
// However, it may well be the case that there's a sensible secondary
// ordering (like alphabetical) that it makes sense to rely on when
// there are many prefix matches, so we don't make the penalty increase
// with the number of tokens.
const PENALTY_NOT_COMPLETE = 0.99

// Read one character at a time (`charAt`, so past the end reads as `''`,
// which neither matches): the word breaks are counted without slicing.
const IS_GAP_REGEXP = /[\\/_+.#"@[({&]/
const IS_SPACE_REGEXP = /[\s-]/
const COUNT_SPACE_REGEXP = /[\s-]/g

/** The code unit at `index`, or -1 past either end (`charAt`'s `''`). */
function codeAt(value: string, index: number): number {
  return index >= 0 && index < value.length ? value.charCodeAt(index) : -1
}

// The matcher's inputs for the call in progress, and its memo: a value per
// (string index, query index) in a typed array kept between calls, valid
// while its stamp is the call's, so a call clears nothing. A text too long
// for it (`MEMO_LIMIT` cells) memoizes in a map instead.
let text = ''
let typed = ''
let lowerText = ''
let lowerTyped = ''
let stride = 0
let memoValues: Float64Array | null = null
let memoStamps: Uint32Array | null = null
let stamp = 0
let sparseMemo: Map<number, number> | null = null

const MEMO_LIMIT = 1 << 22
/** The most memo cells kept between calls once texts are short again. */
const MEMO_KEEP = 1 << 16

function countIn(from: number, to: number, regexp: RegExp) {
  // `text.slice(from, to).match(...)`, without the slice.
  let count = 0
  for (let index = from; index < to; index += 1) {
    if (regexp.test(text.charAt(index))) count += 1
  }
  return count
}

function commandScoreInner(
  stringIndex: number,
  abbreviationIndex: number,
): number {
  // Compare against the folded lengths: folding diacritics can shorten a
  // string (e.g. decomposed input), and the matcher walks the folded strings.
  if (abbreviationIndex === lowerTyped.length) {
    if (stringIndex === lowerText.length) {
      return SCORE_CONTINUE_MATCH
    }
    return PENALTY_NOT_COMPLETE
  }

  const key = stringIndex * stride + abbreviationIndex
  if (sparseMemo) {
    const memoized = sparseMemo.get(key)
    if (memoized !== undefined) return memoized
  } else if (memoStamps![key] === stamp) {
    return memoValues![key]!
  }

  const abbreviationChar = lowerTyped.charAt(abbreviationIndex)
  const abbreviationCode = codeAt(lowerTyped, abbreviationIndex)
  const nextAbbreviationCode = codeAt(lowerTyped, abbreviationIndex + 1)
  const typedCode = codeAt(typed, abbreviationIndex)
  let index = lowerText.indexOf(abbreviationChar, stringIndex)
  let highScore = 0

  while (index >= 0) {
    let score = commandScoreInner(index + 1, abbreviationIndex + 1)

    if (score > highScore) {
      if (index === stringIndex) {
        score *= SCORE_CONTINUE_MATCH
      } else {
        const before = text.charAt(index - 1)
        if (IS_GAP_REGEXP.test(before)) {
          score *= SCORE_NON_SPACE_WORD_JUMP
          const wordBreaks = countIn(stringIndex, index - 1, IS_GAP_REGEXP)
          if (wordBreaks > 0 && stringIndex > 0) {
            score *= PENALTY_SKIPPED ** wordBreaks
          }
        } else if (IS_SPACE_REGEXP.test(before)) {
          score *= SCORE_SPACE_WORD_JUMP
          const spaceBreaks = countIn(stringIndex, index - 1, IS_SPACE_REGEXP)
          if (spaceBreaks > 0 && stringIndex > 0) {
            score *= PENALTY_SKIPPED ** spaceBreaks
          }
        } else {
          score *= SCORE_CHARACTER_JUMP
          if (stringIndex > 0) {
            score *= PENALTY_SKIPPED ** (index - stringIndex)
          }
        }
      }

      if (codeAt(text, index) !== typedCode) {
        score *= PENALTY_CASE_MISMATCH
      }
    }

    const previous = codeAt(lowerText, index - 1)
    if (
      (score < SCORE_TRANSPOSITION && previous === nextAbbreviationCode) ||
      (nextAbbreviationCode === abbreviationCode &&
        previous !== abbreviationCode)
    ) {
      const transposedScore = commandScoreInner(
        index + 1,
        abbreviationIndex + 2,
      )

      if (transposedScore * SCORE_TRANSPOSITION > score) {
        score = transposedScore * SCORE_TRANSPOSITION
      }
    }

    if (score > highScore) {
      highScore = score
    }

    index = lowerText.indexOf(abbreviationChar, index + 1)
  }

  if (sparseMemo) sparseMemo.set(key, highScore)
  else {
    memoStamps![key] = stamp
    memoValues![key] = highScore
  }
  return highScore
}

/**
 * What formatting makes of an ASCII code unit (`formatInput` below):
 * lowercase, and a space for each `[\s-]` (`COUNT_SPACE_REGEXP`). ASCII has
 * no diacritics to fold.
 */
export function formatAsciiCode(code: number): number {
  if (code >= 0x41 && code <= 0x5a) return code + 32
  return code === 0x2d || (code >= 9 && code <= 13) ? 0x20 : code
}

/**
 * Lowercase, fold diacritics, and convert all valid space characters to a
 * single space so they match each other.
 */
export function formatInput(value: string): string {
  let spaces = false
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index)
    if (code >= 0x80) {
      return deburr(value.toLowerCase()).replace(COUNT_SPACE_REGEXP, ' ')
    }
    if (code !== 0x20 && formatAsciiCode(code) === 0x20) spaces = true
  }
  const lower = value.toLowerCase()
  return spaces ? lower.replace(COUNT_SPACE_REGEXP, ' ') : lower
}

/**
 * Text ready to match: as given (case and word breaks are read from it) and
 * formatted (lowercase, diacritics folded, spaces as one), with a mask of the
 * formatted text's characters. Make it once per text with `prepareText`.
 */
export interface PreparedText {
  readonly text: string
  readonly lower: string
  readonly maskLo: number
  readonly maskHi: number
}

/** A search query ready to match, from `prepareQuery`. */
export interface PreparedQuery extends PreparedText {}

// Each code unit sets one bit of 64 (`code & 63`). A query can only match a
// text whose formatted characters include every one of its own (a skipped,
// transposed character is still one the text holds), so a query bit the text
// lacks means no match.
interface Mask {
  lo: number
  hi: number
}

const withCode = (mask: Mask, code: number): Mask => {
  const bit = code & 63
  if (bit < 32) mask.lo |= 1 << bit
  else mask.hi |= 1 << (bit - 32)
  return mask
}

function maskOf(lower: string): Mask {
  const mask: Mask = { lo: 0, hi: 0 }
  for (let index = 0; index < lower.length; index += 1) {
    withCode(mask, lower.charCodeAt(index))
  }
  return mask
}

/**
 * The mask of `value` as formatting would make it, without formatting it, or
 * `null` when it isn't an all-ASCII string.
 */
function asciiMaskOf(value: unknown): Mask | null {
  if (typeof value !== 'string') return null
  const mask: Mask = { lo: 0, hi: 0 }
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index)
    if (code >= 0x80) return null
    withCode(mask, formatAsciiCode(code))
  }
  return mask
}

/** Prepares `text` (a row's value, with its keywords joined after it) to match. */
export function prepareText(text: string): PreparedText {
  const lower = formatInput(text)
  const { lo, hi } = maskOf(lower)
  return { text, lower, maskLo: lo, maskHi: hi }
}

let lastQuery: PreparedQuery | null = null

/** Prepares a search query to match; the last one is kept. */
export function prepareQuery(query: string): PreparedQuery {
  if (lastQuery?.text !== query) lastQuery = prepareText(query)
  return lastQuery
}

/** Whether `text` holds every character `query` needs; false means a score of 0. */
function mayMatch(query: PreparedQuery, lo: number, hi: number): boolean {
  return (query.maskLo & ~lo) === 0 && (query.maskHi & ~hi) === 0
}

/**
 * `commandScore` of prepared text against a prepared, non-empty query: the
 * same score. The caller checks the row's value isn't empty (a row with no
 * value scores 0 whatever its keywords).
 */
export function scorePrepared(
  prepared: PreparedText,
  query: PreparedQuery,
): number {
  if (!mayMatch(query, prepared.maskLo, prepared.maskHi)) return 0
  return match(prepared.text, prepared.lower, query)
}

function match(value: string, lower: string, query: PreparedQuery): number {
  text = value
  typed = query.text
  lowerText = lower
  lowerTyped = query.lower
  // Query indexes run to its length + 1 (a transposition can step past the
  // last), text indexes to the formatted text's length.
  stride = lowerTyped.length + 2
  const size = (lowerText.length + 1) * stride
  if (size > MEMO_LIMIT) {
    sparseMemo = new Map()
    try {
      return commandScoreInner(0, 0)
    } finally {
      // A deep enough match can overflow the stack: the next call mustn't
      // read this one's map.
      sparseMemo = null
    }
  }
  // A memo grown for one very long text isn't kept once texts are short again.
  const shrink =
    memoValues !== null &&
    memoValues.length > MEMO_KEEP &&
    size * 4 <= MEMO_KEEP
  if (!memoValues || memoValues.length < size || shrink) {
    const length = shrink
      ? Math.max(size * 2, 1024)
      : Math.min(
          MEMO_LIMIT,
          Math.max(size, 1024, (memoValues?.length ?? 0) * 2),
        )
    memoValues = new Float64Array(length)
    memoStamps = new Uint32Array(length)
    stamp = 0
  }
  if (stamp === 0xffffffff) {
    memoStamps!.fill(0)
    stamp = 0
  }
  stamp += 1
  return commandScoreInner(0, 0)
}

/**
 * Calculates a fuzzy match score between a string and an abbreviation.
 *
 * @param string - The string to match against
 * @param abbreviation - The search query
 * @param keywords - Optional additional keywords to include in matching
 * @returns A score between 0 and 1, where 1 is a perfect match and 0 is no match
 */
export function commandScore(
  string: string,
  abbreviation: string,
  keywords?: string[],
): number {
  if (!abbreviation) return 1
  if (!string) return 0

  const query = prepareQuery(abbreviation)
  // As cmdk read them: any truthy `keywords` with a length is joined (a
  // string's missing `join` throws, as it did).
  const hasKeywords = Boolean(keywords && keywords.length > 0)

  // Most rows don't match: tell them apart without formatting them.
  let mask = asciiMaskOf(string)
  if (mask && hasKeywords) {
    if (Array.isArray(keywords)) {
      withCode(mask, 0x20)
      for (const keyword of keywords) {
        const keywordMask = asciiMaskOf(keyword)
        if (!keywordMask) {
          mask = null
          break
        }
        mask.lo |= keywordMask.lo
        mask.hi |= keywordMask.hi
      }
    } else mask = null
  }
  if (mask && !mayMatch(query, mask.lo, mask.hi)) return 0

  // Combine string with keywords for matching
  const fullString = hasKeywords
    ? `${string} ${(keywords as string[]).join(' ')}`
    : string

  return mask
    ? match(fullString, formatInput(fullString), query)
    : scorePrepared(prepareText(fullString), query)
}

/**
 * Default filter function for listbox items.
 * Returns a score > 0 for matches, 0 for non-matches.
 */
export const defaultFilter = commandScore
