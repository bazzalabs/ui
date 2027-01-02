'use client'

import { DropdownMenu } from '@bazza-ui/react/dropdown-menu'
import { VideoPlayer } from '@bazza-ui/react/video-player'
import {
  CaptionsIcon,
  CheckIcon,
  MaximizeIcon,
  PauseIcon,
  PlayIcon,
} from 'lucide-react'
import { useState } from 'react'
import styles from './index.module.css'

const languages = [
  { id: 'en', name: 'English' },
  { id: 'es', name: 'Español' },
  { id: 'fr', name: 'Français' },
]

export default function PlayerWithCaptionsMenu() {
  const [player, setPlayer] = useState<HTMLDivElement | null>(null)
  const [language, setLanguage] = useState('en')
  const [menuOpen, setMenuOpen] = useState(false)
  const chosen = languages.find(({ id }) => id === language)
  return (
    <VideoPlayer.Root
      ref={setPlayer}
      className={styles.Root}
      // The menu gets the arrow keys while it's open.
      keyboardShortcuts={menuOpen ? 'none' : 'focused'}
    >
      <VideoPlayer.Video
        className={styles.Video}
        src="/video-player/a-day-at-the-lake.mp4"
        poster="/video-player/a-day-at-the-lake.jpg"
        playsInline
      >
        {/* focus-start */}
        {chosen && (
          <VideoPlayer.Track
            key={chosen.id}
            src={`/video-player/a-day-at-the-lake.${chosen.id}.vtt`}
            label={chosen.name}
            srcLang={chosen.id}
            default
          />
        )}
        {/* focus-end */}
      </VideoPlayer.Video>
      {chosen && <VideoPlayer.Captions className={styles.Captions} />}
      <VideoPlayer.Controls className={styles.Controls} idleTimeout={0}>
        <VideoPlayer.PlayButton
          className={styles.Button}
          render={(props, { playing }) => (
            <button {...props}>{playing ? <PauseIcon /> : <PlayIcon />}</button>
          )}
        />
        <VideoPlayer.TimeDisplay className={styles.TimeDisplay} />
        {/* focus-start */}
        <DropdownMenu.Root open={menuOpen} onOpenChange={setMenuOpen}>
          <DropdownMenu.Trigger className={styles.Button} aria-label="Captions">
            <CaptionsIcon />
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal container={player}>
            <DropdownMenu.Positioner side="top" align="end" sideOffset={8}>
              <DropdownMenu.Popup className={styles.Popup}>
                <DropdownMenu.Surface>
                  <DropdownMenu.List className={styles.List}>
                    <DropdownMenu.RadioGroup
                      value={language}
                      onValueChange={setLanguage}
                    >
                      <Language id="off" name="Off" />
                      {languages.map((item) => (
                        <Language key={item.id} {...item} />
                      ))}
                    </DropdownMenu.RadioGroup>
                  </DropdownMenu.List>
                </DropdownMenu.Surface>
              </DropdownMenu.Popup>
            </DropdownMenu.Positioner>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
        {/* focus-end */}
        <VideoPlayer.FullscreenButton className={styles.Button}>
          <MaximizeIcon />
        </VideoPlayer.FullscreenButton>
      </VideoPlayer.Controls>
    </VideoPlayer.Root>
  )
}

function Language({ id, name }: { id: string; name: string }) {
  return (
    <DropdownMenu.RadioItem
      className={styles.RadioItem}
      value={id}
      closeOnClick
    >
      {name}
      <DropdownMenu.RadioItemIndicator className={styles.RadioItemIndicator}>
        <CheckIcon />
      </DropdownMenu.RadioItemIndicator>
    </DropdownMenu.RadioItem>
  )
}
