import { Fragment } from 'react'
import { getLocale } from '#/paraglide/runtime'
import { m } from '#/paraglide/messages'
import { languageName, screenSizeOf } from '../feedbackView'
import { screenshotHref } from '../remote'
import type { ReactNode } from 'react'
import type { AdminFeedback } from '../remote'

/** What was sent with a message, on one quiet line: shops, page, language, window, build, screenshot. */
export function FeedbackDetails(props: { row: AdminFeedback }) {
  const { row } = props
  const parts: Array<{ key: string; node: ReactNode }> = [
    ...(row.shops
      ? [{ key: 'shops', node: m.admin_details_shops({ shops: row.shops }) }]
      : []),
    { key: 'page', node: <span className="break-all">{row.page}</span> },
    { key: 'locale', node: languageName(row.locale, getLocale()) },
    { key: 'screen', node: screenSizeOf(row) },
    { key: 'build', node: m.admin_details_build({ build: row.build }) },
    ...(row.hasScreenshot
      ? [
          {
            key: 'screenshot',
            node: (
              <a
                href={screenshotHref(row.id)}
                target="_blank"
                rel="noopener"
                className="text-primary focus-visible:ring-ring rounded-sm underline underline-offset-2 outline-none hover:decoration-2 focus-visible:ring-2"
              >
                {m.admin_details_screenshot()}
              </a>
            ),
          },
        ]
      : []),
  ]
  return (
    <p className="text-muted-foreground mt-1 text-xs leading-5">
      <span className="sr-only">{m.admin_sent_with_it()}: </span>
      {parts.map((part, index) => (
        <Fragment key={part.key}>
          {index > 0 && <span aria-hidden="true"> · </span>}
          {part.node}
        </Fragment>
      ))}
    </p>
  )
}
