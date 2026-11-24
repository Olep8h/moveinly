import { Link, createFileRoute } from '@tanstack/react-router'
import { Armchair, FileImage, Ruler } from 'lucide-react'

import { Button } from '#/components/ui/button'
import { LocaleSwitcher } from '#/components/layout/LocaleSwitcher'
import { m } from '#/paraglide/messages'

export const Route = createFileRoute('/')({ component: Home })

const STEPS = [
  { icon: FileImage, title: m.home_step1_title, text: m.home_step1_text },
  { icon: Armchair, title: m.home_step2_title, text: m.home_step2_text },
  { icon: Ruler, title: m.home_step3_title, text: m.home_step3_text },
]

function Home() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-5xl flex-col px-6">
      <header className="flex items-center justify-between py-5">
        <span className="text-lg font-semibold tracking-tight">
          {m.app_name()}
        </span>
        <LocaleSwitcher />
      </header>

      <main className="flex flex-1 flex-col gap-16 pt-16 pb-24 sm:pt-24">
        <section className="flex max-w-3xl flex-col gap-5">
          <h1 className="text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
            {m.home_title()}
          </h1>
          <p className="text-muted-foreground text-lg text-pretty">
            {m.home_subtitle()}
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <Button asChild size="lg">
              <Link to="/editor">{m.home_open_editor()}</Link>
            </Button>
            <Button asChild size="lg" variant="secondary">
              <Link to="/projects">{m.home_my_projects()}</Link>
            </Button>
          </div>
          <p className="text-muted-foreground text-sm">{m.home_note()}</p>
        </section>

        <section aria-labelledby="home-steps-title">
          <h2 id="home-steps-title" className="sr-only">
            {m.home_steps_title()}
          </h2>
          <ol className="grid gap-4 sm:grid-cols-3">
            {STEPS.map(({ icon: Icon, title, text }, index) => (
              <li
                key={index}
                className="bg-card flex flex-col gap-2 rounded-xl border p-6"
              >
                <Icon className="text-primary mb-1 size-5" aria-hidden="true" />
                <h3 className="font-semibold">
                  <span className="text-muted-foreground mr-1.5 tabular-nums">
                    {index + 1}.
                  </span>
                  {title()}
                </h3>
                <p className="text-muted-foreground text-sm text-pretty">
                  {text()}
                </p>
              </li>
            ))}
          </ol>
          <p className="text-muted-foreground mt-6 text-sm">
            {m.home_style_question()}{' '}
            <Link
              to="/style"
              className="text-primary focus-visible:ring-ring rounded-sm font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-2"
            >
              {m.home_style_link()}
            </Link>
          </p>
        </section>
      </main>
    </div>
  )
}
