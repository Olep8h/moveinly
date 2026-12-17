import { formatLength } from '#/domain'
import { m } from '#/paraglide/messages'
import type { TapeReading } from './tapeReading'

/** The length as written on the plan, in centimetres. */
export const tapeLength = (distance: number, locale: string): string =>
  formatLength(Math.round(distance), { unit: 'cm', locale })

function targetName({ kind, name }: { kind: string; name: string }): string {
  if (kind === 'item') return name
  if (kind === 'partition') return m.tape_to_partition()
  if (kind === 'structure') return m.tape_to_column()
  return name === '' ? m.tape_to_wall() : m.tape_to_wall_of({ room: name })
}

/** The line at the bottom of the plan while measuring; `isTouch` is for a finger, without keys. */
export function tapeHint(
  reading: TapeReading | null,
  hasStart: boolean,
  isTouch: boolean,
  locale: string,
): string {
  if (reading?.between)
    return m.tape_between({
      from: reading.between.from,
      to: targetName(reading.between.to),
      length: tapeLength(reading.distance, locale),
    })
  if (reading?.isDone)
    return m.tape_done({ length: tapeLength(reading.distance, locale) })
  if (hasStart) return isTouch ? m.tape_second_touch() : m.tape_second()
  return isTouch ? m.tape_first_touch() : m.tape_first()
}
