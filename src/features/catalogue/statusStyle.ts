// How a fit status looks in the panel: its colour (never alone: an icon and words go with it)
// and its group's name.
import { m } from '#/paraglide/messages'
import type { FitStatus } from '#/domain'

export const STATUS_TEXT: Record<FitStatus, string> = {
  fits: 'text-fit',
  snug: 'text-snug',
  unknown: 'text-muted-foreground',
  no: 'text-destructive',
}

export const STATUS_FILL: Record<FitStatus, string> = {
  fits: 'bg-fit',
  snug: 'bg-snug',
  unknown: 'bg-muted-foreground',
  no: 'bg-destructive',
}

const GROUP_TITLES: Record<FitStatus, () => string> = {
  fits: m.catalogue_group_fits,
  snug: m.catalogue_group_snug,
  unknown: m.catalogue_group_unknown,
  no: m.catalogue_group_no,
}

export const groupTitle = (status: FitStatus): string => GROUP_TITLES[status]()
