import { useId } from 'react'
import { Label } from '#/components/ui/label'
import { m } from '#/paraglide/messages'
import { FEEDBACK_TOPICS } from '#/server/feedback/schema'
import { FEEDBACK_STATES } from '../adminSearch'
import { STATE_NAMES, TOPIC_NAMES } from '../labels'
import type { AdminSearch } from '../adminSearch'
import type { CountryOption } from '../feedbackView'

const SELECT =
  'border-input bg-card focus-visible:ring-ring/50 focus-visible:border-ring h-9 w-full rounded-md border px-2.5 text-sm outline-none focus-visible:ring-[3px]'

/** Topic, country and state of the owner's list; each change applies at once. */
export function FeedbackFilters(props: {
  filter: AdminSearch
  countries: readonly CountryOption[]
  onChange: (patch: Partial<AdminSearch>) => void
}) {
  const id = useId()
  const { filter } = props
  return (
    <fieldset className="grid gap-3 sm:flex sm:flex-wrap sm:items-end">
      <legend className="sr-only">{m.admin_filters()}</legend>
      <div className="flex flex-col gap-1.5 sm:w-72">
        <Label htmlFor={`${id}-topic`}>{m.admin_filter_topic()}</Label>
        <select
          id={`${id}-topic`}
          className={SELECT}
          value={filter.topic ?? ''}
          onChange={(event) =>
            props.onChange({
              topic: FEEDBACK_TOPICS.find(
                (topic) => topic === event.currentTarget.value,
              ),
            })
          }
        >
          <option value="">{m.admin_filter_topic_all()}</option>
          {FEEDBACK_TOPICS.map((topic) => (
            <option key={topic} value={topic}>
              {TOPIC_NAMES[topic]()}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-1.5 sm:w-48">
        <Label htmlFor={`${id}-country`}>{m.admin_filter_country()}</Label>
        <select
          id={`${id}-country`}
          className={SELECT}
          value={filter.country ?? ''}
          onChange={(event) =>
            props.onChange({ country: event.currentTarget.value || undefined })
          }
        >
          <option value="">{m.admin_filter_country_all()}</option>
          {props.countries.map((country) => (
            <option key={country.code} value={country.code}>
              {m.admin_filter_country_option({
                name: country.name,
                count: country.count,
              })}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-1.5 sm:w-36">
        <Label htmlFor={`${id}-state`}>{m.admin_filter_state()}</Label>
        <select
          id={`${id}-state`}
          className={SELECT}
          value={filter.state}
          onChange={(event) =>
            props.onChange({
              state:
                FEEDBACK_STATES.find(
                  (state) => state === event.currentTarget.value,
                ) ?? 'new',
            })
          }
        >
          {FEEDBACK_STATES.map((state) => (
            <option key={state} value={state}>
              {STATE_NAMES[state]()}
            </option>
          ))}
        </select>
      </div>
    </fieldset>
  )
}
