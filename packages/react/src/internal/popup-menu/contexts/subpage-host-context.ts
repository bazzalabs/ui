'use client'

import * as React from 'react'

/**
 * The popup a part renders in, by its surface id: provided by the popup
 * (`PopupMenu.Popup`, `CommandMenu.Popup`) around its content, `null`
 * outside one. Its pages render inside it: a `Subpage` outside any popup
 * throws. Unpublished; its value is fixed for the popup's life.
 */
export const SubpageHostContext = /* @__PURE__ */ React.createContext<
  string | null
>(null)

if (process.env.NODE_ENV !== 'production') {
  SubpageHostContext.displayName = 'SubpageHostContext'
}
