import { getLocale } from '#/paraglide/runtime'
import { m } from '#/paraglide/messages'
import { whenOf } from '../feedbackView'

/** When something happened, as the owner's lists write it: today, yesterday, or the date. */
export function AdminTime(props: { at: string; now: Date; id?: string }) {
  const locale = getLocale()
  const when = whenOf(props.at, props.now, locale)
  return (
    <time
      id={props.id}
      dateTime={props.at}
      title={new Date(props.at).toLocaleString(locale)}
      className="text-muted-foreground text-sm"
    >
      {when.day === 'today'
        ? m.admin_when_today({ time: when.text })
        : when.day === 'yesterday'
          ? m.admin_when_yesterday({ time: when.text })
          : when.text}
    </time>
  )
}
