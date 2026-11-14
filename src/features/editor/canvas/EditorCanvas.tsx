import { useEffect, useRef, useState } from 'react'
import { Stage } from 'react-konva'
import {
  footprintContainsPoint,
  findOpeningAt,
  itemPolygon,
  findWallAt,
  locateOnHost,
  mmToPx,
  openingHostLine,
  pointOnHost,
  polygonCentroid,
  polygonContainsPoint,
  pxToMm,
  roomWalls,
  snapToGrid,
  underlayBounds,
  vec,
} from '#/domain'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import { ContextMenu, ContextMenuTrigger } from '#/components/ui/context-menu'
import { SelectionMenu } from '../components/SelectionMenu'
import { useEditor, useEditorStore } from '../state/EditorStoreProvider'
import { EDITOR_CANVAS_ID } from './focus'
import { GridLayer } from './GridLayer'
import { RoomsLayer } from './RoomsLayer'
import { UnderlayLayer } from './UnderlayLayer'
import { pickGridSteps } from './grid'
import { findRoomAt, itemsInDrawOrder } from './roomView'
import { snapInPlan } from './snapping'
import { wallEndAt } from './wallEnds'
import type { KeyboardEvent, MouseEvent, PointerEvent } from 'react'
import type { Point } from '#/domain'
import type { EditorState, Selection } from '../state/editorStore'

const KEY_PAN_STEP_PX = 40
const KEY_PAN_FAST_STEP_PX = 200
const KEY_ZOOM_FACTOR = 1.25
/** Wheel delta (px) to zoom factor: one mouse wheel notch (about 100 px) zooms by roughly 16%. */
const WHEEL_ZOOM_SENSITIVITY = 0.0015
const WHEEL_LINE_HEIGHT_PX = 16
/** A press that moves less than this is a click, not a drag. */
const CLICK_TOLERANCE_PX = 3
/** Clicking this close to the first corner of a polygon draft closes it. */
const CLOSE_POLYGON_DISTANCE_PX = 10
/** Two presses this close in time and space are a double click. */
const DOUBLE_CLICK_MS = 500
const DOUBLE_CLICK_DISTANCE_PX = 6
/** The two marks of a scale measurement must be at least this far apart on screen. */
const MIN_CALIBRATION_LINE_PX = 20
/** Size of the room added from the keyboard, in millimetres. */
const DEFAULT_ROOM = { width: 4000, depth: 3000 }
/** Length of the free wall added from the keyboard, in millimetres. */
const DEFAULT_WALL_LENGTH = 3000
/** A press this close to a thin shape (a free wall) still picks it. */
const PICK_TOLERANCE_PX = 4
/** A door or window being placed goes to the wall this close to the pointer. */
const HOST_REACH_PX = 24
/** A dragged door or window jumps to another wall when the pointer is this close to it. */
const HOST_DRAG_REACH_PX = 32

type Gesture =
  | { kind: 'pan'; travelledPx: number; deselectOnClick: boolean }
  | { kind: 'draw'; start: Point }
  | { kind: 'drawWall'; start: Point }
  /** Dragging a wall of a room across itself; the walls facing it in other rooms follow. */
  | {
      kind: 'moveEdge'
      roomId: string
      pointId: string
      /** Where the press was (plan millimetres), and where the start of the edge was then. */
      pressedAt: Point
      startedAt: Point
      /** A press that has not travelled is a click on the room, not a pull on its wall. */
      travelledPx: number
    }
  /** `grabOffset` goes from the grabbed plan point to the anchor of what is moved (see `movableOf`). */
  | { kind: 'move'; target: Selection; grabOffset: Point }
  /** `grabAlong` is how far from the opening's near side it was grabbed, along its wall. */
  | { kind: 'moveOpening'; openingId: string; grabAlong: number }
  /** A press with the points tool: it places a corner on release, unless it turns into a drag or a pinch. */
  | { kind: 'place'; travelledPx: number }
  /** The gesture was called off (Escape during a drag); the rest of the press does nothing. */
  | { kind: 'cancelled' }
  /** Dragging the plan image: where it and the pointer were when the drag began (plan millimetres). */
  | { kind: 'moveUnderlay'; origin: Point; start: Point; travelledPx: number }

function midpointOf(a: Point, b: Point): Point {
  return vec.scale(vec.add(a, b), 0.5)
}

/** True when a press at this plan point should drag the plan image. */
function isOnMovableUnderlay(state: EditorState, point: Point): boolean {
  const { underlay } = state.plan
  if (!underlay || underlay.locked || !state.underlayImage) return false
  const bounds = underlayBounds(underlay, state.underlayImage)
  return (
    point.x >= bounds.x &&
    point.x <= bounds.x + bounds.width &&
    point.y >= bounds.y &&
    point.y <= bounds.y + bounds.height
  )
}

