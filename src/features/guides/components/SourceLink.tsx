import type { ReactNode } from 'react'

/** A link to where a number on the page comes from. */
export function SourceLink(props: { href: string; children: ReactNode }) {
  return (
    <a
      href={props.href}
      className="text-primary focus-visible:ring-ring rounded-sm underline underline-offset-4 outline-none focus-visible:ring-2"
    >
      {props.children}
    </a>
  )
}
