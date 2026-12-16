import { useRef, useState } from 'react'
import { downloadPlanPdf } from './planPdf'
import type { PlanDocument } from '#/domain'

export type PlanPdfStatus = 'idle' | 'working' | 'done' | 'failed'

/** Making the PDF of the open plan: one at a time, and where it stands. */
export function usePlanPdf(
  current: () => { name: string; plan: PlanDocument },
) {
  const [status, setStatus] = useState<PlanPdfStatus>('idle')
  const isWorking = useRef(false)
  const make = async () => {
    if (isWorking.current) return
    isWorking.current = true
    setStatus('working')
    try {
      const { name, plan } = current()
      await downloadPlanPdf(name, plan)
      setStatus('done')
    } catch {
      setStatus('failed')
    } finally {
      isWorking.current = false
    }
  }
  return { status, make: () => void make(), dismiss: () => setStatus('idle') }
}

export type PlanPdf = ReturnType<typeof usePlanPdf>
