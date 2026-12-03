import { LegalTextView } from './LegalTextView'
import type { LegalBlock } from '../legalDocument'

/** A paragraph or a bulleted list of a legal text. */
export function LegalBlockView({ block }: { block: LegalBlock }) {
  if (typeof block === 'object' && 'list' in block)
    return (
      <ul className="flex list-disc flex-col gap-2 pl-5">
        {block.list.map((item, index) => (
          <li key={index}>
            <LegalTextView text={item} />
          </li>
        ))}
      </ul>
    )
  return (
    <p>
      <LegalTextView text={block} />
    </p>
  )
}
