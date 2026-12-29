import { codeToHtml } from 'shiki'

/** Highlighted for light and dark at once. For server components: Shiki is too big to send to the browser. */
export const highlight = (code: string, lang: 'tsx' | 'sh') =>
  codeToHtml(code, {
    lang,
    themes: { light: 'github-light', dark: 'github-dark' },
  })
