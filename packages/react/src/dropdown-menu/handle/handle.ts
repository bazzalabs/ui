'use client'

import {
  createOverlayHandle,
  OverlayHandle,
} from '../../internal/popup-menu/members.js'

/**
 * The brand only `createDropdownMenuHandle` gives a handle, carrying its
 * payload's type: another object with the same methods (Base UI's popover
 * handle) isn't one. Types alone, never on the object.
 */
declare const dropdownMenuHandle: unique symbol

/**
 * Ties a dropdown menu to triggers rendered anywhere, outside its root's
 * React tree too (`handle` on `DropdownMenu.Root` and `DropdownMenu.Trigger`),
 * and opens and closes it imperatively. Its methods act on the root using it
 * (the newest one mounted); while none is mounted, they're ignored. Create
 * it with `DropdownMenu.createHandle()`.
 */
export interface DropdownMenuHandle<Payload = unknown> {
  /**
   * Opens the menu from the trigger with `triggerId` (its `id`), with the
   * reason `imperative-action`. Throws when no trigger with the handle has
   * that id. With `''`, it opens from no trigger.
   */
  open(triggerId: string): void
  /** Closes the menu, with the reason `imperative-action`. */
  close(): void
  /** Whether the menu is open: `false` while no root uses the handle. */
  readonly isOpen: boolean
  /**
   * Made by `DropdownMenu.createHandle()`, its triggers giving `Payload`.
   * @ignore
   */
  readonly [dropdownMenuHandle]: Payload
}

/**
 * Creates a handle for a dropdown menu and its detached triggers, typed by
 * the payload its triggers give. Create it outside React, or once in
 * `React.useState`.
 */
export function createDropdownMenuHandle<
  Payload = unknown,
>(): DropdownMenuHandle<Payload> {
  return createOverlayHandle<Payload>() as unknown as DropdownMenuHandle<Payload>
}

/**
 * The popup layer's handle a menu's handle is (`createDropdownMenuHandle`).
 * In development, throws for one it didn't make (a cast, or Base UI's).
 */
export function overlayHandleOf(
  handle: DropdownMenuHandle<unknown> | undefined,
): OverlayHandle<unknown> | undefined {
  if (
    process.env.NODE_ENV !== 'production' &&
    handle !== undefined &&
    !(handle instanceof OverlayHandle)
  ) {
    throw new Error(
      'DropdownMenu: `handle` must be created with `DropdownMenu.createHandle()`. A handle from another component (such as Base UI’s `Popover.createHandle()`) can’t open a dropdown menu.',
    )
  }
  return handle as unknown as OverlayHandle<unknown> | undefined
}
