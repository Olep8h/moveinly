import { Fragment } from 'react'
import { m } from '#/paraglide/messages'
import type { SentRow } from '../sentContext'

/** "What will be sent with it": the very values that go with the message, so nothing is hidden. */
export function WhatIsSent(props: { rows: SentRow[]; isSignedIn: boolean }) {
  const lines = [
    ...props.rows.map((row) => ({
      key: row.id,
      label: labelOf(row),
      value: valueOf(row),
    })),
    {
      key: 'screenshot',
      label: m.feedback_sent_screenshot(),
      value: m.feedback_sent_screenshot_value(),
    },
    ...(props.isSignedIn
      ? [
          {
            key: 'account',
            label: m.feedback_sent_account(),
            value: m.feedback_sent_account_value(),
          },
        ]
      : []),
  ]
  return (
    <details open className="border-t pt-3">
      <summary className="focus-visible:ring-ring w-fit cursor-pointer rounded-sm text-sm font-medium outline-none focus-visible:ring-2">
        {m.feedback_sent_summary()}
      </summary>
      <dl className="mt-3 grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)] gap-x-4 gap-y-1.5 text-sm">
        {lines.map((line) => (
          <Fragment key={line.key}>
            <dt className="text-muted-foreground">{line.label}</dt>
            <dd className="m-0 break-words">{line.value}</dd>
          </Fragment>
        ))}
      </dl>
    </details>
  )
}

function labelOf(row: SentRow): string {
  switch (row.id) {
    case 'page':
      return m.feedback_sent_page()
    case 'language':
      return m.feedback_sent_language()
    case 'screen':
      return m.feedback_sent_screen()
    case 'version':
      return m.feedback_sent_version()
  }
}

function valueOf(row: SentRow): string {
  switch (row.id) {
    case 'page':
    case 'language':
      return row.text
    case 'screen':
      return m.feedback_sent_screen_value({ size: row.size, scale: row.scale })
    case 'version':
      return row.date === null ? row.commit : `${row.commit} (${row.date})`
  }
}
