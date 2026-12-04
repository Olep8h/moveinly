import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import { TOPICS } from '../topics'
import { FieldNote } from './FieldNote'
import type { Topic } from '#/server/feedback/schema'

/**
 * What the message is about: one card per topic. A radio button over each card, so the group
 * is one stop for Tab, the arrow keys move the choice and a screen reader says "1 of 5".
 */
export function TopicCards(props: {
  name: string
  value: Topic | null
  onChange: (topic: Topic) => void
  isMissing: boolean
}) {
  const errorId = `${props.name}-error`
  return (
    <fieldset
      className="m-0 flex min-w-0 flex-col gap-2 border-0 p-0"
      aria-describedby={props.isMissing ? errorId : undefined}
    >
      <legend className="mb-2 p-0 text-sm font-semibold">
        {m.feedback_topic_legend()}
      </legend>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3">
        {TOPICS.map((topic) => {
          const isPicked = topic.id === props.value
          const Icon = topic.icon
          return (
            <label
              key={topic.id}
              className={cn(
                'relative flex min-h-16 cursor-pointer items-center gap-3 rounded-xl border p-3 text-sm leading-snug font-medium transition-colors duration-(--duration-base)',
                'has-[:focus-visible]:ring-ring has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-offset-2',
                isPicked
                  ? 'border-primary bg-secondary'
                  : 'bg-card hover:bg-accent',
              )}
            >
              <input
                type="radio"
                name={props.name}
                value={topic.id}
                checked={isPicked}
                onChange={() => props.onChange(topic.id)}
                // Over the whole card, unseen: a click anywhere on it is a click on the radio.
                className="absolute inset-0 m-0 cursor-pointer appearance-none rounded-xl opacity-0"
              />
              <span
                aria-hidden="true"
                className={cn(
                  'text-primary flex size-8 shrink-0 items-center justify-center rounded-lg',
                  isPicked ? 'bg-card' : 'bg-secondary',
                )}
              >
                <Icon className="size-[18px]" />
              </span>
              <span>{topic.label()}</span>
            </label>
          )
        })}
      </div>
      <FieldNote
        id={errorId}
        error={props.isMissing ? m.feedback_topic_missing() : null}
      />
    </fieldset>
  )
}
