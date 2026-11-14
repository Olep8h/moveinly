import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { Edges, OrbitControls } from '@react-three/drei'
import { ExtrudeGeometry, Shape, ShapeGeometry, Vector2, Vector3 } from 'three'
import {
  ArrowUpFromDot,
  FoldVertical,
  Minus,
  Plus,
  RotateCcw,
  RotateCw,
  ScanSearch,
} from 'lucide-react'
import { planScene } from '#/domain'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'
import { viewerTheme } from './theme'
import type { ComponentRef, KeyboardEvent } from 'react'
import type { BufferGeometry } from 'three'
import type { PlanDocument, PlanScene, Point, Prism } from '#/domain'

/** The model is built in metres: one plan millimetre is this many scene units. */
const MM = 0.001
/** One press of a turn button or an arrow key turns the model by this much, in radians. */
const TURN_STEP = Math.PI / 12
const ZOOM_STEP = 1.25
/** With the walls lowered, the building is cut at this height (millimetres): furniture stays in full view. */
const LOW_WALL_HEIGHT = 1000
/** The camera never goes under the floor, and stays a little above looking flat along it. */
const MAX_POLAR_ANGLE = Math.PI / 2 - 0.05

type Controls = ComponentRef<typeof OrbitControls>

/**
 * The outline of something on the plan as a shape to build geometry from.
 * The plan's Y runs down the screen; negating it here and laying the result flat (see `layFlat`)
 * puts the plan's Y on the scene's depth axis without mirroring the model.
 */
function toShape(footprint: ReadonlyArray<Point>): Shape {
  return new Shape(
    footprint.map((point) => new Vector2(point.x * MM, -point.y * MM)),
  )
}

/** Turns geometry built upright in the XY plane so that it lies on the floor and rises along Y. */
function layFlat<T extends BufferGeometry>(geometry: T, lift: number): T {
  geometry.rotateX(-Math.PI / 2)
  geometry.translate(0, lift, 0)
  return geometry
}

/** A solid from the plan: its footprint pulled up from one height to another. */
function PrismMesh(props: {
  prism: Prism
  color: string
  opacity?: number
  hasEdges?: boolean
}) {
  const { prism } = props
  const geometry = useMemo(
    () =>
      layFlat(
        new ExtrudeGeometry(toShape(prism.footprint), {
          depth: (prism.to - prism.from) * MM,
          bevelEnabled: false,
        }),
        prism.from * MM,
      ),
    [prism],
  )
  useEffect(() => () => geometry.dispose(), [geometry])

  return (
    <mesh geometry={geometry}>
      <meshStandardMaterial
        color={props.color}
        transparent={props.opacity !== undefined}
        opacity={props.opacity ?? 1}
        roughness={0.9}
      />
      {props.hasEdges && (
        <Edges threshold={20} color={viewerTheme.edge} lineWidth={1} />
      )}
    </mesh>
  )
}

function FloorMesh(props: { footprint: ReadonlyArray<Point>; color: string }) {
  const geometry = useMemo(
    // A hair above the ground, so the two do not flicker through each other.
    () => layFlat(new ShapeGeometry(toShape(props.footprint)), 0.002),
    [props.footprint],
  )
  useEffect(() => () => geometry.dispose(), [geometry])
  return (
    <mesh geometry={geometry}>
      <meshStandardMaterial color={props.color} roughness={1} />
    </mesh>
  )
}

/** Everything of the plan, as meshes. */
/** What is left of a solid below a height; null when it starts above it. */
function cutAt(prism: Prism, height: number): Prism | null {
  if (prism.from >= height) return null
  return prism.to <= height ? prism : { ...prism, to: height }
}

function Model(props: { scene: PlanScene; wallLimit: number }) {
  const { scene } = props
  /** Walls, columns and panes as they are shown: whole, or cut low so the rooms can be looked into. */
  const building = (prisms: ReadonlyArray<Prism>) =>
    prisms.flatMap((prism) => cutAt(prism, props.wallLimit) ?? [])
  return (
    <>
      {scene.floors.map((floor, index) => (
        <FloorMesh
          key={index}
          footprint={floor.footprint}
          color={floor.isOutdoor ? viewerTheme.outdoorFloor : viewerTheme.floor}
        />
      ))}
      {building(scene.walls).map((prism, index) => (
        <PrismMesh
          key={index}
          prism={prism}
          color={viewerTheme.wall}
          hasEdges
        />
      ))}
      {building(scene.columns).map((prism, index) => (
        <PrismMesh
          key={index}
          prism={prism}
          color={viewerTheme.column}
          hasEdges
        />
      ))}
      {scene.railings.map((prism, index) => (
        <PrismMesh key={index} prism={prism} color={viewerTheme.railing} />
      ))}
      {building(scene.glass).map((prism, index) => (
        <PrismMesh
          key={index}
          prism={prism}
          color={viewerTheme.glass}
          opacity={0.35}
        />
      ))}
      {scene.items.map((prism, index) => (
        <PrismMesh key={index} prism={prism} color={prism.color} hasEdges />
      ))}
    </>
  )
}

