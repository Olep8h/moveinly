// An e-mail address in a narrow column breaks only before its "@", never in the middle of a
// name. Pure.

/** The address split before its last "@"; the whole address alone when it has none. */
export function emailParts(email: string): [string] | [string, string] {
  const at = email.lastIndexOf('@')
  return at <= 0 ? [email] : [email.slice(0, at), email.slice(at)]
}
