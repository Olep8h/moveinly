import { createContext, useContext } from 'react'

const PhoneLayoutContext = createContext(false)

/** The screen's one answer to "is this a phone?" (`usePhoneLayout`), for everything under it. */
export const PhoneLayoutProvider = PhoneLayoutContext.Provider

/** True when the project screen is laid out for a phone (see `phoneLayout.ts`). */
export function useIsPhoneLayout(): boolean {
  return useContext(PhoneLayoutContext)
}
