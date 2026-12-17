import { useId } from 'react'
import { SofaRoom } from '#/features/home/play/SofaRoom'
import { SOFA_DEMO_END } from '#/features/home/play/sofaDemo'
import { useSofaPlay } from '#/features/home/play/useSofaPlay'
import type { Ref } from 'react'

/** "Zkuste to na pohovce": the home page's sofa, with no demo before it and no account. */
export function TrySofa(props: { ref?: Ref<HTMLElement> }) {
  const play = useSofaPlay(SOFA_DEMO_END)
  const id = useId()
  return (
    <section
      ref={props.ref}
      aria-labelledby={id}
      className="bg-card flex flex-col gap-4 rounded-xl border p-5"
    >
      <h2 id={id} className="text-xl font-semibold tracking-tight text-balance">
        Zkuste to na pohovce
      </h2>
      <p>
        Pohovka je široká 200&nbsp;cm. Přetáhněte ji po místnosti, nebo ji
        posuňte šipkami.
      </p>
      <div data-stage-picture className="home-art">
        <SofaRoom play={play} />
      </div>
    </section>
  )
}
