import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { MM } from './geometry'
import type { AmbientLight, PointLight } from 'three'
import type { RoomLight } from '#/domain'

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

const strengthOf = (light: RoomLight) =>
  Math.min(
    ROOM_LIGHT_MAX,
    Math.max(ROOM_LIGHT_MIN, (light.area / 1_000_000) * ROOM_LIGHT_PER_M2),
  )

/**
 * The view's light (the walk, slice 2). The room lights are always there, dark outside the walk: a
 * change in the number of lights would compile every material again.
 */
export function Lighting(props: {
  rooms: ReadonlyArray<RoomLight>
  /** Going in or walking: the rooms' lights on. */
  isInside: boolean
  wantsMotion: () => boolean
}) {
  const ambient = useRef<AmbientLight>(null)
  const lights = useRef<Array<PointLight | null>>([])
  const share = useRef(0)
  const strengths = useMemo(() => props.rooms.map(strengthOf), [props.rooms])

  useFrame((state, delta) => {
    const target = props.isInside ? 1 : 0
    if (share.current === target) return
    const step = props.wantsMotion() ? Math.min(delta, 0.1) * CHANGE_SPEED : 1
    share.current =
      target > share.current
        ? Math.min(target, share.current + step)
        : Math.max(target, share.current - step)
    if (ambient.current)
      ambient.current.intensity =
        AMBIENT_MODEL + (AMBIENT_WALK - AMBIENT_MODEL) * share.current
    lights.current.forEach((light, index) => {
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
      {props.rooms.map((light, index) => (
        <pointLight
          key={light.roomId}
          ref={(element) => {
            lights.current[index] = element
          }}
          position={[
            light.position.x * MM,
            light.height * MM,
            light.position.y * MM,
          ]}
          color={ROOM_LIGHT_COLOR}
          intensity={0}
          decay={2}
        />
      ))}
    </>
  )
}
