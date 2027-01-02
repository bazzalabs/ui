'use client'

import { VideoPlayer } from '@bazza-ui/react/video-player'
import {
  CaptionsIcon,
  CaptionsOffIcon,
  LoaderCircleIcon,
  MaximizeIcon,
  MinimizeIcon,
  PauseIcon,
  PictureInPicture2Icon,
  PlayIcon,
  RotateCcwIcon,
  Volume1Icon,
  Volume2Icon,
  VolumeXIcon,
} from 'lucide-react'
import { useState } from 'react'
import styles from './index.module.css'

interface PlayerProps {
  src: string
  /** A picture to show until the video first plays. */
  poster: string
  /** An address of a `.vtt` file in English. */
  captions: string
}

export function Player({ src, poster, captions }: PlayerProps) {
  const [idle, setIdle] = useState(true)
  const [hasFocus, setHasFocus] = useState(false)
  return (
    <VideoPlayer.Root
      className={styles.Root}
      preventIdleWhenPaused
      // The controls stay up while someone is on them with the keyboard.
      idle={hasFocus ? false : idle}
      onIdleChange={setIdle}
    >
      <VideoPlayer.Video
        className={styles.Video}
        src={src}
        poster={poster}
        playsInline
        // A tap while the controls are hidden shows them, and doesn't pause.
        toggleOnClick={false}
      >
        <VideoPlayer.Track
          src={captions}
          label="English"
          srcLang="en"
          default
        />
      </VideoPlayer.Video>
      <VideoPlayer.Overlay className={styles.Overlay} />
      <div className={styles.Spinner}>
        <LoaderCircleIcon />
      </div>
      <VideoPlayer.Captions className={styles.Captions} />
      <VideoPlayer.Controls
        className={styles.Controls}
        onFocus={(event) => setHasFocus(event.target.matches(':focus-visible'))}
        onBlur={() => setHasFocus(false)}
      >
        <Timeline />
        <div className={styles.Row}>
          <VideoPlayer.PlayButton
            className={styles.Button}
            render={(props, { playing, ended }) => (
              <button {...props}>
                {playing ? (
                  <PauseIcon fill="currentColor" />
                ) : ended ? (
                  <RotateCcwIcon />
                ) : (
                  <PlayIcon fill="currentColor" />
                )}
              </button>
            )}
          />
          <Volume />
          <VideoPlayer.TimeDisplay className={styles.TimeDisplay} />
          <VideoPlayer.PlaybackRateButton
            className={styles.Button}
            rates={[1, 1.25, 1.5, 2]}
          />
          <VideoPlayer.CaptionsButton
            className={styles.Button}
            render={(props, { active }) => (
              <button {...props}>
                {active ? <CaptionsIcon /> : <CaptionsOffIcon />}
              </button>
            )}
          />
          <VideoPlayer.PictureInPictureButton
            className={`${styles.Button} ${styles.PictureInPictureButton}`}
          >
            <PictureInPicture2Icon />
          </VideoPlayer.PictureInPictureButton>
          <VideoPlayer.FullscreenButton
            className={styles.Button}
            render={(props, { fullscreen }) => (
              <button {...props}>
                {fullscreen ? <MinimizeIcon /> : <MaximizeIcon />}
              </button>
            )}
          />
        </div>
      </VideoPlayer.Controls>
    </VideoPlayer.Root>
  )
}

// focus-start
function Timeline() {
  return (
    <VideoPlayer.SeekSlider className={styles.SeekSlider}>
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
            getAriaValueText={(_, seconds) =>
              `${Math.floor(seconds / 60)} minutes ${Math.floor(seconds % 60)} seconds`
            }
          />
        </VideoPlayer.SeekSliderTrack>
      </VideoPlayer.SeekSliderControl>
      <VideoPlayer.SeekSliderPreviewThumb
        className={styles.SeekSliderPreviewThumb}
      />
      <VideoPlayer.SeekSliderPreviewTooltip
        className={styles.SeekSliderPreviewTooltip}
        collisionPadding={12}
      >
        <VideoPlayer.Thumbnail className={styles.Thumbnail} />
        <VideoPlayer.TimeDisplay format="hover" align="center" />
      </VideoPlayer.SeekSliderPreviewTooltip>
    </VideoPlayer.SeekSlider>
  )
}
// focus-end

function Volume() {
  return (
    <div className={styles.Volume}>
      <VideoPlayer.MuteButton
        className={styles.Button}
        render={(props, { muted, volume }) => (
          <button {...props}>
            {muted || volume === 0 ? (
              <VolumeXIcon />
            ) : volume < 0.5 ? (
              <Volume1Icon />
            ) : (
              <Volume2Icon />
            )}
          </button>
        )}
      />
      <VideoPlayer.VolumeSlider className={styles.VolumeSlider}>
        <VideoPlayer.VolumeSliderControl className={styles.VolumeSliderControl}>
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
    </div>
  )
}

export default function Example() {
  return (
    <Player
      src="/video-player/a-day-at-the-lake.mp4"
      poster="/video-player/a-day-at-the-lake.jpg"
      captions="/video-player/a-day-at-the-lake.en.vtt"
    />
  )
}
