import { useCurrentFrame } from 'remotion'
import { SubtitleWord } from './SubtitleWord'
import { SUBTITLE_TYPE, subtitleBox } from '../layout/subtitles'
import { EASE, msAt, progress } from '../motion/time'
import { currentWord, pageAt, unbroken } from '../voice/subtitles'
import type { SceneKind } from '../script/scenes'
import type { Page } from '../voice/subtitles'

const ENTER_MS = 160
/** The last page goes out as a caption does (`Caption`). */
const EXIT_MS = 240

/** The narrator's words, a page at a time, the word being said marked. */
export function Subtitles(props: {
  pages: Page[]
  kind: SceneKind
  durationInFrames: number
}) {
  const ms = msAt(useCurrentFrame())
  const page = pageAt(props.pages, ms)
  if (!page) return null
  const box = subtitleBox(props.kind)
  const enter = progress(ms, page.fromMs, ENTER_MS, EASE.enter)
  // The end card stays whole to the last frame.
  const endMs = msAt(props.durationInFrames)
  const out =
    props.kind === 'endCard'
      ? 0
      : progress(ms, endMs - EXIT_MS, EXIT_MS, EASE.move)
  const now = currentWord(page, ms)
  const words = page.words.map((word, index) => ({ ...word, index }))
  return (
    <div
      style={{
        position: 'absolute',
        left: box.x,
        top: box.y,
        width: box.width,
        textAlign: box.centred ? 'center' : 'left',
        fontSize: SUBTITLE_TYPE.size,
        fontWeight: 700,
        letterSpacing: '-0.03em',
        lineHeight: SUBTITLE_TYPE.lineHeight,
        textWrap: 'balance',
        opacity: enter * (1 - out),
        translate: `0 ${(1 - enter) * 16 - 24 * out}px`,
      }}
    >
      {unbroken(words).map((group) => (
        <span key={group[0].index}>
          <span style={{ whiteSpace: 'nowrap' }}>
            {group.map((word, place) => (
              <span key={word.index}>
                {place > 0 && ' '}
                <SubtitleWord
                  text={word.text}
                  state={
                    word.index === now
                      ? 'now'
                      : word.index < now
                        ? 'said'
                        : 'next'
                  }
                />
              </span>
            ))}
          </span>{' '}
        </span>
      ))}
    </div>
  )
}
