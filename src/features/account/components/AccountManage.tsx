import { useState } from 'react'
import { Download, Trash2 } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'
import { useAccountData } from '../useAccountData'
import { DeleteAccountDialog } from './DeleteAccountDialog'
import type { SessionUser } from '../session'

/** The user's data on the account page: download everything, or close the account. */
export function AccountManage({ user }: { user: SessionUser }) {
  const data = useAccountData(user)
  const [isConfirming, setIsConfirming] = useState(false)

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
          onClick={() => void data.download()}
        >
          <Download />
          {m.account_download()}
        </Button>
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
