import { m } from '#/paraglide/messages'

/** What the server sends, and the browser shows, until the projects stored in the browser can be read. */
export function PageLoading() {
  return (
    <main className="flex min-h-dvh items-center justify-center px-6">
      <p role="status" className="text-muted-foreground">
        {m.projects_loading()}
      </p>
    </main>
  )
}
