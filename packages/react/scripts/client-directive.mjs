/**
 * The one test for a module's `'use client'` directive, shared by
 * `tsdown.config.ts` (which chunk gets the directive back), the `dist`
 * checks in `bench/size/` and the `bazza/use-client` lint rule (which reads
 * the modules a file imports).
 */

/** A module's directive prologue, after any comments before or between. */
const PROLOGUE =
  /^(?:\s*(?:\/\/[^\n]*(?:\n|$)|\/\*[\s\S]*?\*\/))*\s*((?:["'][^"'\n]*["']\s*;?(?:\s*(?:\/\/[^\n]*(?:\n|$)|\/\*[\s\S]*?\*\/))*\s*)*)/

/**
 * Whether `code` (a module's source, or a built file's) has `'use client'`
 * in its directive prologue, among any other directives (`'use strict'`).
 *
 * @param {string} code
 * @returns {boolean}
 */
export function hasClientDirective(code) {
  const prologue = PROLOGUE.exec(code.replace(/^#![^\n]*\n/, ''))?.[1] ?? ''
  return /["']use client["']/.test(prologue)
}
