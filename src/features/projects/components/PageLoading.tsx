import { LoadingState } from '#/components/states/LoadingState'
import type { ReactNode } from 'react'

/**
 * What the server sends, and the browser shows, until the page's own screen runs: the page's
 * skeleton when given (`children`), else a calm ground that says to screen readers it is loading.
 */
export function PageLoading(props: { children?: ReactNode }) {
  return <main className="min-h-dvh">{props.children ?? <LoadingState />}</main>
}
