// Who runs moveinly, as the legal texts name it. The owner fills these in before the texts go
// live (decision of 2026-12-01: placeholders, nothing invented). A test checks that every legal
// text names all three, so a filled-in value reaches every page at once.

/** The operator: a person's or a company's name and address. */
export const OPERATOR = '[OPERATOR]'
/** The operator's Czech business identification number. */
export const ICO = '[IČO]'
/** The address people write to about their data and these terms. */
export const CONTACT_EMAIL = '[E-MAIL]'

export const PLACEHOLDERS = [OPERATOR, ICO, CONTACT_EMAIL] as const
