// The home page's guest buttons from the first paint. The page is prerendered, the same for
// everyone, and React shows the buttons only once it runs; this script, in the page's head, marks
// `<html data-guest>` before the body is painted when this browser remembers no signed-in account,
// and a rule in `styles.css` shows the guest's row under that mark. Once React knows who is there,
// it clears the mark and decides itself (`HomeActions`). Without JavaScript a `<noscript>` rule
// shows the row (`GuestActions`).
import { REMEMBERED_ACCOUNT_KEY } from '#/features/account/rememberedAccount'

/** The attribute the script sets on `<html>`. */
export const GUEST_MARK = 'data-guest'

/** Inline, so it runs before the first paint; blocked storage is a guest's, as in `useHomeVisitor`. */
export const GUEST_MARK_SCRIPT = `try{if(localStorage.getItem(${JSON.stringify(REMEMBERED_ACCOUNT_KEY)})===null)document.documentElement.setAttribute(${JSON.stringify(GUEST_MARK)},'')}catch(e){document.documentElement.setAttribute(${JSON.stringify(GUEST_MARK)},'')}`

/** Takes the mark off `<html>`: React shows the right buttons from now on. */
export function clearGuestMark(
  root: Pick<Element, 'removeAttribute'> = document.documentElement,
) {
  root.removeAttribute(GUEST_MARK)
}
