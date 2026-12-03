import { Link } from '@tanstack/react-router'
import { inlinesOf } from '../legalDocument'
import type { LegalText } from '../legalDocument'

const LINK =
  'text-primary focus-visible:ring-ring rounded-sm underline underline-offset-2 outline-none focus-visible:ring-2'

/**
 * A paragraph's or a list item's text: links of the app in the page's language, links elsewhere
 * (a provider's terms) as plain links in the same tab, without the referrer.
 */
export function LegalTextView({ text }: { text: LegalText }) {
  return inlinesOf(text).map((inline, index) =>
    typeof inline === 'string' ? (
      inline
    ) : 'to' in inline ? (
      <Link key={index} to={inline.to} className={LINK}>
        {inline.text}
      </Link>
    ) : (
      <a
        key={index}
        href={inline.href}
        rel="noopener noreferrer"
        className={LINK}
      >
        {inline.text}
      </a>
    ),
  )
}
