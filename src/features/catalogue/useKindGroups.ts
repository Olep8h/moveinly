import { useCallback, useEffect, useState } from 'react'
import {
  OPEN_GROUPS_KEY,
  groupToggled,
  initialKindGroups,
  kindShown,
  readOpenGroups,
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

function remember(groups: readonly KindGroupId[]) {
  try {
    window.sessionStorage.setItem(OPEN_GROUPS_KEY, JSON.stringify(groups))
  } catch {
    // Not remembered for the visit; the list still works.
  }
}

/**
 * The open room groups of the kinds list, one state for the sidebar and the narrow screen's
 * sheet: the current kind's group opens on arrival and whenever the kind changes (also by Back);
 * only what a person opens and closes is remembered for the visit. Browser only (`/catalog` is).
 */
export function useKindGroups(kind: CatalogueKind) {
  const [groups, setGroups] = useState(() =>
    initialKindGroups(kind, remembered()),
  )
  const [shownKind, setShownKind] = useState(kind)
  if (shownKind !== kind) {
    setShownKind(kind)
    setGroups((now) => kindShown(now, kind))
  }

  useEffect(() => remember(groups.remembered), [groups.remembered])

  const toggle = useCallback(
    (id: KindGroupId) => setGroups((now) => groupToggled(now, id)),
    [],
  )
  return { openGroups: groups.open, toggleGroup: toggle }
}