/**
 * What a move gesture needs to know about the selected thing: its points (the first one is the anchor
 * the gesture tracks), what to leave out of snapping, and how to move it.
 */
function movableOf(state: EditorState, target: Selection) {
  if (target.kind === 'item') {
    const item = state.plan.items.find((entry) => entry.id === target.id)
    return item
      ? {
          // The corners, so that an edge of the item lines up with a wall or the grid.
          points: itemPolygon(item) as ReadonlyArray<Point>,
          exclude: { excludeItemId: item.id },
          move: (delta: Point) => state.moveItem(item.id, delta),
        }
      : null
  }
  if (target.kind === 'structure') {
    const structure = state.plan.structures.find(
      (entry) => entry.id === target.id,
    )
    return structure
      ? {
          points: itemPolygon(structure) as ReadonlyArray<Point>,
          exclude: { excludeStructureId: structure.id },
          move: (delta: Point) => state.moveStructure(structure.id, delta),
        }
      : null
  }
  if (target.kind === 'room') {
    const room = state.plan.rooms.find((entry) => entry.id === target.id)
    return room
      ? {
          points: room.points as ReadonlyArray<Point>,
          exclude: { excludeRoomId: room.id },
          move: (delta: Point) => state.moveRoom(room.id, delta),
        }
      : null
  }
  // Doors and windows only move along walls (see the `moveOpening` gesture).
  if (target.kind !== 'wall') return null
  const wall = state.plan.walls.find((entry) => entry.id === target.id)
  return wall
    ? {
        points: [wall.a, wall.b] as ReadonlyArray<Point>,
        exclude: { excludeWallId: wall.id },
        move: (delta: Point) => state.moveWall(wall.id, delta),
      }
    : null
}

/**
 * Everything under a plan point, from the top down. Furniture lies on top of everything,
 * then columns, doors and windows, free walls, and rooms at the bottom.
 */
function pickAllAt(state: EditorState, point: Point): Selection[] {
  const { plan } = state
  const reach = PICK_TOLERANCE_PX / state.viewport.scale
  const under = <T extends { id: string }>(
    entries: ReadonlyArray<T>,
    contains: (entry: T) => boolean,
    kind: Selection['kind'],
  ): Selection[] =>
    [...entries]
      .reverse()
      .filter(contains)
      .map((entry) => ({ kind, id: entry.id }))

  const opening = findOpeningAt(plan, point, reach)
  const wall = findWallAt(plan.walls, point, reach)
  const room = findRoomAt(plan, point)
  return [
    // Items are picked in the order they are seen: what is drawn on top is taken first.
    ...under(
      itemsInDrawOrder(plan.items),
      (item) => footprintContainsPoint(item, point),
      'item',
    ),
    ...under(
      plan.structures,
      (structure) => footprintContainsPoint(structure, point),
      'structure',
    ),
    ...(opening ? [{ kind: 'opening' as const, id: opening.id }] : []),
    ...(wall ? [{ kind: 'wall' as const, id: wall.id }] : []),
    ...(room ? [{ kind: 'room' as const, id: room.id }] : []),
  ]
}

/**
 * The wall of a room under a plan point, as the point its edge starts at; null when the point
 * is on the floor of the room. A side without a wall cannot be taken hold of.
 */
function roomEdgeAt(
  state: EditorState,
  roomId: string,
  point: Point,
): { pointId: string; start: Point } | null {
  const room = state.plan.rooms.find((entry) => entry.id === roomId)
  if (!room) return null
  const wall = roomWalls(room, state.plan.wallThickness).find(
    (entry) =>
      entry.thickness > 0 && polygonContainsPoint(entry.polygon, point),
  )
  return wall ? { pointId: wall.pointId, start: wall.polygon[0] } : null
}

/** What a press at a plan point picks: the thing on top. */
function pickAt(state: EditorState, point: Point): Selection | null {
  return pickAllAt(state, point).at(0) ?? null
}

/**
 * What an Alt + click picks: the thing under the one that was selected, so that something
 * covered (a column under a wardrobe, a rug under a table) can still be reached.
 */
function pickBelow(
  state: EditorState,
  point: Point,
  selected: Selection | null,
): Selection | null {
  const all = pickAllAt(state, point)
  const current = all.findIndex(
    (entry) => entry.kind === selected?.kind && entry.id === selected.id,
  )
  return all.at((current + 1) % Math.max(1, all.length)) ?? null
}

