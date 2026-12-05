import { useMemo, useRef, useState } from 'react'
import {
  roomAtPoint,
  roomEntry,
  walkStart,
  walkTowards,
  walkWorld,
} from '#/domain'
import {
  KEY_STEP,
  KEY_TURN,
  LOOK_STEP,
  WALK_SPEED,
  eyeView,
  glideMs,
  poseOf,
  walkKeyOf,
} from './walkCamera'
import { limitsOf } from './walkLimits'
import { shiftView, stepView, tiltView } from './walkMoves'
import type { CameraView } from '../cameraPath'
import type { Swing } from '../CameraSwing'
import type { Framing } from '../geometry'
import type { WalkKey } from './walkCamera'
import type { ModelLimits, WalkMode } from './walkLimits'
import type { OrbitControls } from '@react-three/drei'
import type { ComponentRef, KeyboardEvent, RefObject } from 'react'
import type { PlanDocument, Point, Room, WalkStop } from '#/domain'

type Controls = ComponentRef<typeof OrbitControls>

/** What the status line says: the room one is in, and why the last walk stopped short. */
export interface WalkStatus {
  room: Room | null
  stop: WalkStop | null
  position: Point | null
}

const NO_STATUS: WalkStatus = { room: null, stop: null, position: null }

/**
 * The walk through the flat (slice 1 of docs/superpowers/specs/2026-12-05-walkthrough-design.md):
 * going in at the entrance and out again, keys, a click on the floor, the room list, the status.
 * The camera stays the orbit controls': walking keeps what they look at 10 mm ahead of the eye.
 */
