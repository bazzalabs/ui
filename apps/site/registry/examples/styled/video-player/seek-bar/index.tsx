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
        <VideoPlayer.SeekSliderControl className={styles.Control}>
          <VideoPlayer.SeekSliderTrack className={styles.Track}>
            <VideoPlayer.SeekSliderBuffered className={styles.Buffered} />
            <VideoPlayer.SeekSliderHover className={styles.Hover} />
            <VideoPlayer.SeekSliderProgress className={styles.Progress} />
            <VideoPlayer.SeekSliderThumb
              className={styles.Thumb}
              aria-label="Seek"
            />
          </VideoPlayer.SeekSliderTrack>
        </VideoPlayer.SeekSliderControl>
        <VideoPlayer.SeekSliderPreviewThumb className={styles.PreviewThumb} />
        <VideoPlayer.SeekSliderPreviewTooltip className={styles.Preview}>
          <VideoPlayer.Thumbnail className={styles.Thumbnail} />
          <VideoPlayer.TimeDisplay format="hover" align="center" />
        </VideoPlayer.SeekSliderPreviewTooltip>
      </VideoPlayer.SeekSlider>
      {/* focus-end */}
    </VideoPlayer.Root>
  )
}
