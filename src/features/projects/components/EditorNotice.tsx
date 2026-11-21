import type { ReactNode } from 'react'

/** A line across the top of the editor that tells the user something about the project. */
export function EditorNotice(props: {
  /** "alert" interrupts a screen reader, "status" waits its turn. */
  role: 'alert' | 'status'
  /** With an icon before the text, the two sit closer together. */
  hasIcon?: boolean
  children: ReactNode
}) {
  return (
    <p
      role={props.role}
      className={`flex items-center justify-center ${props.hasIcon ? 'gap-2' : 'gap-3'} border-b bg-[#fff4d6] px-4 py-1.5 text-center text-sm`}
    >
      {props.children}
    </p>
  )
}
