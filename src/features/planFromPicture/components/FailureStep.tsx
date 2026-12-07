import { Link } from '@tanstack/react-router'
import { CircleAlert, PauseCircle } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'
import { StepHeading } from './StepHeading'
import type { RefusalReason } from '../flow'

export type Failure =
  | { kind: 'refused'; reason: RefusalReason }
  | {
      kind: 'failed'
      reason: 'unavailable' | 'failed'
      counted: boolean
      attemptsLeft: number
    }
  | { kind: 'gone' }
  | { kind: 'session'; reason: 'signed-out' | 'other-user'; id: string }

function wordsOf(failure: Failure): { title: string; text: string } {
  if (failure.kind === 'session')
    return failure.reason === 'signed-out'
      ? {
          title: m.picture_session_out_title(),
          text: m.picture_session_out_text(),
        }
      : {
          title: m.picture_session_other_title(),
          text: m.picture_session_other_text(),
        }
  if (failure.kind === 'gone')
    return { title: m.picture_gone_title(), text: m.picture_gone_text() }
  if (failure.kind === 'failed') {
    if (failure.counted)
      return {
        title: m.picture_counted_title(),
        text: m.picture_counted_text({ left: failure.attemptsLeft }),
      }
    return failure.reason === 'unavailable'
      ? {
          title: m.picture_unavailable_title(),
          text: m.picture_unavailable_text(),
        }
      : {
          title: m.picture_notcounted_title(),
          text: m.picture_notcounted_text(),
        }
  }
  switch (failure.reason) {
    case 'unavailable':
    case 'too-large':
    case 'invalid':
      return failure.reason === 'unavailable'
        ? {
            title: m.picture_unavailable_title(),
            text: m.picture_unavailable_text(),
          }
        : {
            title: m.picture_notcounted_title(),
            text: m.picture_notcounted_text(),
          }
    case 'slow-down':
      return {
        title: m.picture_slowdown_title(),
        text: m.picture_slowdown_text(),
      }
    case 'not-sent':
      return {
        title: m.picture_notsent_title(),
        text: m.picture_notsent_text(),
      }
    case 'no-attempts':
      return {
        title: m.picture_noattempts_title(),
        text: m.picture_noattempts_text(),
      }
    case 'no-access':
      return {
        title: m.picture_noaccess_title(),
        text: m.picture_noaccess_text(),
      }
    case 'signed-out':
    case 'other-user':
      return {
        title: m.picture_signedout_title(),
        text: m.picture_signedout_text(),
      }
  }
}

/**
 * When it does not work: every message says whether an attempt was used, in calm words, and
 * there is always a way on (draw by hand).
 */
export function FailureStep(props: {
  focus: boolean
  failure: Failure
  canTryAgain: boolean
  onTryAgain: () => void
  onDrawMyself: () => void
}) {
  const words = wordsOf(props.failure)
  const isPause =
    (props.failure.kind === 'refused' || props.failure.kind === 'failed') &&
    props.failure.reason === 'unavailable'
  const Icon = isPause ? PauseCircle : CircleAlert
  return (
    <div className="motion-safe:animate-screen-in bg-card mx-auto flex max-w-xl flex-col items-center gap-4 rounded-xl border px-6 py-10 text-center">
      <Icon aria-hidden="true" className="text-muted-foreground size-8" />
      <StepHeading focus={props.focus}>{words.title}</StepHeading>
      <p role="alert" className="text-muted-foreground text-pretty">
        {words.text}
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        {props.failure.kind === 'session' && (
          <Button asChild>
            <Link
              to="/account"
              search={{ next: `/projects/new?draft=${props.failure.id}` }}
            >
              {m.picture_sign_in()}
            </Link>
          </Button>
        )}
        {props.canTryAgain && (
          <Button onClick={props.onTryAgain}>
            {props.failure.kind === 'failed' && props.failure.counted
              ? m.picture_try_again({ left: props.failure.attemptsLeft })
              : m.picture_try_now()}
          </Button>
        )}
        {props.failure.kind !== 'session' && (
          <Button variant="secondary" onClick={props.onDrawMyself}>
            {m.picture_draw_myself()}
          </Button>
        )}
      </div>
    </div>
  )
}
