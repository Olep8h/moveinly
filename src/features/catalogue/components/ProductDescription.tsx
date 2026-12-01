import { useId } from 'react'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import { useFoldedText } from '../useFoldedText'

/** The shop's description, plain text, folded after six lines with "Show more". */
export function ProductDescription({ text }: { text: string | null }) {
  const fold = useFoldedText<HTMLParagraphElement>(text)
  const id = useId()
  const headingId = useId()
  if (text === null) return null
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-1">
      <h3 id={headingId} className="text-xs font-medium">
        {m.catalogue_description_label()}
      </h3>
      <p
        ref={fold.ref}
        id={id}
        className={cn(
          'text-muted-foreground text-sm whitespace-pre-line',
          !fold.isOpen && 'line-clamp-6',
        )}
      >
        {text}
      </p>
      {fold.canFold && (
        <button
          type="button"
          aria-expanded={fold.isOpen}
          aria-controls={id}
          onClick={fold.toggle}
          className="text-primary focus-visible:ring-ring self-start rounded-sm text-sm font-medium outline-none focus-visible:ring-2"
        >
          {fold.isOpen ? m.catalogue_show_less() : m.catalogue_show_more()}
        </button>
      )}
    </section>
  )
}
