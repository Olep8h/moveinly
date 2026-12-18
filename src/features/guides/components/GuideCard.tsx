import { Disclosure } from '#/components/disclosure/Disclosure'
import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

/** One of a few things side by side: an icon, its name, one line, the rest folded under `foldLabel`. */
export function GuideCard(props: {
  icon: LucideIcon
  title: string
  line: ReactNode
  foldLabel: string
  children: ReactNode
}) {
  const Icon = props.icon
  return (
    <li className="bg-card grid grid-cols-[auto_1fr] content-start gap-x-3 rounded-xl border p-4 sm:grid-cols-1">
      <span className="bg-secondary text-secondary-foreground grid size-10 place-items-center rounded-lg sm:mb-3">
        <Icon aria-hidden="true" className="size-5" />
      </span>
      <div className="flex min-w-0 flex-col">
        <h3 className="leading-snug font-semibold">{props.title}</h3>
        <p className="text-muted-foreground text-[15px] leading-snug">
          {props.line}
        </p>
        <Disclosure
          look="inline"
          className="-mb-2"
          label={
            <>
              {props.foldLabel}
              <span className="sr-only">: {props.title}</span>
            </>
          }
        >
          <p className="pb-2 text-[15px]">{props.children}</p>
        </Disclosure>
      </div>
    </li>
  )
}
