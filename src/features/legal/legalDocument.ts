// The legal texts (privacy policy, terms of use) as data: one document per page and language,
// rendered by `LegalArticle`. Long copy does not fit the message catalogs (one key per sentence
// would scatter a text a reader has to follow as a whole), so each language is its own module
// under `content/`, and a test keeps the two languages in step (same sections, same placeholders).

/** A page of this app a legal text may link to. */
export type LegalLinkTarget = '/privacy' | '/terms' | '/account' | '/style'

/** A page elsewhere a legal text may link to (a provider's terms, an official list): https only. */
export type ExternalLink = `https://${string}`

/** A piece of running text: plain, a link to a page of the app, or a link to another website. */
export type Inline =
  | string
  | { text: string; to: LegalLinkTarget }
  | { text: string; href: ExternalLink }

/** A paragraph or a list item: one string, or text with links in it. */
export type LegalText = string | ReadonlyArray<Inline>

/** A paragraph, or a bulleted list. */
export type LegalBlock = LegalText | { list: ReadonlyArray<LegalText> }

export interface LegalSection {
  /** The anchor of the section (`#cookies`); the same in every language. */
  id: string
  heading: string
  blocks: ReadonlyArray<LegalBlock>
}

export interface LegalDocument {
  title: string
  /** When the text last changed: the words before the date, the date as the language writes it, and as `YYYY-MM-DD`. */
  updated: { label: string; date: string; iso: string }
  intro: ReadonlyArray<LegalBlock>
  sections: ReadonlyArray<LegalSection>
}

/** Every inline piece of a text, for tests and for walking a document. */
export function inlinesOf(text: LegalText): ReadonlyArray<Inline> {
  return typeof text === 'string' ? [text] : text
}

/** The whole document as plain text: what a reader sees, links by their words. */
export function plainTextOf(document: LegalDocument): string {
  const ofText = (text: LegalText) =>
    inlinesOf(text)
      .map((inline) => (typeof inline === 'string' ? inline : inline.text))
      .join('')
  const ofBlock = (block: LegalBlock) =>
    typeof block === 'object' && 'list' in block
      ? block.list.map(ofText).join('\n')
      : ofText(block)
  return [
    document.title,
    `${document.updated.label} ${document.updated.date}`,
    ...document.intro.map(ofBlock),
    ...document.sections.flatMap((section) => [
      section.heading,
      ...section.blocks.map(ofBlock),
    ]),
  ].join('\n')
}

/** The pages a document links to, of the app and elsewhere, in order. */
export function linkTargetsOf(
  document: LegalDocument,
): ReadonlyArray<LegalLinkTarget | ExternalLink> {
  const ofText = (text: LegalText) =>
    inlinesOf(text).flatMap((inline) =>
      typeof inline === 'string'
        ? []
        : ['to' in inline ? inline.to : inline.href],
    )
  const ofBlock = (block: LegalBlock) =>
    typeof block === 'object' && 'list' in block
      ? block.list.flatMap(ofText)
      : ofText(block)
  return [
    ...document.intro.flatMap(ofBlock),
    ...document.sections.flatMap((section) => section.blocks.flatMap(ofBlock)),
  ]
}
