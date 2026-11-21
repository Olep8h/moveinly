import { Link } from '@tanstack/react-router'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'
import type { ReactNode } from 'react'

/** A full-page note instead of the editor: loading, or why the project cannot be shown. */
export function ProjectMessage(props: {
  title?: string
  text: string
  isProblem?: boolean
  children?: ReactNode
}) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-3 px-6 text-center">
      {props.title && (
        <h1 className="text-2xl font-semibold tracking-tight">{props.title}</h1>
      )}
      <p
        role={props.isProblem ? 'alert' : 'status'}
        className="text-muted-foreground text-pretty"
      >
        {props.text}
      </p>
      {props.isProblem && (
        <div className="mt-2 flex flex-wrap justify-center gap-2">
          {props.children}
          <Button asChild variant="secondary">
            <Link to="/projects">{m.projects_back()}</Link>
          </Button>
        </div>
      )}
    </main>
  )
}
