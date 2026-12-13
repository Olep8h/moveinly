import { COLORS } from '../theme'

/** How a word stands to the voice: said, being said, or still to come. */
export type WordState = 'said' | 'now' | 'next'

const COLOR: Record<WordState, string> = {
  said: COLORS.ink,
  now: COLORS.accent,
  next: COLORS.inkSoft,
}

/** One word; the one being said is blue on a light blue ground, in the same place and size. */
export function SubtitleWord(props: { text: string; state: WordState }) {
  return (
    <span
      style={{
        // The ground reaches past the word without moving its neighbours.
        padding: '0 10px',
        margin: '0 -10px',
        borderRadius: 14,
        whiteSpace: 'nowrap',
        color: COLOR[props.state],
        backgroundColor:
          props.state === 'now' ? COLORS.accentTint : 'transparent',
      }}
    >
      {props.text}
    </span>
  )
}
