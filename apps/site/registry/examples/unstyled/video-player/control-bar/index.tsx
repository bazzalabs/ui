'use client'

import { VideoPlayer } from '@bazza-ui/react/video-player'
import {
  CaptionsIcon,
  CaptionsOffIcon,
  MaximizeIcon,
  PauseIcon,
  PictureInPicture2Icon,
  PlayIcon,
  Volume2Icon,
  VolumeXIcon,
} from 'lucide-react'
import styles from './index.module.css'

export default function PlayerWithControlBar() {
  return (
    <VideoPlayer.Root className={styles.Root}>
      <VideoPlayer.Video
        className={styles.Video}
        src="/video-player/a-day-at-the-lake.mp4"
        poster="/video-player/a-day-at-the-lake.jpg"
        playsInline
      >
        <VideoPlayer.Track
          src="/video-player/a-day-at-the-lake.en.vtt"
          label="English"
          srcLang="en"
          default
        />
      </VideoPlayer.Video>
      <div className={styles.CaptionLine}>
        <VideoPlayer.Captions />
      </div>
      {/* focus-start */}
      <VideoPlayer.Controls className={styles.Controls} idleTimeout={0}>
        <VideoPlayer.PlayButton
          className={styles.Button}
          render={(props, { playing }) => (
            <button {...props}>{playing ? <PauseIcon /> : <PlayIcon />}</button>
          )}
        />
        <VideoPlayer.MuteButton
          className={styles.Button}
          render={(props, { muted, volume }) => (
            <button {...props}>
              {muted || volume === 0 ? <VolumeXIcon /> : <Volume2Icon />}
            </button>
          )}
        />
        {/* focus-end */}
        <VideoPlayer.VolumeSlider className={styles.VolumeSlider}>
          <VideoPlayer.VolumeSliderControl
            className={styles.VolumeSliderControl}
          >
            <VideoPlayer.VolumeSliderTrack className={styles.VolumeSliderTrack}>
              <VideoPlayer.VolumeSliderRange
                className={styles.VolumeSliderRange}
              />
              <VideoPlayer.VolumeSliderThumb
                className={styles.VolumeSliderThumb}
                aria-label="Volume"
              />
            </VideoPlayer.VolumeSliderTrack>
          </VideoPlayer.VolumeSliderControl>
        </VideoPlayer.VolumeSlider>
        <VideoPlayer.TimeDisplay className={styles.TimeDisplay} />
        <VideoPlayer.PlaybackRateButton
          className={styles.Button}
          rates={[1, 1.5, 2]}
        />
        <VideoPlayer.CaptionsButton
          className={styles.Button}
          render={(props, { active }) => (
            <button {...props}>
              {active ? <CaptionsIcon /> : <CaptionsOffIcon />}
            </button>
          )}
        />
        <VideoPlayer.PictureInPictureButton className={styles.Button}>
          <PictureInPicture2Icon />
        </VideoPlayer.PictureInPictureButton>
        <VideoPlayer.FullscreenButton className={styles.Button}>
          <MaximizeIcon />
        </VideoPlayer.FullscreenButton>
      </VideoPlayer.Controls>
    </VideoPlayer.Root>
  )
}
