import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Download, Trash2 } from 'lucide-react'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
} from '#/components/ui/alert-dialog'
import { Button } from '#/components/ui/button'
import { browserStorage } from '#/features/projects/browserStorage'
import { accountSync } from '#/features/projects/cloud/accountSync'
import { remoteProjectsOf } from '#/features/projects/cloud/remote'
import { downloadText } from '#/features/projects/download'
import { m } from '#/paraglide/messages'
import { SESSION_QUERY_KEY, deleteAccount } from './session'
import type { SessionUser } from './session'

/**
 * What a signed-in user can do with their data: take a copy of everything, and close the account.
 * Closing removes the account and its projects from the server; the projects stay in this
 * browser, as projects without an account.
 */
export function AccountManage({ user }: { user: SessionUser }) {
  const queryClient = useQueryClient()
  const [isConfirming, setIsConfirming] = useState(false)
  const [isBusy, setIsBusy] = useState(false)
  const [hasFailed, setHasFailed] = useState(false)

  const download = async () => {
    const sync = accountSync(user.id)
    // What the account has that this browser does not yet.
    await sync.pull()
    const projects = await browserStorage().repository.list()
    downloadText(
      'moveinly-export.json',
      JSON.stringify(
        {
          format: 'moveinly-account-export',
          exportedAt: new Date().toISOString(),
          account: { email: user.email, name: user.name },
          projects: projects.map((project) => ({
            id: project.id,
            name: project.name,
            createdAt: new Date(project.createdAt).toISOString(),
            updatedAt: new Date(project.updatedAt).toISOString(),
            plan: project.plan,
          })),
        },
        null,
        2,
      ),
    )
  }

  const close = async () => {
    setIsBusy(true)
    setHasFailed(false)
    try {
      const sync = accountSync(user.id)
      // First everything the account has comes down, so that nothing is only on the server.
      // If some of it could not be fetched (a plan image, say), nothing is deleted.
      if ((await sync.pull()) !== 'done') throw new Error('not in step')
      await remoteProjectsOf(user.id).purge()
      if ((await deleteAccount()) !== null) throw new Error('not deleted')
      // The projects here are projects of this browser again.
      await sync.detach()
      await queryClient.invalidateQueries({ queryKey: SESSION_QUERY_KEY })
    } catch {
      setHasFailed(true)
    } finally {
      setIsBusy(false)
    }
  }

  return (
    <section
      aria-label={m.account_data_title()}
      className="flex flex-col gap-3 border-t pt-6"
    >
      <h2 className="font-semibold">{m.account_data_title()}</h2>
      <div className="flex flex-col items-start gap-2">
        <Button variant="outline" size="sm" onClick={() => void download()}>
          <Download />
          {m.account_download()}
        </Button>
        <Button
          variant="outline"
          size="sm"
          className="text-destructive"
          disabled={isBusy}
          onClick={() => setIsConfirming(true)}
        >
          <Trash2 />
          {m.account_delete()}
        </Button>
      </div>
      {hasFailed && (
        <p role="alert" className="text-destructive text-sm text-pretty">
          {m.account_delete_failed()}
        </p>
      )}

      <AlertDialog open={isConfirming} onOpenChange={setIsConfirming}>
        <AlertDialogContent>
          <AlertDialogTitle>{m.account_delete_title()}</AlertDialogTitle>
          <AlertDialogDescription>
            {m.account_delete_text({ email: user.email })}
          </AlertDialogDescription>
          <AlertDialogFooter>
            <AlertDialogCancel>{m.editor_cancel()}</AlertDialogCancel>
            <AlertDialogAction onClick={() => void close()}>
              {m.account_delete_confirm()}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  )
}
