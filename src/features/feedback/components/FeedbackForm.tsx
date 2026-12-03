import { LoaderCircle } from 'lucide-react'
import { ErrorState } from '#/components/states/ErrorState'
import { Button } from '#/components/ui/button'
import { Turnstile } from '#/features/account/components/Turnstile'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import { useFeedbackForm } from '../useFeedbackForm'
import { CountryFields } from './CountryFields'
import { FeedbackFormSkeleton } from './FeedbackFormSkeleton'
import { FeedbackThanks } from './FeedbackThanks'
import { MessageField } from './MessageField'
import { ReplyField } from './ReplyField'
import { ScreenshotField } from './ScreenshotField'
import { TopicCards } from './TopicCards'
import { WhatIsSent } from './WhatIsSent'
import type { Topic } from '#/server/feedback/schema'
import type { FeedbackPhase } from '../useFeedbackForm'

const FAILURES: Record<
  Extract<FeedbackPhase, { kind: 'failed' }>['reason'],
  () => string
> = {
  unavailable: m.feedback_failed,
  'slow-down': m.feedback_failed_slow,
  'not-a-person': m.feedback_failed_person,
  invalid: m.feedback_failed_invalid,
}

/**
 * "Tell us what's missing": the topic, the fields it needs, an optional screenshot and reply
 * address, and what is sent with it. The same form in the dialog and on the account page.
 */
export function FeedbackForm(props: {
  initialTopic: Topic | null
  /** "Back to where you were"; null where there is nowhere to go back to. */
  onBack: (() => void) | null
  /** In the dialog the fields sit on its own white; on a page they get a card. */
  place: 'dialog' | 'page'
}) {
  const form = useFeedbackForm(props.initialTopic)
  const { phase, errors, ids } = form

  if (form.isPending) return <FeedbackFormSkeleton />
  if (phase.kind === 'sent')
    return (
      <FeedbackThanks
        replyTo={phase.replyTo}
        onBack={props.onBack}
        onAnother={form.startAnother}
        place={props.place}
      />
    )

  const isSending = phase.kind === 'sending'
  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault()
        void form.submit()
      }}
    >
      <TopicCards
        name={ids.topic}
        value={form.topic}
        onChange={form.setTopic}
        isMissing={errors.topic !== undefined}
      />
      <div
        className={cn(
          'flex flex-col gap-4',
          props.place === 'page' && 'bg-card rounded-xl border p-5',
        )}
      >
        {form.topic === 'country' && (
          <CountryFields
            countryId={ids.country}
            shopsId={ids.shops}
            country={form.country}
            isPreselected={form.isCountryPreselected}
            onCountry={form.setCountry}
            countryError={errors.country}
            shops={form.shops}
            onShops={form.setShops}
            shopsError={errors.shops}
          />
        )}
        <MessageField
          id={ids.message}
          topic={form.topic}
          value={form.message}
          onChange={form.setMessage}
          error={errors.message}
        />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <ScreenshotField
            id={ids.screenshot}
            file={form.screenshot}
            onChange={form.setScreenshot}
            error={form.screenshotError}
          />
          <ReplyField
            id={ids.replyEmail}
            value={form.replyEmail}
            onChange={form.setReplyEmail}
            isRequired={form.isGuest}
            error={errors.replyEmail}
          />
        </div>
        {form.isGuest && <Turnstile ref={form.turnstileRef} />}
        <WhatIsSent rows={form.sentRows} isSignedIn={!form.isGuest} />
        {phase.kind === 'failed' && (
          <ErrorState
            message={FAILURES[phase.reason]()}
            onRetry={() => void form.submit()}
          />
        )}
        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="submit"
            size="lg"
            className="px-5 aria-disabled:opacity-60"
            // Not `disabled`: the button keeps the focus while the message goes.
            aria-disabled={isSending || undefined}
          >
            {isSending && (
              <LoaderCircle
                aria-hidden="true"
                className="motion-safe:animate-spin"
              />
            )}
            {isSending ? m.feedback_sending() : m.feedback_send()}
          </Button>
          {props.onBack && (
            <Button
              type="button"
              variant="link"
              className="px-1"
              onClick={props.onBack}
            >
              {m.feedback_back()}
            </Button>
          )}
        </div>
      </div>
    </form>
  )
}
