import { useId } from 'react'
import { Link } from '@tanstack/react-router'
import { Ruler } from 'lucide-react'
import { buttonVariants } from '#/components/ui/button'
import { track } from '#/features/events/track'
import { m } from '#/paraglide/messages'
import { TemplatePicture } from './TemplatePicture'

/** "From the size of your flat": the way in that needs the least, the number in the contract. */
export function TemplateCard(props: { into: string | null }) {
  const titleId = useId()
  return (
    <section
      aria-labelledby={titleId}
      className="bg-card flex flex-col gap-4 rounded-xl border p-5"
    >
      <div className="flex items-center gap-2">
        <Ruler aria-hidden="true" className="text-muted-foreground size-5" />
        <h2 id={titleId} className="font-semibold">
          {m.template_card_title()}
        </h2>
      </div>
      <p className="text-muted-foreground text-sm text-pretty">
        {m.template_card_text()}
      </p>
      <TemplatePicture />
      <div>
        <Link
          to="/projects/new"
          search={{ start: 'size', into: props.into ?? undefined }}
          onClick={() => track('start_template')}
          className={buttonVariants({ variant: 'default' })}
        >
          {m.template_card_go()}
        </Link>
      </div>
    </section>
  )
}
