import { emailParts } from '../emailParts'

/**
 * An e-mail address that wraps only before its "@" (a `<wbr>` there, each part kept whole), so a
 * narrow column never splits a name or a domain in the middle.
 */
export function EmailText(props: { email: string }) {
  const parts = emailParts(props.email)
  return (
    <>
      <span className="whitespace-nowrap">{parts[0]}</span>
      {parts.length === 2 && (
        <>
          <wbr />
          <span className="whitespace-nowrap">{parts[1]}</span>
        </>
      )}
    </>
  )
}
