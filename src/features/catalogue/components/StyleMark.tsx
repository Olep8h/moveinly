import { Sparkles } from 'lucide-react'
import { m } from '#/paraglide/messages'

/** "Matches your style": on a product the person's taste profile clearly lifts. */
export function StyleMark() {
  return (
    <span className="bg-secondary text-primary inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium">
      <Sparkles className="size-3" aria-hidden="true" />
      {m.catalogue_matches_style()}
    </span>
  )
}
