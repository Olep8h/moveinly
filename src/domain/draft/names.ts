// A room's name as the person should see it: without the number a developer's booklet gives it
// ("01 Hall", "1.02 Kuchyň", "A2.7.1 Obývací pokoj", "Ložnice (02.5.3)"). A name that is only a
// number stays as it is: the sheet calls the room so, and an empty name helps nobody.

/** A booklet's room code: "01", "1.02", "A2.7.1", "M4", "02-5". */
const CODE = String.raw`(?:\p{L}{1,2}\d+|\d+)(?:[./-]\d+)*`
const LEADING = new RegExp(String.raw`^${CODE}[.):]?\s+(?=\S)`, 'u')
/** A code in brackets at the end, when it cannot be the room's own number ("Bedroom (2)" stays). */
const TRAILING = new RegExp(
  String.raw`\s*\((?:\p{L}{1,2}\d+(?:[./-]\d+)*|0\d*(?:[./-]\d+)*|\d+(?:[./-]\d+)+)\)$`,
  'u',
)

export function roomName(raw: string): string {
  const name = raw.trim().replace(/\s+/g, ' ')
  const cleaned = name.replace(LEADING, '').replace(TRAILING, '').trim()
  return /\p{L}/u.test(cleaned) ? cleaned : name
}
