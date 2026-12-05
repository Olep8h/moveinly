// H1 plays from the first paint, before React runs. The page is prerendered with the plan as it
// ends; this script, in the page's head, marks `<html data-reveal>` once per visit (session
// storage), and the rules in `styles.css` play the picture's CSS animations under that mark. Under
// reduced motion, on a later visit, or with storage blocked there is no mark: the plan shows as it
// ends. A click, a tap or a key ends it at once (the mark goes, so the animations go); so does the
// end of the reveal.
import { REVEAL_TOTAL_MS } from './timeline'

/** The attribute the script sets on `<html>`. */
export const REVEAL_MARK = 'data-reveal'

/** Session storage: the reveal has played in this visit. */
export const REVEAL_KEY = 'moveinly:home-reveal'

const mark = JSON.stringify(REVEAL_MARK)

/** Inline, so it runs before the first paint. */
export const REVEAL_MARK_SCRIPT = `try{if(!matchMedia('(prefers-reduced-motion: reduce)').matches&&sessionStorage.getItem(${JSON.stringify(REVEAL_KEY)})===null){sessionStorage.setItem(${JSON.stringify(REVEAL_KEY)},'1');var r=document.documentElement;r.setAttribute(${mark},'');var e=function(){r.removeAttribute(${mark});removeEventListener('pointerdown',e,true);removeEventListener('keydown',e,true)};addEventListener('pointerdown',e,true);addEventListener('keydown',e,true);setTimeout(e,${REVEAL_TOTAL_MS + 100})}}catch(x){}`
