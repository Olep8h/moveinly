import { Link, createFileRoute } from '@tanstack/react-router'

import { Button } from '#/components/ui/button'
import { LocaleSwitcher } from '#/components/layout/LocaleSwitcher'
import { m } from '#/paraglide/messages'

export const Route = createFileRoute('/')({ component: Home })

function Home() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-3xl flex-col px-6">
      <header className="flex items-center justify-between py-5">
        <span className="text-lg font-semibold tracking-tight">
          {m.app_name()}
        </span>
        <LocaleSwitcher />
      </header>
      <main className="flex flex-1 flex-col justify-center gap-4 pb-24">
        <h1 className="text-4xl font-semibold tracking-tight text-balance">
          {m.home_title()}
        </h1>
        <p className="text-muted-foreground text-lg text-pretty">
          {m.home_subtitle()}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button asChild>
            <Link to="/editor">{m.home_open_editor()}</Link>
          </Button>
          <Button asChild variant="secondary">
            <Link to="/projects">{m.home_my_projects()}</Link>
          </Button>
        </div>
      </main>
    </div>
  )
}
