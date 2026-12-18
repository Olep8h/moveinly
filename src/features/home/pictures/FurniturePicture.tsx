import { m } from '#/paraglide/messages'
import { DemoHandover } from '../demo/DemoHandover'
import { useStepDemo } from '../demo/useStepDemo'
import { SofaRoom } from '../play/SofaRoom'
import { SOFA_DEMO_END, SOFA_DEMO_MS, sofaDemoAt } from '../play/sofaDemo'
import { useSofaPlay } from '../play/useSofaPlay'

/**
 * Step 4 (H2): a sofa of a known width on a small plan, and whether it fits where it stands, by the
 * editor's own rules (`sofaPlay.ts`). Opened, the step first shows it once (`sofaDemo.ts`, 4.5 s):
 * the sofa fits, blocks the door, fits again; then "Your turn" and "Replay", and the sofa can be
 * dragged or moved with the arrow keys. A click or a key ends the demo where it is; under reduced
 * motion there is none, and the sofa waits where the demo would leave it.
 */
export function FurniturePicture() {
  const play = useSofaPlay(SOFA_DEMO_END)
  const demo = useStepDemo('furniture', SOFA_DEMO_MS, (atMs) =>
    play.place(sofaDemoAt(atMs).sofa),
  )
  return (
    <div className="flex h-full w-full flex-col">
      <SofaRoom
        play={play}
        frame={demo.isPlaying ? sofaDemoAt(demo.elapsed) : null}
      />
      <DemoHandover
        text={m.home_play_your_turn()}
        isPlaying={demo.isPlaying}
        canReplay={demo.canReplay}
        onReplay={demo.replay}
      />
    </div>
  )
}
