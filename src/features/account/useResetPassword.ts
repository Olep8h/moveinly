import { useState } from 'react'
import { useAuthAction } from './useAuthAction'
import { resetPassword } from './session'

/** Setting a new password with the code sent to the address. */
export function useResetPassword(email: string, onDone: () => void) {
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const { isBusy, failure, setFailure, run } = useAuthAction()

  const submit = async () => {
    const result = await run(() => resetPassword(email, code, password))
    if (!result.ran) return
    if (result.failure) setFailure(result.failure)
    else onDone()
  }

  return { code, setCode, password, setPassword, isBusy, failure, submit }
}
