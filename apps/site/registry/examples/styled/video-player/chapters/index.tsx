'use client'

import { useVideoPlayer, VideoPlayer } from '@bazza-ui/react/video-player'
import styles from './index.module.css'

const chapters = [
  { title: 'Dawn', start: 0 },
  { title: 'Noon', start: 12 },
  { title: 'Sunset', start: 26 },
  { title: 'Night', start: 34 },
]

export default function PlayerWithChapters() {
  return (
    <VideoPlayer.Root className={styles.Root}>
      <VideoPlayer.Video
        className={styles.Video}
        src="/video-player/a-day-at-the-lake.mp4"
        poster="/video-player/a-day-at-the-lake.jpg"
        playsInline
      />
      <Chapters />
    </VideoPlayer.Root>
  )
}

// focus-start
function Chapters() {
  const { currentTime, seek, play } = useVideoPlayer()
  const current = chapters.findLast(({ start }) => start <= currentTime)
  return (
    <div className={styles.Chapters}>
      {chapters.map((chapter) => (
        <button
          key={chapter.title}
          type="button"
          className={styles.Chapter}
          aria-current={chapter === current}
          onClick={() => {
            seek(chapter.start)
            play()
          }}
        >
          {chapter.title}
        </button>
      ))}
    </div>
  )
}
// focus-end