export function useWalk(args: {
  plan: PlanDocument
  frame: Framing | null
  controlsRef: RefObject<Controls | null>
  modelLimits: ModelLimits
  setSwing: (swing: Swing) => void
  wantsMotion: () => boolean
}) {
  const { plan, frame, controlsRef, modelLimits, setSwing, wantsMotion } = args
  const world = useMemo(() => walkWorld(plan), [plan])
  const start = useMemo(() => walkStart(plan, world), [plan, world])
  const [mode, setModeState] = useState<WalkMode>('model')
  const modeRef = useRef<WalkMode>('model')
  const [status, setStatus] = useState<WalkStatus>(NO_STATUS)
  /** The canvas has mounted its controls (WebKit takes a moment after the view): no walk before. */
  const [isReady, setReady] = useState(false)
  const heldKeys = useRef(new Set<WalkKey>())
  /** The 3D canvas's `invalidate`, set by `WalkMotion`: held keys need frames drawn. */
  const invalidateRef = useRef<(() => void) | null>(null)
  /** Why the glide under way stops where it does. */
  const glideStop = useRef<WalkStop | null>(null)

  const setMode = (next: WalkMode) => {
    modeRef.current = next
    setModeState(next)
  }

  const currentView = (): CameraView | null => {
    const controls = controlsRef.current
    return controls
      ? {
          target: controls.target.clone(),
          position: controls.object.position.clone(),
        }
      : null
  }

  /** Puts the camera at `view` at once, with the controls' limits of `as` (they would clamp it otherwise). */
  const place = (view: CameraView, as: WalkMode) => {
    const controls = controlsRef.current
    if (!controls) return
    Object.assign(controls, limitsOf(as, modelLimits))
    controls.target.copy(view.target)
    controls.object.position.copy(view.position)
    controls.update()
    invalidateRef.current?.()
  }

  /** Notes where the walker is now (the room changes only when it is another one). */
  const noteAt = (view: CameraView, stop: WalkStop | null) => {
    const { position } = poseOf(view)
    const room = roomAtPoint(plan, position)
    setStatus({ room, stop, position })
  }

  const glide = (to: CameraView, ms: number, stop: WalkStop | null) => {
    const from = currentView()
    if (!from) return
    if (!wantsMotion()) {
      place(to, 'walking')
      noteAt(to, stop)
      return
    }
    glideStop.current = stop
    setSwing({ from, to, durationMs: ms })
  }

  const enter = () => {
    const from = currentView()
    if (!start || !from || modeRef.current !== 'model') return
    const to = eyeView(start)
    if (!wantsMotion()) {
      setMode('walking')
      place(to, 'walking')
      noteAt(to, null)
      return
    }
    setMode('entering')
    Object.assign(controlsRef.current ?? {}, limitsOf('entering', modelLimits))
    glideStop.current = null
    setSwing({ from, to, durationMs: 1200 })
  }

  const leave = () => {
    const from = currentView()
    if (!frame || !from || modeRef.current !== 'walking') return
    heldKeys.current.clear()
    setStatus(NO_STATUS)
    const to = {
      target: frame.target.clone(),
      position: frame.position.clone(),
    }
    if (!wantsMotion()) {
      setMode('model')
      place(to, 'model')
      return
    }
    setMode('leaving')
    Object.assign(controlsRef.current ?? {}, limitsOf('leaving', modelLimits))
    setSwing({ from, to, durationMs: 1200 })
  }

  /** A swing the view ran has ended: the walk goes on from where it ended. */
  const onSwingEnd = (swing: Swing) => {
    const now = modeRef.current
    if (now === 'entering') {
      setMode('walking')
      place(swing.to, 'walking')
    } else if (now === 'leaving') {
      setMode('model')
      place(swing.to, 'model')
      return
    }
    if (modeRef.current === 'walking') noteAt(swing.to, glideStop.current)
    glideStop.current = null
  }

  /** A click or a tap on the floor: walk straight there, as far as one can. */
  const goToPoint = (point: Point) => {
    const view = currentView()
    if (!view || modeRef.current !== 'walking') return
    const from = poseOf(view).position
    const { end, stop } = walkTowards(world, from, point)
    const delta = { x: end.x - from.x, y: end.y - from.y }
    glide(shiftView(view, delta), glideMs(from, end), stop)
  }

  /** The room list: come into the room through its door nearest. */
  const goToRoom = (roomId: string) => {
    const view = currentView()
    if (!view || modeRef.current !== 'walking') return
    const from = poseOf(view).position
    const pose = roomEntry(plan, world, roomId, from)
    if (pose) glide(eyeView(pose), glideMs(from, pose.position), null)
  }

  /** One key press under reduced motion: a step of 500 mm, or a turn of 15°. */
  const stepOnce = (key: WalkKey) => {
    const view = currentView()
    if (!view) return
    const keys = new Set([key])
    const seconds =
      key === 'turnLeft' || key === 'turnRight'
        ? KEY_TURN / (Math.PI / 2)
        : KEY_STEP / WALK_SPEED
    const next = stepView(view, world, keys, seconds)
    place(next, 'walking')
    noteAt(next, null)
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): boolean => {
    if (modeRef.current !== 'walking') return false
    if (event.target !== event.currentTarget) return false
    if (event.ctrlKey || event.metaKey || event.altKey) return false
    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      leave()
      return true
    }
    const key = walkKeyOf(event.key)
    if (!key) return false
    event.preventDefault()
    if (key === 'lookUp' || key === 'lookDown') {
      const view = currentView()
      if (view)
        place(
          tiltView(view, key === 'lookUp' ? LOOK_STEP : -LOOK_STEP),
          'walking',
        )
    } else if (!wantsMotion()) {
      // A step per press: a held key's repeats would race through the flat.
      if (!event.repeat) stepOnce(key)
    } else {
      heldKeys.current.add(key)
      invalidateRef.current?.()
    }
    return true
  }

  const onKeyUp = (event: KeyboardEvent<HTMLDivElement>) => {
    const key = walkKeyOf(event.key)
    if (!key || !heldKeys.current.delete(key)) return
    const view = currentView()
    if (view && heldKeys.current.size === 0) noteAt(view, null)
  }

  /** Held keys were let go elsewhere (the focus left the view): stop walking. */
  const releaseKeys = () => {
    if (heldKeys.current.size === 0) return
    heldKeys.current.clear()
    const view = currentView()
    if (view) noteAt(view, null)
  }

  /** `WalkMotion` moved the camera: the room is noted when it is another one. */
  const onMoved = (view: CameraView) => {
    const room = roomAtPoint(plan, poseOf(view).position)
    if (room?.id !== status.room?.id || status.stop) noteAt(view, null)
  }

  return {
    mode,
    modeRef,
    isWalking: mode === 'walking',
    canWalk: start !== null && isReady,
    /** Stable: `WalkMotion` calls it with true once the controls are mounted. */
    markReady: setReady,
    limits: limitsOf(mode, modelLimits),
    status,
    world,
    heldKeys,
    invalidateRef,
    enter,
    leave,
    goToPoint,
    goToRoom,
    onKeyDown,
    onKeyUp,
    releaseKeys,
    onSwingEnd,
    onMoved,
  }
}

export type Walk = ReturnType<typeof useWalk>
