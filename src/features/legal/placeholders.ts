// Who runs moveinly, as the legal texts name it (filled in by the owner on 2026-12-01). A test
// checks that every legal text names all four, so a change here reaches every page at once.

/** The operator: a person's or a company's name. */
export const OPERATOR = 'Oleh Panov'
/**
 * The operator's place of business, as the trade register has it (ARES, checked 2026-12-04;
 * § 435 of the Civil Code asks for it beside the name and the IČO).
 */
export const ADDRESS = 'Libušino údolí 511/58, Pisárky, 623 00 Brno'
/** The operator's Czech business identification number. */
export const ICO = '19435134'
/**
 * The address people write to about their data and these terms (since 2026-12-10; Cloudflare
 * Email Routing passes it on to the owner's mailbox).
 */
export const CONTACT_EMAIL = 'hello@moveinly.app'

export const PLACEHOLDERS = [OPERATOR, ICO, ADDRESS, CONTACT_EMAIL] as const
