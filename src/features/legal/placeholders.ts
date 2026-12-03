// Who runs moveinly, as the legal texts name it (filled in by the owner on 2026-12-01). A test
// checks that every legal text names all three, so a change here reaches every page at once.

/** The operator: a person's or a company's name and address. */
export const OPERATOR = 'Oleh Panov'
/** The operator's Czech business identification number. */
export const ICO = '19435134'
/** The address people write to about their data and these terms. */
export const CONTACT_EMAIL = 'oleg.p.rambler1@gmail.com'

export const PLACEHOLDERS = [OPERATOR, ICO, CONTACT_EMAIL] as const