/** A plan point on the selected thing, where its context menu opens when asked for from the keyboard. */
function selectionAnchor(state: EditorState): Point | null {
  const { selection, plan } = state
  if (!selection) return null
  if (selection.kind === 'item')
    return plan.items.find((entry) => entry.id === selection.id) ?? null
  if (selection.kind === 'structure')
    return plan.structures.find((entry) => entry.id === selection.id) ?? null
  if (selection.kind === 'wall') {
    const wall = plan.walls.find((entry) => entry.id === selection.id)
    return wall ? midpointOf(wall.a, wall.b) : null
  }
  if (selection.kind === 'opening') {
    const opening = plan.openings.find((entry) => entry.id === selection.id)
    const line = opening && openingHostLine(plan, opening.host)
    return opening && line
      ? pointOnHost(line, opening.offset + opening.width / 2, 0)
      : null
  }
  const room = plan.rooms.find((entry) => entry.id === selection.id)
  return room ? polygonCentroid(room.points) : null
}

function nextRoomName(state: EditorState): string {
  return m.editor_room_default_name({ number: state.roomsCreated + 1 })
}

/**
 * The plan canvas.
 * Mouse: wheel zooms at the cursor; drag on empty space pans; drag a room to move it.
 * Room tool: drag to draw a rectangle. Room by points tool: click to place corners,
 * click the first corner (or double-click, or press Enter) to finish.
 * Middle button or Space + drag always pans.
 * Touch: one finger does the same as the mouse, two fingers pan and pinch-zoom.
 * Keyboard (when focused): arrows move the selected room or pan, + and - zoom, 0 resets the view,
 * Enter with the Room tool adds a room in the middle of the view.
 * Hold Alt while drawing or moving to turn snapping off.
 */
