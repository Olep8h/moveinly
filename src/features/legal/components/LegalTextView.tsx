import { Link } from '@tanstack/react-router'
import { inlinesOf } from '../legalDocument'
import type { LegalText } from '../legalDocument'

/** A paragraph's or a list item's text, its links as links of the app (in the page's language). */
export function LegalTextView({ text }: { text: LegalText }) {
  return inlinesOf(text).map((inline, index) =>
    typeof inline === 'string' ? (
      inline
    ) : (
      <Link
        key={index}
        to={inline.to}
        className="text-primary focus-visible:ring-ring rounded-sm underline underline-offset-2 outline-none focus-visible:ring-2"
      >
        {inline.text}
      </Link>
    ),
  )
}
