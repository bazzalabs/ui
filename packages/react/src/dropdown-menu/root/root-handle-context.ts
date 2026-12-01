'use client'

import * as React from 'react'
import type { DropdownMenuHandle } from '../handle/handle.js'

/**
 * The handle of the dropdown menu root a part renders in (`undefined` with
 * none, or outside any root). Unpublished: a trigger with another handle is
 * a detached one, of another root.
 */
export const DropdownMenuRootHandleContext =
  /* @__PURE__ */ React.createContext<DropdownMenuHandle<unknown> | undefined>(
    undefined,
  )

if (process.env.NODE_ENV !== 'production') {
  DropdownMenuRootHandleContext.displayName = 'DropdownMenuRootHandleContext'
}
