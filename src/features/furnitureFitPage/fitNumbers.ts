// The numbers of `/cs/vejde-se-nabytek`, in centimetres as the page says them (nothing of a plan
// here). The distances are recommendations with their sources on the page, none is counted from the
// shops' feeds (`docs/plans/2026-12-17-seo-page-vejde-se-nabytek.md`).

const SOFA_TO_TABLE = 45
const COFFEE_TABLE = 55
const WALKWAY = 80
const TV_UNIT = 40
const BESIDE_BED = 60
const BEHIND_CHAIR = 75

/** Between a sofa's front and the wall behind the TV, with a coffee table and without one. */
const IN_FRONT_OF_SOFA = SOFA_TO_TABLE + COFFEE_TABLE + WALKWAY + TV_UNIT
const IN_FRONT_WITHOUT_TABLE = WALKWAY + TV_UNIT

/** No sofa is shallower: where less is left, the coffee table goes. */
const SHALLOWEST_SOFA = 80
/** The widest usual bed; a room that takes more takes this one. */
const WIDEST_BED = 200

/** The rooms of the table, from wall to wall. */
export const ROOM_SIZES = [240, 270, 300, 330, 360] as const

export interface LargestPieces {
  /** A bed's width; `widest` from the widest usual one up. */
  bed: number | 'widest'
  table: number
  /** A sofa's depth. */
  sofa: number
  withCoffeeTable: boolean
}

/** The largest pieces that stand in a room of this size with the room one needs around them. */
export function largestIn(room: number): LargestPieces {
  const bed = room - 2 * BESIDE_BED
  const sofa = room - IN_FRONT_OF_SOFA
  const withCoffeeTable = sofa >= SHALLOWEST_SOFA
  return {
    bed: bed >= WIDEST_BED ? 'widest' : bed,
    table: room - 2 * BEHIND_CHAIR,
    sofa: withCoffeeTable ? sofa : room - IN_FRONT_WITHOUT_TABLE,
    withCoffeeTable,
  }
}

const SOFA = 95
const BED = 170
const TABLE = 90

/** The three pieces worked out on the page: how large a room each needs. */
export const EXAMPLES = {
  sofa: {
    depth: SOFA,
    total: SOFA + IN_FRONT_OF_SOFA,
    withoutCoffeeTable: SOFA + IN_FRONT_WITHOUT_TABLE,
  },
  bed: { width: BED, total: BED + 2 * BESIDE_BED },
  table: {
    depth: TABLE,
    total: TABLE + 2 * BEHIND_CHAIR,
    againstWall: TABLE + BEHIND_CHAIR,
  },
} as const
