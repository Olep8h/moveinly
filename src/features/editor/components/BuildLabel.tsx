import { buildInfo } from '#/lib/build'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'

/** Which version of the app is running: for whoever reports a problem, or reviews a release. */
export function BuildLabel() {
  const { commit, time } = buildInfo()
  const date = time
    ? new Intl.DateTimeFormat(getLocale(), {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(time)
    : null
  return (
    <p data-testid="build-label" className="text-muted-foreground text-xs">
      {date
        ? m.build_label({ commit, date })
        : m.build_label_no_date({ commit })}
    </p>
  )
}
