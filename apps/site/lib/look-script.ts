/** The choice's name in the browser's storage and in an address, `?styles=unstyled`. */
export const STYLES = 'styles'

/**
 * Puts the choice on `<html>`, where `site.css` reads it, before anything is
 * painted: the address's, which it keeps, or else the reader's last.
 */
export const applyLook = `try {
  const root = document.documentElement.dataset
  const asked = new URLSearchParams(location.search).get('${STYLES}')
  if (asked === 'styled' || asked === 'unstyled') {
    root.styles = asked
    localStorage.setItem('${STYLES}', asked)
  } else root.styles = localStorage.getItem('${STYLES}') ?? 'styled'
} catch {}`
