'use client'

import { DropdownMenu as Unstyled } from '@bazza-ui/react/dropdown-menu'
import { type RefObject, useRef } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import type { Look } from '@/lib/menus'
import styles from '@/registry/examples/unstyled/dropdown-menu/build-search/index.module.css'
import { DropdownMenu as Styled } from '@/registry/ui/dropdown-menu'

const items = [
  ['Duplicate', 'Issue duplicated'],
  ['Copy link', 'Link copied'],
  ['Archive', 'Issue archived'],
] as const

/**
 * A menu that's always open, on the page and not over it, so that its parts
 * can be moved. Each has its name in `data-part`.
 */
export default function LayersMenu({ look }: { look: Look }) {
  const place = useRef<HTMLDivElement>(null)
  const isStyled = look === 'styled'
  return (
    <>
      {isStyled ? (
        <StyledParts place={place} />
      ) : (
        <UnstyledParts place={place} />
      )}
      <div ref={place} data-part="Portal" className="layers-place" />
    </>
  )
}

interface PartsProps {
  readonly place: RefObject<HTMLDivElement | null>
}

const StyledParts = ({ place }: PartsProps) => (
  <Styled.Root open modal={false}>
    <Styled.Trigger data-part="Trigger" render={<Button variant="outline" />}>
      Issue actions
    </Styled.Trigger>
    <Styled.Portal container={place}>
      <Styled.Positioner data-part="Positioner">
        <Styled.Popup data-part="Popup" initialFocus={false}>
          <Styled.Surface data-part="Surface" skipAutoFocus>
            {/* One element, without the box that the styled one is in. */}
            <Styled.Input
              data-part="Input"
              placeholder="Find an action…"
              aria-label="Find an action"
              render={<input />}
            />
            <Styled.List data-part="List">
              {items.map(([name, done]) => (
                <Styled.Item
                  key={name}
                  data-part="Item"
                  onSelect={() => toast(done)}
                >
                  {name}
                </Styled.Item>
              ))}
            </Styled.List>
          </Styled.Surface>
        </Styled.Popup>
      </Styled.Positioner>
    </Styled.Portal>
  </Styled.Root>
)

const UnstyledParts = ({ place }: PartsProps) => (
  <Unstyled.Root open modal={false}>
    <Unstyled.Trigger data-part="Trigger" className={styles.Trigger}>
      Issue actions
    </Unstyled.Trigger>
    <Unstyled.Portal container={place}>
      <Unstyled.Positioner
        data-part="Positioner"
        className={styles.Positioner}
        align="start"
        sideOffset={8}
      >
        <Unstyled.Popup
          data-part="Popup"
          className={styles.Popup}
          initialFocus={false}
        >
          <Unstyled.Surface data-part="Surface" skipAutoFocus>
            <Unstyled.Input
              data-part="Input"
              className={styles.Input}
              placeholder="Find an action…"
              aria-label="Find an action"
            />
            <Unstyled.List data-part="List" className={styles.List}>
              {items.map(([name, done]) => (
                <Unstyled.Item
                  key={name}
                  data-part="Item"
                  className={styles.Item}
                  onSelect={() => toast(done)}
                >
                  {name}
                </Unstyled.Item>
              ))}
              <Unstyled.Empty className={styles.Empty}>
                No results found.
              </Unstyled.Empty>
            </Unstyled.List>
          </Unstyled.Surface>
        </Unstyled.Popup>
      </Unstyled.Positioner>
    </Unstyled.Portal>
  </Unstyled.Root>
)
