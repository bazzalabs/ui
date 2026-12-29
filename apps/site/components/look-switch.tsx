'use client'

import { Radio } from '@base-ui/react/radio'
import { RadioGroup } from '@base-ui/react/radio-group'
import { useSearchParams } from 'next/navigation'
import { Suspense, useLayoutEffect, useSyncExternalStore } from 'react'
import { STYLES } from '@/lib/look-script'
import { type Look, looks } from '@/lib/menus'
import { readRemembered, remember, subscribe } from './remembered'

const isLook = (value: string | null): value is Look =>
  looks.some((look) => look === value)

const readLook = (): Look => {
  const kept = readRemembered(STYLES)
  return isLook(kept) ? kept : 'styled'
}

/** The reader's choice. That's `styled` on the server, and until the page is hydrated. */
export const useLook = (): Look =>
  useSyncExternalStore<Look>(subscribe, readLook, () => 'styled')

/** Takes the choice out of the page's address, so it doesn't undo a later one. */
function TakeFromAddress() {
  const asked = useSearchParams().get(STYLES)
  useLayoutEffect(() => {
    if (asked === null) return
    if (isLook(asked)) remember(STYLES, asked)
    const url = new URL(location.href)
    url.searchParams.delete(STYLES)
    history.replaceState(null, '', url)
  }, [asked])
  return null
}

/** Keeps the page in the look that's chosen, here, on another page or in an address. */
function FollowLook() {
  useLayoutEffect(() => {
    const show = () => {
      document.documentElement.dataset.styles = readLook()
    }
    show()
    return subscribe(show)
  }, [])
  return (
    <Suspense>
      <TakeFromAddress />
    </Suspense>
  )
}

/** Styled or unstyled, for every page of the site. Only shows on a page where it changes something. */
export function LookSwitch() {
  const look = useLook()
  return (
    <>
      <FollowLook />
      <RadioGroup
        className="look-switch"
        aria-label="Code and examples"
        value={look}
        onValueChange={(look) => remember(STYLES, look)}
      >
        <Radio.Root className="look" value="styled">
          Styled
        </Radio.Root>
        <Radio.Root className="look" value="unstyled">
          Unstyled
        </Radio.Root>
      </RadioGroup>
    </>
  )
}