export default function EditorCanvas() {
  const containerRef = useRef<HTMLDivElement>(null)
  /** Active pointers in canvas coordinates, by pointer id. */
  const pointersRef = useRef(new Map<number, Point>())
  const gestureRef = useRef<Gesture | null>(null)
  const [isOverRoomWall, setIsOverRoomWall] = useState(false)
  /** Where the current press with the Select tool began, and what was selected before it. */
  const pressRef = useRef<{
    at: Point
    selection: Selection | null
    isAltHeld: boolean
  } | null>(null)
  /** When and where the last polygon corner was placed, to tell a double click from two clicks. */
  const lastPlacementRef = useRef<{ time: number; at: Point } | null>(null)

  const store = useEditorStore()
  const plan = useEditor((state) => state.plan)
  const viewport = useEditor((state) => state.viewport)
  const canvasSize = useEditor((state) => state.canvasSize)
  const tool = useEditor((state) => state.tool)
  const selectedRoomId = useEditor((state) => state.selectedRoomId)
  const draftRect = useEditor((state) => state.draftRect)
  const draftPolygon = useEditor((state) => state.draftPolygon)
  const draftWall = useEditor((state) => state.draftWall)
  const draftOpening = useEditor((state) => state.draftOpening)
  const collidingItemIds = useEditor((state) => state.collidingItemIds)
  const doorBlockedItemIds = useEditor((state) => state.doorBlockedItemIds)
  const windowBlockedItemIds = useEditor((state) => state.windowBlockedItemIds)
  const highlightedEdge = useEditor((state) => state.highlightedEdge)
  const selection = useEditor((state) => state.selection)
  const isPanKeyHeld = useEditor((state) => state.isPanKeyHeld)
  const calibration = useEditor((state) => state.calibration)
  const underlayImage = useEditor((state) => state.underlayImage)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    const { setCanvasSize, zoomBy } = store.getState()

    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      setCanvasSize({ width, height })
    })
    observer.observe(container)

    // React registers wheel listeners as passive, so the page would scroll or zoom along.
    const onWheel = (event: WheelEvent) => {
      // Lists inside panels keep their own scrolling.
      if (
        event.target instanceof Element &&
        event.target.closest('[data-wheel-scroll]')
      )
        return
      event.preventDefault()
      const rect = container.getBoundingClientRect()
      const deltaPx =
        event.deltaMode === WheelEvent.DOM_DELTA_LINE
          ? event.deltaY * WHEEL_LINE_HEIGHT_PX
          : event.deltaY
      zoomBy(Math.exp(-deltaPx * WHEEL_ZOOM_SENSITIVITY), {
        x: event.clientX - rect.left,
        y: event.clientY - rect.top,
      })
    }
    // The overlays (dimensions, corner handles, panels) are siblings of the canvas, so listen one level up.
    const wheelTarget = container.parentElement ?? container
    wheelTarget.addEventListener('wheel', onWheel, { passive: false })

    return () => {
      observer.disconnect()
      wheelTarget.removeEventListener('wheel', onWheel)
    }
  }, [store])

  const toCanvasPoint = (
    event: PointerEvent<HTMLElement> | MouseEvent<HTMLElement>,
  ): Point => {
    const rect = event.currentTarget.getBoundingClientRect()
    return { x: event.clientX - rect.left, y: event.clientY - rect.top }
  }

  /** Snaps a plan point to other rooms' corners or the grid; with snapping off it is only rounded. */
  const snap = (
    point: Point,
    snapOff: boolean,
    /** Points of what is being drawn: lining up with them keeps its walls square. */
    ownPoints: ReadonlyArray<Point> = [],
  ): Point => {
    const { plan: currentPlan, viewport: currentViewport } = store.getState()
    const offset = snapInPlan(currentPlan, currentViewport, [point], {
      disabled: snapOff,
      ownPoints,
    })
    return vec.roundPoint(vec.add(point, offset))
  }

  /** An end of a free wall for a pointer position: on the grid, straightened, joined to the wall it reaches. */
  const wallEnd = (start: Point | null, point: Point, snapOff: boolean) => {
    if (snapOff) return vec.roundPoint(point)
    const { plan: currentPlan, viewport: currentViewport } = store.getState()
    return wallEndAt(
      currentPlan,
      currentViewport,
      start,
      snap(point, false, start ? [start] : []),
      point,
    )
  }

  /**
   * Where the next corner of the polygon draft goes for a pointer position.
   * Near the first corner it is that corner, so the shape can be closed.
   */
  const polygonTarget = (canvasPoint: Point, snapOff: boolean) => {
    const state = store.getState()
    const first = state.draftPolygon?.points[0]
    const canClose =
      first !== undefined && (state.draftPolygon?.points.length ?? 0) >= 3
    if (
      canClose &&
      vec.distance(mmToPx(first, state.viewport), canvasPoint) <=
        CLOSE_POLYGON_DISTANCE_PX
    ) {
      return { point: first, closes: true }
    }
    return {
      // A new corner lines up with the corners already placed: tracing a plan gives square rooms.
      point: snap(
        pxToMm(canvasPoint, state.viewport),
        snapOff,
        state.draftPolygon?.points,
      ),
      closes: false,
    }
  }

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    // Primary or middle mouse button, touch or pen.
    if (event.button !== 0 && event.button !== 1) return
    event.currentTarget.setPointerCapture(event.pointerId)
    const canvasPoint = toCanvasPoint(event)
    const pointers = pointersRef.current
    pointers.set(event.pointerId, canvasPoint)

    const state = store.getState()
    if (pointers.size > 1) {
      // A second finger turns whatever was happening into pan and pinch.
      state.setDraftRect(null)
      state.setDraftWall(null)
      gestureRef.current = {
        kind: 'pan',
        travelledPx: Infinity,
        deselectOnClick: false,
      }
      return
    }

    const planPoint = pxToMm(canvasPoint, state.viewport)
    if (event.button === 1 || state.isPanKeyHeld) {
      gestureRef.current = {
        kind: 'pan',
        travelledPx: 0,
        deselectOnClick: false,
      }
    } else if (state.tool === 'rect') {
      const start = snap(planPoint, event.altKey)
      gestureRef.current = { kind: 'draw', start }
      state.setDraftRect({ a: start, b: start })
    } else if (state.tool === 'wall') {
      const start = wallEnd(null, planPoint, event.altKey)
      gestureRef.current = { kind: 'drawWall', start }
      state.setDraftWall({ a: start, b: start })
    } else if (state.tool !== 'select') {
      // Points, scale marks, doors and windows are placed with a click.
      gestureRef.current = { kind: 'place', travelledPx: 0 }
    } else {
      // Remembered for Alt + click (see onPointerUp): a press always takes hold of the thing on top,
      // so that Alt + drag still moves it without snapping.
      pressRef.current = {
        at: canvasPoint,
        selection: state.selection,
        isAltHeld: event.altKey,
      }
      const picked = pickAt(state, planPoint)
      const opening =
        picked?.kind === 'opening'
          ? state.plan.openings.find((entry) => entry.id === picked.id)
          : undefined
      const grabbed =
        opening && locateOnHost(state.plan, opening.host, planPoint)
      const movable = picked && movableOf(state, picked)
      const grabbedEdge =
        picked?.kind === 'room' ? roomEdgeAt(state, picked.id, planPoint) : null
      if (picked && grabbedEdge) {
        // A press on a wall of a room takes hold of that wall, not of the whole room.
        state.select(picked)
        gestureRef.current = {
          kind: 'moveEdge',
          roomId: picked.id,
          pointId: grabbedEdge.pointId,
          pressedAt: planPoint,
          startedAt: grabbedEdge.start,
          travelledPx: 0,
        }
      } else if (opening && grabbed) {
        state.select(picked)
        gestureRef.current = {
          kind: 'moveOpening',
          openingId: opening.id,
          grabAlong: grabbed.along - opening.offset,
        }
      } else if (picked && movable) {
        state.select(picked)
        gestureRef.current = {
          kind: 'move',
          target: picked,
          grabOffset: vec.sub(movable.points[0], planPoint),
        }
      } else if (isOnMovableUnderlay(state, planPoint)) {
        const { x, y } = state.plan.underlay ?? { x: 0, y: 0 }
        gestureRef.current = {
          kind: 'moveUnderlay',
          origin: { x, y },
          start: planPoint,
          travelledPx: 0,
        }
      } else {
        gestureRef.current = {
          kind: 'pan',
          travelledPx: 0,
          deselectOnClick: true,
        }
      }
    }
  }

  /**
   * A right click (or a long press) acts on what is under the pointer, so select it first.
   * On empty space there is nothing to offer: no menu. From the keyboard (Shift+F10, the menu key)
   * the menu is for the current selection.
   */
  const onContextMenu = (event: MouseEvent<HTMLElement>) => {
    const state = store.getState()
    // The right button, or Ctrl+click on a Mac.
    const isFromPointer = event.button === 2 || event.ctrlKey
    if (isFromPointer) {
      const picked =
        state.tool === 'select'
          ? pickAt(state, pxToMm(toCanvasPoint(event), state.viewport))
          : null
      state.select(picked)
    }
    // Without a selection the menu would be empty; this also keeps the browser's own menu away.
    if (!store.getState().selection) event.preventDefault()
  }

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const pointers = pointersRef.current
    const current = toCanvasPoint(event)
    const previous = pointers.get(event.pointerId)
    const state = store.getState()

    if (!previous) {
      // Hovering: the polygon draft follows the pointer.
      if (state.tool === 'door' || state.tool === 'window') {
        state.hoverOpening(
          pxToMm(current, state.viewport),
          HOST_REACH_PX / state.viewport.scale,
        )
      } else if (state.tool === 'polygon' && state.draftPolygon) {
        state.setDraftPolygonCursor(polygonTarget(current, event.altKey).point)
      } else if (state.calibration?.a && !state.calibration.b) {
        state.setCalibrationCursor(pxToMm(current, state.viewport))
      } else if (state.tool === 'select') {
        // Over a wall of a room the pointer shows that the wall itself can be dragged.
        const point = pxToMm(current, state.viewport)
        const picked = pickAt(state, point)
        setIsOverRoomWall(
          picked?.kind === 'room' &&
            roomEdgeAt(state, picked.id, point) !== null,
        )
      }
      return
    }

    const gesture = gestureRef.current
    if (!gesture) return
    pointers.set(event.pointerId, current)

    if (pointers.size === 2) {
      // Pinch: follow the midpoint and scale by the change in finger distance.
      const [otherId] = [...pointers.keys()].filter(
        (id) => id !== event.pointerId,
      )
      const other = pointers.get(otherId)
      if (!other) return
      const midBefore = midpointOf(previous, other)
      const midAfter = midpointOf(current, other)
      const spreadBefore = vec.distance(previous, other)
      state.panBy(midAfter.x - midBefore.x, midAfter.y - midBefore.y)
      if (spreadBefore > 0)
        state.zoomBy(vec.distance(current, other) / spreadBefore, midAfter)
      return
    }
    if (pointers.size !== 1) return

    const planPoint = pxToMm(current, state.viewport)
    switch (gesture.kind) {
      case 'pan':
        gesture.travelledPx += vec.distance(previous, current)
        state.panBy(current.x - previous.x, current.y - previous.y)
        break
      case 'draw':
        if (!state.draftRect) {
          // Escape or a tool change dropped the draft mid-drag.
          gestureRef.current = { kind: 'cancelled' }
          break
        }
        state.setDraftRect({
          a: gesture.start,
          b: snap(planPoint, event.altKey),
        })
        break
      case 'drawWall':
        if (!state.draftWall) {
          gestureRef.current = { kind: 'cancelled' }
          break
        }
        state.setDraftWall({
          a: gesture.start,
          b: wallEnd(gesture.start, planPoint, event.altKey),
        })
        break
      case 'moveEdge': {
        const room = state.plan.rooms.find(
          (entry) => entry.id === gesture.roomId,
        )
        const corner = room?.points.find(
          (point) => point.id === gesture.pointId,
        )
        if (!corner || state.selection?.id !== gesture.roomId) {
          gestureRef.current = { kind: 'cancelled' }
          break
        }
        gesture.travelledPx += vec.distance(previous, current)
        if (gesture.travelledPx < CLICK_TOLERANCE_PX) break
        // The wall moves by as much as the pointer has, in whole grid steps: a wall that is
        // not on the grid (the face of a partition) is not pulled onto it by a touch.
        const pulled = vec.sub(planPoint, gesture.pressedAt)
        const step = event.altKey
          ? pulled
          : snapToGrid(pulled, pickGridSteps(state.viewport.scale).minor)
        state.moveRoomEdge(
          gesture.roomId,
          gesture.pointId,
          // Only the part across the wall counts; the corner itself slides along its neighbours.
          vec.sub(vec.add(gesture.startedAt, step), corner),
        )
        break
      }
      case 'move': {
        const movable = movableOf(state, gesture.target)
        // Escape or a tool shortcut during the drag let go of what was being moved.
        if (!movable || state.selection?.id !== gesture.target.id) {
          gestureRef.current = { kind: 'cancelled' }
          break
        }
        // Where the pointer wants it, then nudged so a corner meets a neighbour or the grid.
        const wanted = vec.sub(
          vec.add(planPoint, gesture.grabOffset),
          movable.points[0],
        )
        const moved = movable.points.map((point) => vec.add(point, wanted))
        const offset = snapInPlan(state.plan, state.viewport, moved, {
          disabled: event.altKey,
          ...movable.exclude,
        })
        const delta = vec.roundPoint(vec.add(wanted, offset))
        if (delta.x !== 0 || delta.y !== 0) movable.move(delta)
        break
      }
      case 'moveOpening':
        if (state.selection?.id !== gesture.openingId) {
          gestureRef.current = { kind: 'cancelled' }
          break
        }
        state.dragOpening(
          gesture.openingId,
          planPoint,
          gesture.grabAlong,
          HOST_DRAG_REACH_PX / state.viewport.scale,
        )
        break
      case 'place':
        gesture.travelledPx += vec.distance(previous, current)
        break
      case 'cancelled':
        break
      case 'moveUnderlay': {
        const { underlay } = state.plan
        if (!underlay) break
        // Measured from where the drag began, so rounding does not add up along the way.
        gesture.travelledPx += vec.distance(previous, current)
        const target = vec.add(
          gesture.origin,
          vec.sub(planPoint, gesture.start),
        )
        state.moveUnderlay(vec.sub(target, underlay))
        break
      }
    }
  }

  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const pointers = pointersRef.current
    const wasTracked = pointers.delete(event.pointerId)
    const gesture = gestureRef.current
    if (!wasTracked || !gesture || pointers.size > 0) return
    gestureRef.current = null
    const state = store.getState()

    const canvasPoint = toCanvasPoint(event)

    // Alt + click, without a drag: step down to what lies under the thing that was selected.
    const press = pressRef.current
    pressRef.current = null
    if (
      press?.isAltHeld &&
      state.tool === 'select' &&
      vec.distance(press.at, canvasPoint) < CLICK_TOLERANCE_PX
    ) {
      state.select(
        pickBelow(state, pxToMm(canvasPoint, state.viewport), press.selection),
      )
      return
    }

    if (gesture.kind === 'draw') {
      // The draft is gone if Escape or a tool change cancelled the drag.
      if (!state.draftRect) return
      const end = snap(pxToMm(canvasPoint, state.viewport), event.altKey)
      // Too small to be a room (for example a plain click): drop the draft, keep the tool.
      if (state.addRectRoom(gesture.start, end, nextRoomName(state)) === null) {
        state.setDraftRect(null)
      }
    } else if (gesture.kind === 'drawWall') {
      if (!state.draftWall) return
      // The same place the preview showed: a wall that almost reached another one joins it.
      const end = wallEnd(
        gesture.start,
        pxToMm(canvasPoint, state.viewport),
        event.altKey,
      )
      // Too short to be a wall (for example a plain click): drop the draft, keep the tool.
      if (state.addWall(gesture.start, end, nextRoomName(state)) === null)
        state.setDraftWall(null)
    } else if (gesture.kind === 'place') {
      if (gesture.travelledPx >= CLICK_TOLERANCE_PX) return
      if (state.tool === 'calibrate') {
        // The second mark must be clearly apart from the first: a measurement a few pixels long
        // (a slightly moved double click) would give a wildly wrong scale.
        const { a, b } = state.calibration ?? { a: null, b: null }
        const isTooClose =
          a !== null &&
          b === null &&
          vec.distance(mmToPx(a, state.viewport), canvasPoint) <
            MIN_CALIBRATION_LINE_PX
        if (isTooClose) return
        // Marks on the image are free: snapping to the grid would spoil the measurement.
        state.addCalibrationPoint(pxToMm(canvasPoint, state.viewport))
        return
      }
      if (state.tool === 'column') {
        state.addStructure(
          snap(pxToMm(canvasPoint, state.viewport), event.altKey),
        )
        return
      }
      if (state.tool === 'door' || state.tool === 'window') {
        state.placeOpening(
          pxToMm(canvasPoint, state.viewport),
          HOST_REACH_PX / state.viewport.scale,
        )
        return
      }
      if (state.tool !== 'polygon') return
      // The second click of a double click finishes the room (see onDoubleClick); it adds no corner.
      const last = lastPlacementRef.current
      const isSecondClick =
        last !== null &&
        event.timeStamp - last.time <= DOUBLE_CLICK_MS &&
        vec.distance(last.at, canvasPoint) <= DOUBLE_CLICK_DISTANCE_PX
      if (isSecondClick) return

      const target = polygonTarget(canvasPoint, event.altKey)
      if (target.closes) state.finishDraftPolygon(nextRoomName(state))
      else state.addDraftPolygonPoint(target.point)
      lastPlacementRef.current = { time: event.timeStamp, at: canvasPoint }
    } else if (
      // A click on empty space, or on the plan image, clears the selection.
      ((gesture.kind === 'pan' && gesture.deselectOnClick) ||
        gesture.kind === 'moveUnderlay') &&
      gesture.travelledPx < CLICK_TOLERANCE_PX
    ) {
      state.select(null)
    }
  }

  const onPointerCancel = (event: PointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(event.pointerId)
    if (pointersRef.current.size === 0) {
      gestureRef.current = null
      store.getState().setDraftRect(null)
      store.getState().setDraftWall(null)
    }
  }

  const onDoubleClick = () => {
    // The second click of a double click lands on the corner the first one placed.
    const state = store.getState()
    if (state.tool === 'polygon') state.finishDraftPolygon(nextRoomName(state))
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    // Keys pressed in a child control are not canvas commands.
    if (event.target !== event.currentTarget) return
    if (event.ctrlKey || event.metaKey || event.altKey) return
    const state = store.getState()
    const panStep = event.shiftKey ? KEY_PAN_FAST_STEP_PX : KEY_PAN_STEP_PX

    /** Arrows move the selection, else an unlocked plan image, by one grid step (ten with Shift); otherwise they pan. */
    const arrow = (dx: number, dy: number) => {
      const movable = state.selection && movableOf(state, state.selection)
      const opening =
        state.selection?.kind === 'opening'
          ? state.plan.openings.find(
              (entry) => entry.id === state.selection?.id,
            )
          : undefined
      if (opening) {
        // A door or window moves along its wall: the arrow that points along the wall pushes it.
        const line = openingHostLine(state.plan, opening.host)
        const step =
          pickGridSteps(state.viewport.scale).minor * (event.shiftKey ? 10 : 1)
        const along = line
          ? Math.sign(vec.dot({ x: dx, y: dy }, line.direction))
          : 0
        if (along !== 0) state.nudgeOpening(opening.id, along * step)
      } else if (movable) {
        const step =
          pickGridSteps(state.viewport.scale).minor * (event.shiftKey ? 10 : 1)
        movable.move({ x: dx * step, y: dy * step })
      } else if (state.plan.underlay && !state.plan.underlay.locked) {
        // An unlocked plan image is being positioned: arrows nudge it.
        const step =
          pickGridSteps(state.viewport.scale).minor * (event.shiftKey ? 10 : 1)
        state.moveUnderlay({ x: dx * step, y: dy * step })
      } else {
        state.panBy(-dx * panStep, -dy * panStep)
      }
    }

    switch (event.key) {
      case 'ContextMenu':
      case 'F10': {
        // The menu key, or Shift+F10: the browser's own shortcut is not there on every system,
        // so open the menu for the selection ourselves, at the selected thing.
        if (event.key === 'F10' && !event.shiftKey) return
        const anchor = selectionAnchor(state)
        if (!anchor) return
        const at = mmToPx(anchor, state.viewport)
        const rect = event.currentTarget.getBoundingClientRect()
        event.currentTarget.dispatchEvent(
          new MouseEvent('contextmenu', {
            bubbles: true,
            cancelable: true,
            clientX: rect.left + at.x,
            clientY: rect.top + at.y,
          }),
        )
        break
      }
      case 'ArrowLeft':
        arrow(-1, 0)
        break
      case 'ArrowRight':
        arrow(1, 0)
        break
      case 'ArrowUp':
        arrow(0, -1)
        break
      case 'ArrowDown':
        arrow(0, 1)
        break
      case '+':
      case '=':
        state.zoomBy(KEY_ZOOM_FACTOR)
        break
      case '-':
      case '_':
        state.zoomBy(1 / KEY_ZOOM_FACTOR)
        break
      case '0':
        state.resetView()
        break
      case 'Enter': {
        if (state.tool === 'polygon') {
          state.finishDraftPolygon(nextRoomName(state))
          break
        }
        if (!state.canvasSize) return
        const centre = pxToMm(
          { x: state.canvasSize.width / 2, y: state.canvasSize.height / 2 },
          state.viewport,
        )
        if (state.tool === 'column') {
          state.addStructure(snap(centre, false))
          break
        }
        if (state.tool === 'door' || state.tool === 'window') {
          // No pointer: the wall nearest to the middle of the view gets the opening.
          state.placeOpening(centre, Infinity, true)
          break
        }
        if (state.tool === 'wall') {
          const start = snap(
            { x: centre.x - DEFAULT_WALL_LENGTH / 2, y: centre.y },
            false,
          )
          state.addWall(start, { x: start.x + DEFAULT_WALL_LENGTH, y: start.y })
          break
        }
        if (state.tool !== 'rect') return
        const corner = snap(
          {
            x: centre.x - DEFAULT_ROOM.width / 2,
            y: centre.y - DEFAULT_ROOM.depth / 2,
          },
          false,
        )
        state.addRectRoom(
          corner,
          {
            x: corner.x + DEFAULT_ROOM.width,
            y: corner.y + DEFAULT_ROOM.depth,
          },
          nextRoomName(state),
        )
        break
      }
      default:
        return
    }
    event.preventDefault()
  }

  const cursorClass = isPanKeyHeld
    ? 'cursor-grab active:cursor-grabbing'
    : tool === 'select'
      ? isOverRoomWall
        ? 'cursor-move'
        : 'cursor-default'
      : 'cursor-crosshair'

  return (
    // Not modal: the plan and the panels stay reachable (and readable by a screen reader) under the menu,
    // and a click elsewhere both closes it and does what it was meant to do.
    <ContextMenu modal={false}>
      {/* The handler is given to the trigger, not to the canvas element: only then does cancelling
          the event also stop the menu from opening (with nothing selected it would stay open, unseen). */}
      <ContextMenuTrigger asChild onContextMenu={onContextMenu}>
        <div
          ref={containerRef}
          role="application"
          aria-label={m.editor_canvas_label()}
          aria-describedby="editor-canvas-help"
          tabIndex={0}
          id={EDITOR_CANVAS_ID}
          data-testid="editor-canvas"
          className={`focus-visible:ring-ring absolute inset-0 touch-none overflow-hidden outline-none select-none focus-visible:ring-2 focus-visible:ring-inset ${cursorClass}`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerCancel}
          // Capture can be lost without a pointerup (a system dialog, a context menu): end the gesture.
          onLostPointerCapture={onPointerCancel}
          onPointerLeave={() => store.getState().hoverOpening(null, 0)}
          onDoubleClick={onDoubleClick}
          onKeyDown={onKeyDown}
        >
          <p id="editor-canvas-help" className="sr-only">
            {m.editor_canvas_help()}
          </p>
          {canvasSize && (
            <Stage width={canvasSize.width} height={canvasSize.height}>
              {plan.underlay && underlayImage && (
                <UnderlayLayer
                  underlay={plan.underlay}
                  image={underlayImage}
                  viewport={viewport}
                  onUnreadable={() => store.getState().markUnderlayUnreadable()}
                />
              )}
              <GridLayer viewport={viewport} size={canvasSize} />
              <RoomsLayer
                plan={plan}
                viewport={viewport}
                selectedRoomId={selectedRoomId}
                selectedWallId={
                  selection?.kind === 'wall' ? selection.id : null
                }
                draftWall={draftWall}
                selectedOpeningId={
                  selection?.kind === 'opening' ? selection.id : null
                }
                draftOpening={draftOpening}
                selectedItemId={
                  selection?.kind === 'item' ? selection.id : null
                }
                selectedStructureId={
                  selection?.kind === 'structure' ? selection.id : null
                }
                highlightedEdge={highlightedEdge}
                collidingItemIds={collidingItemIds}
                doorBlockedItemIds={doorBlockedItemIds}
                windowBlockedItemIds={windowBlockedItemIds}
                draftRect={draftRect}
                draftPolygon={draftPolygon}
                calibration={calibration}
                hasUnderlay={
                  plan.underlay !== undefined && underlayImage !== null
                }
                locale={getLocale()}
              />
            </Stage>
          )}
        </div>
      </ContextMenuTrigger>
      <SelectionMenu />
    </ContextMenu>
  )
}
