'use client'

import { useSyncExternalStore } from 'react'

const changed = 'remembered'
/** Choices the browser wouldn't store, kept until the page is left. */
const unsaved = new Map<string, string>()

/** Calls back when a choice changes, here or on another page of the site that's open. */
export function subscribe(onChange: () => void) {
  addEventListener(changed, onChange)
  addEventListener('storage', onChange)
  return () => {
    removeEventListener(changed, onChange)
    removeEventListener('storage', onChange)
  }
}

/** What a reader last chose. */
export function readRemembered(name: string) {
  const choice = unsaved.get(name)
  if (choice) return choice
  try {
    return localStorage.getItem(name)
  } catch {
    return null
  }
}

/** Keeps a reader's choice for every page of the site, also the ones that are open. */
export function remember(name: string, choice: string) {
  try {
    localStorage.setItem(name, choice)
    unsaved.delete(name)
  } catch {
    unsaved.set(name, choice)
  }
  dispatchEvent(new Event(changed))
}

/** What a reader last chose, or null: also on the server, and until the page is hydrated. */
export const useRemembered = (name: string) =>
  useSyncExternalStore(
    subscribe,
    () => readRemembered(name),
    () => null,
  )
