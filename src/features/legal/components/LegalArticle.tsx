import { m } from '#/paraglide/messages'
import { LegalBlockView } from './LegalBlockView'
import type { LegalDocument } from '../legalDocument'

/** A legal text: its title and date, the list of its sections, then the sections. */
export function LegalArticle({ document }: { document: LegalDocument }) {
  return (
    <article className="flex flex-col gap-8 text-[15px] leading-relaxed text-pretty">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight text-balance">
          {document.title}
        </h1>
        <p className="text-muted-foreground text-sm">
          {document.updated.label}{' '}
          <time dateTime={document.updated.iso}>{document.updated.date}</time>
        </p>
      </header>
      <div className="flex flex-col gap-3">
        {document.intro.map((block, index) => (
          <LegalBlockView key={index} block={block} />
        ))}
      </div>
      <nav
        aria-labelledby="legal-contents-heading"
        className="bg-card rounded-xl border px-5 py-4"
      >
        <h2 id="legal-contents-heading" className="mb-2 text-sm font-semibold">
          {m.legal_contents()}
        </h2>
        <ol className="text-muted-foreground flex list-decimal flex-col gap-1 pl-5 text-sm">
          {document.sections.map((section) => (
            <li key={section.id}>
              <a
                href={`#${section.id}`}
                className="hover:text-foreground focus-visible:ring-ring rounded-sm outline-none focus-visible:ring-2"
              >
                {section.heading}
              </a>
            </li>
          ))}
        </ol>
      </nav>
      {document.sections.map((section) => (
        <section
          key={section.id}
          id={section.id}
          aria-labelledby={`${section.id}-heading`}
          className="flex scroll-mt-6 flex-col gap-3"
        >
          <h2
            id={`${section.id}-heading`}
            className="text-lg font-semibold tracking-tight"
          >
            {section.heading}
          </h2>
          {section.blocks.map((block, index) => (
            <LegalBlockView key={index} block={block} />
          ))}
        </section>
      ))}
    </article>
  )
}
