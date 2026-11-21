import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { planScene } from '#/domain'
import { m } from '#/paraglide/messages'
import { Model } from './Model'
import { ViewerControls } from './ViewerControls'
import { framing } from './geometry'
import { viewerTheme } from './theme'
import { useCameraControls } from './useCameraControls'
import { hasWebGL } from './webgl'
import type { PlanDocument } from '#/domain'

/** With the walls lowered, the building is cut at this height (millimetres): furniture stays in full view. */
const LOW_WALL_HEIGHT = 1000
/** The camera never goes under the floor, and stays a little above looking flat along it. */
const MAX_POLAR_ANGLE = Math.PI / 2 - 0.05

/**
 * The plan as a model to look at: turn it, zoom, look from above. Nothing can be changed here.
 * Browser only, and heavy (it brings in three.js): load it lazily.
 */
export default function PlanView3D({ plan }: { plan: PlanDocument }) {
  const scene = useMemo(() => planScene(plan), [plan])
  const containerRef = useRef<HTMLDivElement>(null)
  // The view appears because the user asked for it: give it the keyboard, so the arrows turn the model.
  useEffect(() => {
    containerRef.current?.focus({ preventScroll: true })
  }, [])
  const [isSupported] = useState(hasWebGL)
  const [areWallsLow, setAreWallsLow] = useState(false)
  const frame = useMemo(
    () => (scene.bounds ? framing(scene.bounds) : null),
    [scene.bounds],
  )
  const camera = useCameraControls(frame)

  if (!isSupported || !frame) {
    return (
      <p
        role={isSupported ? 'status' : 'alert'}
        className="text-muted-foreground absolute inset-0 flex items-center justify-center px-6 text-center text-pretty"
      >
        {isSupported ? m.view3d_empty() : m.view3d_unavailable()}
      </p>
    )
  }

  return (
    <>
      <div
        ref={containerRef}
        role="application"
        aria-label={m.view3d_label()}
        aria-describedby="view3d-help"
        tabIndex={0}
        data-testid="view3d"
        className="focus-visible:ring-ring absolute inset-0 outline-none focus-visible:ring-2 focus-visible:ring-inset"
        style={{ background: viewerTheme.background }}
        onKeyDown={camera.onKeyDown}
      >
        <p id="view3d-help" className="sr-only">
          {m.view3d_help()}
        </p>
        <Canvas
          // Drawn again only when something moves: no work while the model is just looked at.
          frameloop="demand"
          // No tone mapping: furniture keeps the colours it has on the plan, and white floors stay white.
          flat
          dpr={[1, 2]}
          camera={{
            fov: 45,
            near: 0.05,
            // Far enough for the whole model from as far out as the controls let the camera go.
            far: frame.size * 12 + 100,
            position: frame.position.toArray(),
          }}
        >
          {/* Mostly even light, with enough from one side to tell the faces of a block apart. */}
          <ambientLight intensity={2.4} />
          <directionalLight position={[6, 12, 8]} intensity={1.2} />
          <directionalLight position={[-8, 6, -6]} intensity={0.3} />
          <Model
            scene={scene}
            wallLimit={areWallsLow ? LOW_WALL_HEIGHT : Infinity}
          />
          <OrbitControls
            ref={camera.controlsRef}
            makeDefault
            target={frame.target.toArray()}
            maxPolarAngle={MAX_POLAR_ANGLE}
            minDistance={1}
            maxDistance={frame.size * 4 + 10}
          />
        </Canvas>
      </div>

      <ViewerControls
        camera={camera}
        areWallsLow={areWallsLow}
        onToggleWalls={() => setAreWallsLow((isLow) => !isLow)}
      />

      {/* Only where there is room for it beside the controls. */}
      <p className="bg-card text-muted-foreground pointer-events-none absolute bottom-4 left-1/2 hidden max-w-[min(36rem,calc(100%-44rem))] -translate-x-1/2 rounded-2xl border px-4 py-1.5 text-center text-sm text-pretty shadow-sm xl:block">
        {m.view3d_hint()}
      </p>
    </>
  )
}
