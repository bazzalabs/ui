import { Brand } from './brand'
import { ThemeSwitch } from './theme-switch'

/** The top of a page without the sidebar. */
export const PlainBar = () => (
  <header className="topbar">
    <Brand />
    <ThemeSwitch />
  </header>
)
