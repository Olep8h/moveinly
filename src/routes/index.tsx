import { createFileRoute } from '@tanstack/react-router'

import { LegalLinks } from '#/components/layout/LegalLinks'
import { LocaleSwitcher } from '#/components/layout/LocaleSwitcher'
import { HomeStepper } from '#/features/home/HomeStepper'
import { m } from '#/paraglide/messages'

// Prerendered (`vite.config.ts`): nothing on this page may depend on the session or the browser.
export const Route = createFileRoute('/')({ component: Home })

function Home() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-[1180px] flex-col px-6">
      <header className="flex items-center justify-between py-5">
        <span className="text-lg font-semibold tracking-tight">
          {m.app_name()}
        </span>
        <LocaleSwitcher />
      </header>
      <HomeStepper />
      <LegalLinks />
    </div>
  )
}
