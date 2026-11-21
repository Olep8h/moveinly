// Public surface of the domain layer. Code outside `src/domain` imports from `#/domain`.

export * from './units'

export * from './plan/schema'
export * from './plan/migrations'
export * from './plan/factory'
export * from './plan/underlay'
export * from './plan/openings'
export * from './plan/areas'
export * from './plan/bounds'
export * from './plan/repair'
export * from './plan/clearance'
export * from './plan/adjacency'
export * from './plan/roomEdges'
export * from './plan/roomSplit'
export * from './plan/wallJoin'
export * from './plan/products'
export * from './scene/itemModels'
export * from './scene/planScene'

// Vector helpers have generic names (add, scale, length...), so they live under a namespace.
export * as vec from './geometry/vec'
export { EPSILON, pointsEqual, roundPoint } from './geometry/vec'
export type { Point } from './geometry/vec'

export * from './geometry/segment'
export * from './geometry/polygon'
export * from './geometry/polygonEdit'
export * from './geometry/walls'
export * from './geometry/freeWall'
export * from './geometry/items'
export * from './geometry/snap'
export * from './geometry/viewport'
