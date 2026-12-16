import { createContext, use } from 'react'

/** True while the home page's steps are held (Pause, off the screen, a hidden tab): so is a demo. */
export const DemoHold = createContext(false)

export const useDemoHold = () => use(DemoHold)
