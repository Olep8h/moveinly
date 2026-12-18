import { Link } from '@tanstack/react-router'
import { useId } from 'react'
import { Button } from '#/components/ui/button'
import { QuizPhoto } from '#/features/taste/components/QuizPhoto'
import { QuizPhotoDialog } from '#/features/taste/components/QuizPhotoDialog'
import {
  firstRoundPhotoIds,
  firstRoundSearch,
} from '#/features/taste/firstRound'
import { useStyleTrial } from '../useStyleTrial'
import type { Ref } from 'react'

/**
 * "Začněte stylem": the quiz's first round on the page (owner, 2026-12-18: trial A). "Pokračovat"
 * carries the picks to `/cs/style` in its address, without an account; with none picked it opens the
 * quiz from its start (also without scripts). The photos stand in the quiz's own order: a
 * prerendered page cannot shuffle them.
 */
export function TryStyle(props: { ref?: Ref<HTMLElement> }) {
  const trial = useStyleTrial()
  const id = useId()
  return (
    <section
      ref={props.ref}
      aria-labelledby={id}
      className="bg-card flex flex-col gap-4 rounded-xl border p-5"
    >
      <h2 id={id} className="text-xl font-semibold tracking-tight text-balance">
        Začněte stylem
      </h2>
      <fieldset className="flex flex-col gap-4">
        <legend className="mb-1">
          Vyberte jeden nebo dva pokoje, které se vám líbí. Je to první kolo
          kvízu stylu, bez účtu.
        </legend>
        <div className="grid grid-cols-2 gap-3 sm:gap-4">
          {firstRoundPhotoIds().map((photoId) => (
            <QuizPhoto
              key={photoId}
              photoId={photoId}
              isPicked={trial.picks.includes(photoId)}
              onToggle={() => trial.toggle(photoId)}
              onZoom={(from) => trial.showLarger(photoId, from)}
            />
          ))}
        </div>
      </fieldset>
      <QuizPhotoDialog
        photoId={trial.zoom?.id ?? null}
        isPicked={trial.zoom !== null && trial.picks.includes(trial.zoom.id)}
        isOneOf={false}
        onToggle={() => {
          if (trial.zoom !== null) trial.toggle(trial.zoom.id)
        }}
        returnFocusTo={trial.zoom?.from ?? null}
        onClose={trial.closeLarger}
      />
      <p aria-live="polite" className="text-muted-foreground min-h-5 text-sm">
        {trial.isRefused ? 'Vyberte nejvýš dva pokoje.' : ''}
      </p>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Button asChild>
          <Link to="/style" search={firstRoundSearch(trial.picks)}>
            Pokračovat
          </Link>
        </Button>
        <span className="text-muted-foreground text-sm">
          Pak dalších osm kol, barvy a&nbsp;materiály.
        </span>
      </div>
    </section>
  )
}
