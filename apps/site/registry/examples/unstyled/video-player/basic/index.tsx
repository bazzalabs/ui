'use client'

import { VideoPlayer } from '@bazza-ui/react/video-player'
import { MaximizeIcon, PauseIcon, PlayIcon } from 'lucide-react'
import styles from './index.module.css'

export default function BasicPlayer() {
  return (
    <VideoPlayer.Root className={styles.Root} preventIdleWhenPaused>
      <VideoPlayer.Video
        className={styles.Video}
        src="/video-player/a-day-at-the-lake.mp4"
        poster="/video-player/a-day-at-the-lake.jpg"
        playsInline
      />
      <VideoPlayer.Controls className={styles.Controls}>
        <VideoPlayer.PlayButton
          className={styles.Button}
          render={(props, { playing }) => (
            <button {...props}>{playing ? <PauseIcon /> : <PlayIcon />}</button>
          )}
        />
        <VideoPlayer.SeekSlider className={styles.SeekSlider}>
          <VideoPlayer.SeekSliderControl className={styles.SeekSliderControl}>
            <VideoPlayer.SeekSliderTrack className={styles.SeekSliderTrack}>
              <VideoPlayer.SeekSliderProgress
                className={styles.SeekSliderProgress}
              />
              <VideoPlayer.SeekSliderThumb
                className={styles.SeekSliderThumb}
                aria-label="Seek"
              />
            </VideoPlayer.SeekSliderTrack>
          </VideoPlayer.SeekSliderControl>
        </VideoPlayer.SeekSlider>
        <VideoPlayer.TimeDisplay />
        <VideoPlayer.FullscreenButton className={styles.Button}>
          <MaximizeIcon />
        </VideoPlayer.FullscreenButton>
      </VideoPlayer.Controls>
    </VideoPlayer.Root>
  )
}
