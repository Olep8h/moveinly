import { Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'

/** A link to another of the guides, inside the text. */
export function GuideLink(props: {
  to: '/floor-plan-online' | '/will-it-fit'
  children: ReactNode
}) {
  return (
    <Link
      to={props.to}
      className="text-primary focus-visible:ring-ring rounded-sm underline underline-offset-4 outline-none focus-visible:ring-2"
    >
      {props.children}
    </Link>
  )
}
