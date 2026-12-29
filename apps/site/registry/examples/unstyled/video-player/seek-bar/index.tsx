'use client'

import { VideoPlayer } from '@bazza-ui/react/video-player'
import styles from './index.module.css'

export default function PlayerWithSeekBar() {
  return (
    <VideoPlayer.Root className={styles.Root}>
      <VideoPlayer.Video
        className={styles.Video}
        src="/video-player/a-day-at-the-lake.mp4"
        poster="/video-player/a-day-at-the-lake.jpg"
        playsInline
      />
      {/* focus-start */}
      <VideoPlayer.SeekSlider>
        <VideoPlayer.SeekSliderControl className={styles.SeekSliderControl}>
          <VideoPlayer.SeekSliderTrack className={styles.SeekSliderTrack}>
            <VideoPlayer.SeekSliderBuffered
              className={styles.SeekSliderBuffered}
            />
            <VideoPlayer.SeekSliderHover className={styles.SeekSliderHover} />
            <VideoPlayer.SeekSliderProgress
              className={styles.SeekSliderProgress}
            />
            <VideoPlayer.SeekSliderThumb
              className={styles.SeekSliderThumb}
              aria-label="Seek"
            />
          </VideoPlayer.SeekSliderTrack>
        </VideoPlayer.SeekSliderControl>
        <VideoPlayer.SeekSliderPreviewThumb
          className={styles.SeekSliderPreviewThumb}
        />
        <VideoPlayer.SeekSliderPreviewTooltip
          className={styles.SeekSliderPreviewTooltip}
        >
          <VideoPlayer.Thumbnail className={styles.Thumbnail} />
          <VideoPlayer.TimeDisplay format="hover" align="center" />
        </VideoPlayer.SeekSliderPreviewTooltip>
      </VideoPlayer.SeekSlider>
      {/* focus-end */}
    </VideoPlayer.Root>
  )
}
