import { m } from '#/paraglide/messages'
import { signUpLoss } from '../funnelView'
import type { Funnel } from '../remote'

/** What the sign-up loses over two weeks, beside the owner's threshold for the guest mode. */
export function SignUpLoss({ funnel }: { funnel: Funnel }) {
  const loss = signUpLoss(funnel)
  return (
    <p className="text-sm text-pretty">
      {loss ? m.admin_funnel_sign_up(loss) : m.admin_funnel_sign_up_none()}
    </p>
  )
}
