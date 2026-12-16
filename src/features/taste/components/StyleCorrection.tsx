import { Minus, Plus } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'
import { styleName } from '../names'
import type { TasteStyleId } from '#/domain'

/** The furthest a style can be moved each way (`correctStyle`). */
const MAX_LEVEL = 2

/**
 * One style: how much of it is in the result, and a step less or more. A button that can do no
 * more stays where the focus is (`aria-disabled`), so a person at the keyboard is not thrown out.
 */
export function StyleCorrection(props: {
  style: TasteStyleId
  /** 0 to 1. */
  score: number
  level: number
  onCorrect: (by: 1 | -1) => void
}) {
  const name = styleName(props.style)
  const percent = Math.round(props.score * 100)
  const canLess = props.level > -MAX_LEVEL && props.score > 0
  const canMore = props.level < MAX_LEVEL && props.score < 1
  return (
    <li className="flex items-center gap-2 py-1 pointer-coarse:py-1.5">
      <span className="min-w-0 flex-1 truncate text-sm">{name}</span>
      <Button
        variant="secondary"
        size="icon-sm"
        aria-label={m.style_less({ style: name })}
        title={m.style_less({ style: name })}
        aria-disabled={!canLess}
        className="aria-disabled:opacity-50"
        onClick={() => canLess && props.onCorrect(-1)}
      >
        <Minus aria-hidden="true" />
      </Button>
      <span
        aria-live="polite"
        className="text-muted-foreground w-12 text-center text-sm tabular-nums"
      >
        <span className="sr-only">{name} </span>
        {m.style_score({ percent })}
      </span>
      <Button
        variant="secondary"
        size="icon-sm"
        aria-label={m.style_more({ style: name })}
        title={m.style_more({ style: name })}
        aria-disabled={!canMore}
        className="aria-disabled:opacity-50"
        onClick={() => canMore && props.onCorrect(1)}
      >
        <Plus aria-hidden="true" />
      </Button>
    </li>
  )
}
