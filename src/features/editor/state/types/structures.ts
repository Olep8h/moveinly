import type { Point } from '#/domain'

/** Columns: parts of the building that stand in a room. */
export interface StructuresSlice {
  /** Adds a column of the default size, centred on a plan point. Returns its id. */
  addStructure: (at: Point) => string
  moveStructure: (structureId: string, delta: Point) => void
  setStructureSize: (
    structureId: string,
    size: { width?: number; depth?: number },
  ) => boolean
  /** Sets position and size together: what dragging a side or corner of a column does. */
  setStructureFootprint: (
    structureId: string,
    footprint: { x: number; y: number; width: number; depth: number },
  ) => boolean
  /** Adds a copy of a column next to it. Returns the id of the copy. */
  duplicateStructure: (structureId: string) => string | null
  setStructureRotation: (structureId: string, degrees: number) => boolean
  /** Square-cornered or round. */
  setStructureShape: (structureId: string, kind: 'rect' | 'ellipse') => void
  deleteStructure: (structureId: string) => void
}
