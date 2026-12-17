// "Začněte plochou bytu" on the page: what the typed area and layout make, by the same rules as the
// form behind the sign-up, and the address that takes them there. Czech only, like the page. Pure.
import { formatLength, roomsOfLayout } from '#/domain'
import {
  EMPTY_TEMPLATE,
  readTemplate,
} from '#/features/projectStart/templateForm'
import { templatePath } from '#/features/projectStart/templateSearch'
import type { Layout, LayoutRoom } from '#/domain'

const ROOM: Record<LayoutRoom, string> = {
  'living-kitchen': 'obývací pokoj s\u00a0kuchyní',
  living: 'obývací pokoj',
  kitchen: 'kuchyně',
  bedroom: 'ložnice',
  bathroom: 'koupelna',
  hall: 'předsíň',
}
const BEDROOMS = ['', 'ložnice', 'dvě ložnice', 'tři ložnice', 'čtyři ložnice']

function roomsSaid(layout: Layout): string {
  const rooms = roomsOfLayout(layout)
  const bedrooms = rooms.filter((room) => room === 'bedroom').length
  return [...new Set(rooms)]
    .map((room) => (room === 'bedroom' ? BEDROOMS[bedrooms] : ROOM[room]))
    .join(', ')
}

const metres = (mm: number) => formatLength(mm, { unit: 'm', locale: 'cs' })

/** The trial's place on the page, where the phone's button leads. */
export const TRIAL_ID = 'plocha-bytu'

export function trySize(typed: { area: string; layout: Layout }) {
  const { areaM2, sides } = readTemplate({ ...EMPTY_TEMPLATE, ...typed })
  const rooms = roomsSaid(typed.layout)
  return {
    areaM2,
    sides,
    /** The box in words; null while the area cannot be used. */
    say:
      sides === null
        ? null
        : `Obrys ${metres(sides.width)} × ${metres(sides.depth)}\u00a0m. ${
            rooms === ''
              ? 'Místnosti pojmenujete sami.'
              : `Rozdělíte ho na: ${rooms}.`
          }`,
    /** Where the sign-up goes on to: the form, filled in. */
    next: templatePath(typed),
  }
}
