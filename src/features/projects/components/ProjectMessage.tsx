import { Link } from '@tanstack/react-router'
import { ErrorState } from '#/components/states/ErrorState'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'
import type { ReactNode } from 'react'

/**
 * A full-page note instead of the editor: why the project cannot be shown, "Try again" when that
 * can help, and the way back to the projects.
 */
export function ProjectMessage(props: {
  title?: string
  text: string
  onRetry?: () => void
  children?: ReactNode
}) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-3 px-6 text-center">
      {props.title && (
        <h1 className="text-2xl font-semibold tracking-tight">{props.title}</h1>
      )}
      <ErrorState message={props.text} onRetry={props.onRetry} align="center">
        {props.children}
        <Button
          asChild
          variant={props.onRetry ? 'ghost' : 'secondary'}
          size="sm"
        >
          <Link to="/projects">{m.projects_back()}</Link>
        </Button>
      </ErrorState>
    </main>
  )
}
