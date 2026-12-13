import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'
import type { SyncStatus } from '../cloud/sync'

/** Where a project stands with the account, in a line of its card. Nothing when signed out. */
export function SyncStatusLine(props: {
  status: SyncStatus | null
  onResolve: () => void
}) {
  switch (props.status) {
    case 'conflict':
      return (
        <p className="relative z-10 flex flex-wrap items-center gap-2 text-sm text-[#8a5200]">
          {m.sync_status_conflict()}
          <Button size="xs" variant="outline" onClick={props.onResolve}>
            {m.sync_resolve()}
          </Button>
        </p>
      )
    case 'problem':
      return <p className="text-sm text-[#8a5200]">{m.sync_status_problem()}</p>
    case 'pending':
    case 'local':
      return (
        <p className="text-muted-foreground text-xs">
          {m.sync_status_pending()}
        </p>
      )
    case 'image-here':
      return (
        <p className="text-muted-foreground text-xs">
          {m.sync_status_image_here()}
        </p>
      )
    case 'synced':
      return (
        <p className="text-muted-foreground text-xs">
          {m.sync_status_synced()}
        </p>
      )
    default:
      return null
  }
}
