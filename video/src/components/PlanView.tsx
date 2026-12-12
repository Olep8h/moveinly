import { FRAME } from '../layout/frame'
import { PlanDimensions } from './PlanDimensions'
import { PlanFloors } from './PlanFloors'
import { PlanGrid } from './PlanGrid'
import { PlanItems } from './PlanItems'
import { PlanOpenings } from './PlanOpenings'
import { PlanWalls } from './PlanWalls'
import { RoomLabels } from './RoomLabels'
import type { Viewport } from '#/domain'
import type { PlanDrawing } from '../plan/drawing'
import type { PlanState } from '../plan/planState'
import type { Locale } from '../text/messages'
import type { ReactNode } from 'react'

/**
 * The plan as the editor shows it, over the whole frame: the grid, floors, walls, doors and
 * windows, furniture, then the rooms' names on top. `children` are drawn in plan millimetres over
 * the furniture (a ghost, a tag).
 */
export function PlanView(props: {
  drawing: PlanDrawing
  viewport: Viewport
  state: PlanState
  locale: Locale
  grid?: number
  children?: ReactNode
}) {
  const { viewport, drawing, state } = props
  return (
    <svg
      width={FRAME.width}
      height={FRAME.height}
      viewBox={`0 0 ${FRAME.width} ${FRAME.height}`}
      style={{ position: 'absolute', inset: 0 }}
    >
      <PlanGrid viewport={viewport} opacity={props.grid ?? 1} />
      <g
        transform={`translate(${viewport.offsetX} ${viewport.offsetY}) scale(${viewport.scale})`}
      >
        <PlanFloors drawing={drawing} floors={state.floors} />
        <PlanWalls drawing={drawing} walls={state.walls} />
        <PlanOpenings
          drawing={drawing}
          openings={state.openings}
          scale={viewport.scale}
        />
        <PlanItems drawing={drawing} state={state} scale={viewport.scale} />
        {props.children}
      </g>
      <PlanDimensions
        drawing={drawing}
        viewport={viewport}
        shown={state.dimensions}
        locale={props.locale}
      />
      <RoomLabels
        drawing={drawing}
        viewport={viewport}
        labels={state.labels}
        locale={props.locale}
      />
    </svg>
  )
}
