import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { Daylight } from './Daylight'
import { FloorShadows } from './FloorShadows'
import { Lighting } from './Lighting'
import { MODEL_FOV } from './walk/walkFov'
import { useWalkWheel } from './walk/useWalkWheel'
import { showsDaylight } from './walk/walkLimits'
import { daylightPatches, itemShadows, planScene, roomLights } from '#/domain'
import { PANEL_FLAGS } from '#/features/editor/components/visitFlags'
import { useVisitFlag } from '#/features/editor/components/useVisitFlag'
import { m } from '#/paraglide/messages'
import { CameraSwing } from './CameraSwing'
import { Model } from './Model'
import { ViewerControls } from './ViewerControls'
import { topView, withinReach } from './cameraPath'
import { framing } from './geometry'
import { registerModelExit } from './modelExit'
import { viewerTheme } from './theme'
import { takesFocusOnArrival } from './arrivalFocus'
import { useCameraControls } from './useCameraControls'
import { hasWebGL } from './webgl'
import { WalkControls } from './walk/WalkControls'
import { WalkMotion } from './walk/WalkMotion'
import { WalkStatusLine } from './walk/WalkStatusLine'
import { WalkTouchHint } from './walk/WalkTouchHint'
import { useWalk } from './walk/useWalk'
import type { Swing } from './CameraSwing'
import type { CameraView } from './cameraPath'
import type { PlanDocument, Point, Viewport } from '#/domain'

/** What the canvas showed when the model was opened: the 3D view starts from it (A2). */
export interface PlanViewOnCanvas {
  viewport: Viewport
  canvas: { width: number; height: number }
}

/** With the walls lowered, the building is cut at this height (millimetres): furniture stays in full view. */
const LOW_WALL_HEIGHT = 1000
/** The camera never goes under the floor, and stays a little above looking flat along it. */
const MAX_POLAR_ANGLE = Math.PI / 2 - 0.05
const FOV = MODEL_FOV
const MIN_DISTANCE = 1

const wantsMotion = () =>
  !window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * The plan as a model to look at: turn it, zoom, look from above. Nothing can be changed here.
 * Browser only, and heavy (it brings in three.js): load it lazily.
 */