/** Where the camera looks and where it starts, for a model of this size. All in scene units (metres). */
function framing(bounds: NonNullable<PlanScene['bounds']>) {
  const width = (bounds.maxX - bounds.minX) * MM
  const depth = (bounds.maxY - bounds.minY) * MM
  const size = Math.max(width, depth, 2)
  const target = new Vector3(
    ((bounds.minX + bounds.maxX) / 2) * MM,
    0,
    ((bounds.minY + bounds.maxY) / 2) * MM,
  )
  return {
    size,
    target,
    // From the front (the bottom of the plan) and well above the walls, so that the rooms
    // are looked into: a doll's house view.
    position: target.clone().add(new Vector3(0, size * 1.25 + 2, size * 0.7)),
  }
}

/** Asked once per page: every probe takes one of the few graphics contexts a browser hands out. */
let isWebGLAvailable: boolean | null = null

function hasWebGL(): boolean {
  if (isWebGLAvailable === null) {
    try {
      const canvas = document.createElement('canvas')
      isWebGLAvailable = Boolean(
        canvas.getContext('webgl2') ?? canvas.getContext('webgl'),
      )
    } catch {
      isWebGLAvailable = false
    }
  }
  return isWebGLAvailable
}

/**
 * The plan as a model to look at: turn it, zoom, look from above. Nothing can be changed here.
 * Browser only, and heavy (it brings in three.js): load it lazily.
 */
export default function PlanView3D({ plan }: { plan: PlanDocument }) {
  const scene = useMemo(() => planScene(plan), [plan])
  const controlsRef = useRef<Controls>(null)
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

  /** Moves the camera around what it looks at, keeping it where the controls allow. */
  const moveCamera = (
    change: (offset: Vector3, controls: Controls) => void,
  ) => {
    const controls = controlsRef.current
    if (!controls) return
    const offset = controls.object.position.clone().sub(controls.target)
    change(offset, controls)
    controls.object.position.copy(controls.target).add(offset)
    controls.update()
  }
  const turn = (angle: number) =>
    moveCamera((offset) => offset.applyAxisAngle(new Vector3(0, 1, 0), angle))
  const zoom = (factor: number) =>
    moveCamera((offset, controls) => {
      const distance = Math.min(
        controls.maxDistance,
        Math.max(controls.minDistance, offset.length() * factor),
      )
      offset.setLength(distance)
    })
  const lookFromAbove = () =>
    moveCamera((offset) => offset.set(0, offset.length(), 0.001))
  const reset = () => {
    const controls = controlsRef.current
    if (!controls) return
    controls.target.copy(frame.target)
    controls.object.position.copy(frame.position)
    controls.update()
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) return
    if (event.ctrlKey || event.metaKey || event.altKey) return
    switch (event.key) {
      case 'ArrowLeft':
        turn(-TURN_STEP)
        break
      case 'ArrowRight':
        turn(TURN_STEP)
        break
      case '+':
      case '=':
        zoom(1 / ZOOM_STEP)
        break
      case '-':
      case '_':
        zoom(ZOOM_STEP)
        break
      case '0':
        reset()
        break
      default:
        return
    }
    event.preventDefault()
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
        onKeyDown={onKeyDown}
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
            ref={controlsRef}
            makeDefault
            target={frame.target.toArray()}
            maxPolarAngle={MAX_POLAR_ANGLE}
            minDistance={1}
            maxDistance={frame.size * 4 + 10}
          />
        </Canvas>
      </div>

      <div
        role="group"
        aria-label={m.view3d_controls()}
        className="bg-card absolute bottom-4 left-4 flex items-center gap-1 rounded-xl border p-1 shadow-sm"
      >
        {(
          [
            [m.view3d_rotate_left(), RotateCcw, () => turn(-TURN_STEP)],
            [m.view3d_rotate_right(), RotateCw, () => turn(TURN_STEP)],
            [m.editor_zoom_out(), Minus, () => zoom(ZOOM_STEP)],
            [m.editor_zoom_in(), Plus, () => zoom(1 / ZOOM_STEP)],
            [m.view3d_top(), ArrowUpFromDot, lookFromAbove],
            [m.view3d_reset(), ScanSearch, reset],
          ] as const
        ).map(([label, Icon, action]) => (
          <Button
            key={label}
            variant="ghost"
            size="icon-sm"
            aria-label={label}
            title={label}
            onClick={action}
          >
            <Icon />
          </Button>
        ))}
        <span className="bg-border mx-1 h-5 w-px" aria-hidden="true" />
        <Button
          variant={areWallsLow ? 'secondary' : 'ghost'}
          size="sm"
          aria-pressed={areWallsLow}
          onClick={() => setAreWallsLow((isLow) => !isLow)}
        >
          <FoldVertical />
          {m.view3d_low_walls()}
        </Button>
      </div>

      {/* Only where there is room for it beside the controls. */}
      <p className="bg-card text-muted-foreground pointer-events-none absolute bottom-4 left-1/2 hidden max-w-[min(36rem,calc(100%-44rem))] xl:block -translate-x-1/2 rounded-2xl border px-4 py-1.5 text-center text-sm text-pretty shadow-sm">
        {m.view3d_hint()}
      </p>
    </>
  )
}
