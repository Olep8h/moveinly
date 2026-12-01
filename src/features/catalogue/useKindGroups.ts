import { useCallback, useEffect, useState } from 'react'
import { groupOfKind } from './kindGroups'
import {
  OPEN_GROUPS_KEY,
  initialOpenGroups,
  readOpenGroups,
  toggledGroup,
  withGroupOpen,
} from './openKindGroups'
import type { CatalogueKind } from '#/domain'
import type { KindGroupId } from './kindGroups'

function remembered(): KindGroupId[] | null {
  try {
    return readOpenGroups(window.sessionStorage.getItem(OPEN_GROUPS_KEY))
  } catch {
    // Storage refused (a private window, blocked site data): nothing remembered.
    return null
  }
}

function remember(open: readonly KindGroupId[]) {
  try {
    window.sessionStorage.setItem(OPEN_GROUPS_KEY, JSON.stringify(open))
  } catch {
    // Not remembered for the visit; the list still works.
  }
}

/**
 * The open room groups of the kinds list, one state for the sidebar and the narrow screen's
 * sheet: the current kind's group opens on arrival and whenever the kind changes (also by Back);
 * what a person opens and closes is remembered for the visit. Browser only (`/catalog` is).
 */
export function useKindGroups(kind: CatalogueKind) {
  const [open, setOpen] = useState(() => initialOpenGroups(kind, remembered()))
  const [shownKind, setShownKind] = useState(kind)
  if (shownKind !== kind) {
    setShownKind(kind)
    setOpen((now) => withGroupOpen(now, groupOfKind(kind)))
  }

  useEffect(() => remember(open), [open])

  const toggle = useCallback(
    (id: KindGroupId) => setOpen((now) => toggledGroup(now, id)),
    [],
  )
  return { openGroups: open, toggleGroup: toggle }
}
