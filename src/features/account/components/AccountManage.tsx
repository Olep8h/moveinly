import { useState } from 'react'
import { Download, LoaderCircle, Trash2 } from 'lucide-react'
import { ErrorState } from '#/components/states/ErrorState'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'
import { useAccountData } from '../useAccountData'
import { DeleteAccountDialog } from './DeleteAccountDialog'
import type { SessionUser } from '../session'

/** The user's data on the account page: download everything, or close the account. */
export function AccountManage({ user }: { user: SessionUser }) {
  const data = useAccountData(user)
  const [isConfirming, setIsConfirming] = useState(false)
  const isDownloading = data.downloadState === 'busy'

  return (
    <section
      aria-label={m.account_data_title()}
      className="flex flex-col gap-3 border-t pt-6"
    >
      <h2 className="font-semibold">{m.account_data_title()}</h2>
      <div className="flex flex-col items-start gap-2">
        <Button
          variant="outline"
          size="sm"
          disabled={isDownloading}
          onClick={() => void data.download()}
        >
          {isDownloading ? (
            <LoaderCircle className="animate-spin motion-reduce:animate-none" />
          ) : (
            <Download />
          )}
          {m.account_download()}
        </Button>
        {/* Always there, so what it says is read out when it changes. */}
        <p
          role="status"
          className="text-muted-foreground text-sm text-pretty empty:hidden"
        >
          {isDownloading
            ? m.account_download_busy()
            : data.downloadState === 'partial'
              ? m.account_download_partial()
              : ''}
        </p>
        {data.downloadState === 'failed' && (
          <ErrorState
            message={m.account_download_failed()}
            onRetry={() => void data.download()}
          />
        )}
        <Button
          variant="outline"
          size="sm"
          className="text-destructive"
          disabled={data.isBusy}
          onClick={() => setIsConfirming(true)}
        >
          <Trash2 />
          {m.account_delete()}
        </Button>
      </div>
      {data.failure && (
        <p role="alert" className="text-destructive text-sm text-pretty">
          {data.failure.kind === 'unsent'
            ? m.account_delete_unsent({ names: data.failure.names.join(', ') })
            : m.account_delete_failed()}
        </p>
      )}
      <DeleteAccountDialog
        email={user.email}
        isOpen={isConfirming}
        onOpenChange={setIsConfirming}
        onConfirm={() => void data.close()}
      />
    </section>
  )
}