export default function PlanView3D({
  plan,
  planView = null,
  focusedBefore = null,
}: {
  plan: PlanDocument
  /** The canvas's view: the camera swings from it when the model opens and back to it when it closes. */
  planView?: PlanViewOnCanvas | null
  /** What had the keyboard focus when the view was asked for. */
  focusedBefore?: Element | null
}) {
  const scene = useMemo(() => planScene(plan), [plan])
  const lights = useMemo(() => roomLights(plan), [plan])
  const daylight = useMemo(() => daylightPatches(plan), [plan])
  const shadows = useMemo(() => itemShadows(plan), [plan])
  const containerRef = useRef<HTMLDivElement>(null)
  // The view appears because the user asked for it: give it the keyboard, so the arrows turn the
  // model, unless the user has gone on to something else while it was loading.
  useEffect(() => {
    if (takesFocusOnArrival(focusedBefore, document.activeElement))
      containerRef.current?.focus({ preventScroll: true })
  }, [focusedBefore])
  const [isSupported] = useState(hasWebGL)
  const [areWallsLow, setAreWallsLow] = useState(false)
  // The view's shape when it opens: the plan's canvas had the same box (else the window's).
  const [aspect] = useState(() =>
    planView
      ? planView.canvas.width / Math.max(1, planView.canvas.height)
      : window.innerWidth / Math.max(1, window.innerHeight),
  )
  const frame = useMemo(
    () =>
      scene.bounds ? framing(scene.bounds, { aspect, fovDegrees: FOV }) : null,
    [scene.bounds, aspect],
  )
  const camera = useCameraControls(frame)
  const maxDistance = frame ? frame.size * 4 + 10 : 0
  // A2: the plan as it was on the canvas, seen from above (null when there is no plan to see).
  const fromPlan = useMemo<CameraView | null>(
    () =>
      planView && frame
        ? withinReach(
            topView(planView.viewport, planView.canvas, FOV),
            MIN_DISTANCE,
            maxDistance,
          )
        : null,
    [planView, frame, maxDistance],
  )
  const [swing, setSwing] = useState<Swing | null>(() =>
    fromPlan && frame && wantsMotion()
      ? {
          from: fromPlan,
          to: { target: frame.target, position: frame.position },
        }
      : null,
  )
  const [startAt] = useState(() => swing?.from.position ?? frame?.position)
  const modelLimits = useMemo(
    () => ({
      minDistance: MIN_DISTANCE,
      maxDistance,
      maxPolarAngle: MAX_POLAR_ANGLE,
    }),
    [maxDistance],
  )
  const walk = useWalk({
    plan,
    frame,
    controlsRef: camera.controlsRef,
    modelLimits,
    setSwing,
    wantsMotion,
  })
  const walkModeRef = walk.modeRef
  const [isHintSeen, setHintSeen] = useVisitFlag(
    PANEL_FLAGS.walkHintSeen,
    false,
  )
  useWalkWheel(containerRef, walk)
  // The swing that leads out of the model, and what to do when it ends.
  const leaving = useRef<{ swing: Swing; done: () => void } | null>(null)
  // The way back: the camera swings to the plan's view, then the plan replaces the model.
  useEffect(
    () =>
      registerModelExit((done) => {
        const controls = camera.controlsRef.current
        // From inside the flat the way to the plan is a cut: the walk's camera has no swing out.
        const isInside = walkModeRef.current !== 'model'
        if (!controls || !fromPlan || !wantsMotion() || isInside) {
          done()
          return
        }
        const out: Swing = {
          from: {
            target: controls.target.clone(),
            position: controls.object.position.clone(),
          },
          to: fromPlan,
        }
        leaving.current = { swing: out, done }
        setSwing(out)
      }),
    [camera.controlsRef, fromPlan, walkModeRef],
  )
  // Only the way out lets the plan come back: the way in, cut short by the key that leaves, does not.
  const onSwingEnd = (ended: Swing) => {
    setSwing((current) => (current === ended ? null : current))
    walk.onSwingEnd(ended)
    if (leaving.current?.swing !== ended) return
    leaving.current.done()
    leaving.current = null
  }

  // A tap that walked somewhere has shown how: the touch hint need not be read any more.
  const walkTo = (point: Point) => {
    if (!isHintSeen) setHintSeen(true)
    walk.goToPoint(point)
  }

  /** An action whose button goes away: the focus stays in the view, so the keys go on working. */
  const inside =
    <TArgs extends unknown[]>(action: (...args: TArgs) => void) =>
    (...args: TArgs) => {
      action(...args)
      containerRef.current?.focus({ preventScroll: true })
    }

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
        data-walk-room={walk.status.room?.name}
        data-walk-x={walk.status.position && Math.round(walk.status.position.x)}
        data-walk-y={walk.status.position && Math.round(walk.status.position.y)}
        data-walk-heading={walk.status.heading ?? undefined}
        className="focus-visible:ring-ring absolute inset-0 outline-none focus-visible:ring-2 focus-visible:ring-inset"
        style={{ background: viewerTheme.background }}
        onKeyDown={(event) => {
          if (walk.mode !== 'model') walk.onKeyDown(event)
          else camera.onKeyDown(event)
        }}
        onKeyUp={walk.onKeyUp}
        onBlur={walk.releaseKeys}
      >
        <p id="view3d-help" className="sr-only">
          {walk.mode === 'model' ? m.view3d_help() : m.view3d_walk_help()}
        </p>
        <Canvas
          // Drawn again only when something moves: no work while the model is just looked at.
          frameloop="demand"
          // No tone mapping: furniture keeps the colours it has on the plan, and white floors stay white.
          flat
          dpr={[1, 2]}
          camera={{
            fov: FOV,
            near: 0.05,
            // Far enough for the whole model from as far out as the controls let the camera go.
            far: frame.size * 12 + 100,
            position: (startAt ?? frame.position).toArray(),
          }}
        >
          <Lighting
            rooms={lights}
            at={walk.status.position ?? walk.startPosition}
            isInside={walk.mode === 'entering' || walk.mode === 'walking'}
            wantsMotion={wantsMotion}
          />
          <FloorShadows shadows={shadows} />
          {showsDaylight(walk.mode) && <Daylight patches={daylight} />}
          <Model
            scene={scene}
            wallLimit={
              areWallsLow && walk.mode === 'model' ? LOW_WALL_HEIGHT : Infinity
            }
            showCeilings={walk.mode !== 'model'}
            onFloorClick={walk.isWalking ? walkTo : undefined}
          />
          <OrbitControls
            ref={camera.controlsRef}
            makeDefault
            target={frame.target.toArray()}
            {...walk.limits}
          />
          <WalkMotion walk={walk} controlsRef={camera.controlsRef} />
          <CameraSwing
            swing={swing}
            controlsRef={camera.controlsRef}
            onEnd={onSwingEnd}
          />
        </Canvas>
      </div>

      {walk.mode === 'model' ? (
        <>
          <ViewerControls
            camera={camera}
            areWallsLow={areWallsLow}
            onToggleWalls={() => setAreWallsLow((isLow) => !isLow)}
            onWalk={walk.canWalk ? inside(walk.enter) : undefined}
          />
          {/* Only where there is room for it beside the controls. */}
          <p className="bg-card text-muted-foreground pointer-events-none absolute bottom-4 left-1/2 hidden max-w-[min(36rem,calc(100%-44rem))] -translate-x-1/2 rounded-2xl border px-4 py-1.5 text-center text-sm text-pretty shadow-sm xl:block">
            {m.view3d_hint()}
          </p>
        </>
      ) : (
        <>
          {walk.isWalking && !isHintSeen && (
            <WalkTouchHint onClose={inside(() => setHintSeen(true))} />
          )}
          {walk.isWalking && (
            <WalkControls
              walk={{
                ...walk,
                leave: inside(walk.leave),
                goToRoom: inside(walk.goToRoom),
              }}
              rooms={plan.rooms}
            />
          )}
          <WalkStatusLine status={walk.status} />
        </>
      )}
    </>
  )
}
