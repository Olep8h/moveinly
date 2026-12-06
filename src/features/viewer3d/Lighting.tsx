import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { nearestLights } from '#/domain'
import { MM } from './geometry'
import type { AmbientLight, PointLight } from 'three'
import type { Point, RoomLight } from '#/domain'

/** The model's even light; inside, less of it, so the rooms' own lights give the walls some shape. */
const AMBIENT_MODEL = 2.4
const AMBIENT_WALK = 1.6
/** A room's ceiling light, candela for each square metre of the room, within limits. */
const ROOM_LIGHT_PER_M2 = 0.15
const ROOM_LIGHT_MIN = 1.5
const ROOM_LIGHT_MAX = 4
/** A warm white, like a household bulb. */
const ROOM_LIGHT_COLOR = '#ffe8c8'
/** The light changes over the glide in or out (1.2 s). */
const CHANGE_SPEED = 1 / 1.2
/**
 * Only the rooms nearest the walker are lit, by this many lights that are always there: a change in
 * the number of lights compiles every material again, and each light costs every pixel (review,
 * 2026-12-06: a real flat has 10 to 12 rooms).
 */
export const LIGHT_POOL = 4

const strengthOf = (light: RoomLight) =>
  Math.min(
    ROOM_LIGHT_MAX,
    Math.max(ROOM_LIGHT_MIN, (light.area / 1_000_000) * ROOM_LIGHT_PER_M2),
  )

/**
 * The view's light (the walk, slice 2): the model's as before; going in and walking, less ambient
 * light and the ceiling lights of the rooms nearest the walker, eased in and out.
 */
export function Lighting(props: {
  rooms: ReadonlyArray<RoomLight>
  /** Where the walker is (or goes in): its nearest rooms are lit. */
  at: Point | null
  /** Going in or walking: the rooms' lights on. */
  isInside: boolean
  wantsMotion: () => boolean
}) {
  const ambient = useRef<AmbientLight>(null)
  const pool = useRef<Array<PointLight | null>>([])
  const share = useRef(0)
  /** The strengths last applied: a new set of lit rooms is applied even when `share` holds still. */
  const applied = useRef<number[] | null>(null)
  const { rooms, at } = props
  const lit = useMemo(
    () => (at ? nearestLights(rooms, at, LIGHT_POOL) : []),
    [rooms, at],
  )
  const strengths = useMemo(
    () =>
      Array.from({ length: LIGHT_POOL }, (_, index) =>
        lit[index] ? strengthOf(lit[index]) : 0,
      ),
    [lit],
  )

  useFrame((state, delta) => {
    const target = props.isInside ? 1 : 0
    if (share.current === target && applied.current === strengths) return
    const step = props.wantsMotion() ? Math.min(delta, 0.1) * CHANGE_SPEED : 1
    share.current =
      target > share.current
        ? Math.min(target, share.current + step)
        : Math.max(target, share.current - step)
    applied.current = strengths
    if (ambient.current)
      ambient.current.intensity =
        AMBIENT_MODEL + (AMBIENT_WALK - AMBIENT_MODEL) * share.current
    pool.current.forEach((light, index) => {
      if (light) light.intensity = strengths[index] * share.current
    })
    state.invalidate()
  })

  return (
    <>
      <ambientLight ref={ambient} intensity={AMBIENT_MODEL} />
      {/* Enough from one side to tell the faces of a block apart. */}
      <directionalLight position={[6, 12, 8]} intensity={1.2} />
      <directionalLight position={[-8, 6, -6]} intensity={0.3} />
      {Array.from({ length: LIGHT_POOL }, (_, index) => {
        const light = lit.at(index)
        return (
          <pointLight
            key={index}
            ref={(element) => {
              pool.current[index] = element
            }}
            position={
              light
                ? [
                    light.position.x * MM,
                    light.height * MM,
                    light.position.y * MM,
                  ]
                : [0, -10, 0]
            }
            color={ROOM_LIGHT_COLOR}
            intensity={0}
            decay={2}
          />
        )
      })}
    </>
  )
}
