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
  minPressSeconds,
  eyeView,
  glideMs,
  poseOf,
  walkKeyOf,
} from './walkCamera'
import { limitsOf } from './walkLimits'
import { shiftView, stepView, tiltView, turnView, wheelLook } from './walkMoves'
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
  /** The way the walker looks on the plan, degrees clockwise from +x (the plan's Y grows down). */
  heading: number | null
}

/** Under reduced motion a held key takes a step this often at most, milliseconds. */
const REPEAT_STEP_MS = 200
/** The status follows a swipe or a wheel this long after its last event, milliseconds. */
const WHEEL_QUIET_MS = 150

const NO_STATUS: WalkStatus = {
  room: null,
  stop: null,
  position: null,
  heading: null,
}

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
  /** Seconds each held key has acted, and the keys let go before their step was made (`walkPresses`). */
  const pressDone = useRef(new Map<WalkKey, number>())
  const early = useRef(new Set<WalkKey>())
  /** When each held key went down (`performance.now()`): it walks only from then (`walkFrame`). */
  const pressedAt = useRef(new Map<WalkKey, number>())
  /** Under reduced motion: when the last step was taken (a held key repeats one every 200 ms). */
  const lastStepAt = useRef(-Infinity)
  const wheelQuiet = useRef<ReturnType<typeof setTimeout> | null>(null)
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
    const { position, heading } = poseOf(view)
    const room = roomAtPoint(plan, position)
    setStatus({ room, stop, position, heading: degreesOf(heading) })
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
    pressDone.current.clear()
    early.current.clear()
    pressedAt.current.clear()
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

  /** One key press under reduced motion: a step of 250 mm, or a turn of 10°. */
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
    // While Command is down macOS sends no key-up for a letter: a held key would walk on for ever.
    if (event.key === 'Meta') {
      releaseKeys()
      return false
    }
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
      // A step per press; a held key repeats one at walking pace, not at the keyboard's rate.
      const now = performance.now()
      if (!event.repeat || now - lastStepAt.current >= REPEAT_STEP_MS) {
        lastStepAt.current = now
        stepOnce(key)
      }
    } else if (!event.repeat || !heldKeys.current.has(key)) {
      // A tap on a key whose last tap is still making its step adds a step to what is left.
      const left = early.current.has(key)
        ? (pressDone.current.get(key) ?? 0) - minPressSeconds(key)
        : 0
      pressDone.current.set(key, left)
      early.current.delete(key)
      if (!heldKeys.current.has(key))
        pressedAt.current.set(key, performance.now())
      heldKeys.current.add(key)
      invalidateRef.current?.()
    }
    return true
  }

  const onKeyUp = (event: KeyboardEvent<HTMLDivElement>) => {
    const key = walkKeyOf(event.key)
    if (!key || !heldKeys.current.has(key)) return
    // A quick tap walks on until it has made its step.
    if ((pressDone.current.get(key) ?? 0) < minPressSeconds(key) - 1e-9) {
      early.current.add(key)
      return
    }
    letGo(key)
  }

  const letGo = (key: WalkKey) => {
    heldKeys.current.delete(key)
    pressDone.current.delete(key)
    early.current.delete(key)
    pressedAt.current.delete(key)
    const view = currentView()
    if (view && heldKeys.current.size === 0) noteAt(view, null)
  }

  /** Held keys were let go elsewhere (the focus left the view): stop walking. */
  const releaseKeys = () => {
    if (heldKeys.current.size === 0) return
    heldKeys.current.clear()
    pressDone.current.clear()
    early.current.clear()
    pressedAt.current.clear()
    const view = currentView()
    if (view) noteAt(view, null)
  }

  /** A trackpad swipe or a mouse wheel while walking turns and tilts the head. */
  const onWheel = (event: WheelEvent) => {
    if (modeRef.current !== 'walking') return
    // Taken by the walk: a sideways swipe would otherwise go back a page, a pinch zoom the page.
    event.preventDefault()
    const view = currentView()
    if (!view || event.ctrlKey) return
    const { turn, tilt } = wheelLook(event)
    const next = tiltView(turnView(view, turn), tilt)
    place(next, 'walking')
    // A swipe sends dozens of events a second: the status (and a re-render) once it goes quiet.
    if (wheelQuiet.current) clearTimeout(wheelQuiet.current)
    const stop = status.stop
    wheelQuiet.current = setTimeout(() => {
      wheelQuiet.current = null
      const now = currentView()
      if (now && modeRef.current === 'walking') noteAt(now, stop)
    }, WHEEL_QUIET_MS)
  }

  /** A drag to look around has ended: note the way one looks now. */
  const onLooked = () => {
    const view = currentView()
    if (view && modeRef.current === 'walking') noteAt(view, status.stop)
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
    /** Where a walk goes in, before the status knows where the walker is. */
    startPosition: start?.position ?? null,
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
    onLooked,
    onWheel,
    pressDone,
    early,
    pressedAt,
    letGo,
    wantsMotion,
  }
}

export type Walk = ReturnType<typeof useWalk>

function degreesOf(heading: Point): number {
  const degrees = (Math.atan2(heading.y, heading.x) * 180) / Math.PI
  return Math.round((degrees + 360) % 360) % 360
}
