import { Html5Audio, staticFile, useVideoConfig } from 'remotion'
import { volumeAt } from './music/music'
import type { Music } from './music/music'

/** A film's music from `music/`: as long as the film, faded in and out (`src/music/music.ts`). */
export function BackgroundMusic(props: { music: Music }) {
  const film = useVideoConfig()
  const { file, fromSeconds, gainDb } = props.music
  return (
    <Html5Audio
      src={staticFile(file)}
      trimBefore={Math.round(fromSeconds * film.fps)}
      volume={(frame) => volumeAt(frame, film, gainDb)}
    />
  )
}
