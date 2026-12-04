// A page that outlived a deploy. The app's files have hashed names (`/assets/index-<hash>.js`), and
// a deploy removes the old ones at once, while for a few seconds Cloudflare may still serve the
// old page that names them (measured on the preview, 2026-12-04), and a tab opened before the
// deploy names them for good. Such a page asks for a file that is gone (404), its code never
// runs, and it stays blank. This script, inline in every page's head so it is there before any of
// those files, reloads the page once when one of the app's own files cannot be had because of a
// deploy; a second reload within a minute shows a line with "Reload" instead, so a broken deploy
// never loops.
// Whether a deploy is the cause it asks the server: the page the server serves now, and the entry
// that page names. Another entry than this page's, and there: a new version is out whole, reload.
// An entry that is not there (404): a deploy under way, ask again in a while (a reload at once
// landed in the same few seconds on the preview and failed again). This page's own entry, and
// there: no deploy, the network lost a file, and the app says so itself (its "Try again"); nothing
// is reloaded. Offline: nothing.
// (TanStack Router reloads a route's own missing file by itself; this covers the page's entry,
// its static imports and the parts loaded lazily through Vite's preload helper.)

/** Session storage: when this tab last reloaded for a missing file (milliseconds since 1970). */
export const STALE_RELOAD_KEY = 'moveinly:stale-reload'

/** No second automatic reload within this time of the last one. */
export const STALE_RELOAD_GAP_MS = 60_000

/** How many times it asks whether the new version is whole before it reloads anyway. */
export const STALE_RELOAD_TRIES = 15

/** The wait between two of those questions (so 30 s at most in all). */
export const STALE_RELOAD_WAIT_MS = 2000

/** What the line says when the page will not reload by itself, in the page's language. */
export interface StaleNotice {
  text: string
  action: string
}

const NOTICE_STYLE =
  'position:fixed;left:16px;right:16px;bottom:16px;z-index:2147483647;display:flex;gap:12px;align-items:center;justify-content:space-between;max-width:560px;margin:0 auto;padding:12px 16px;background:#fff;color:rgba(0,0,0,.95);border:1px solid rgba(0,0,0,.1);border-radius:12px;box-shadow:0 4px 18px rgba(0,0,0,.08);font:15px/1.4 Inter,"Inter Fallback",system-ui,sans-serif'
const BUTTON_STYLE =
  'flex:none;padding:6px 14px;border:0;border-radius:4px;background:#0075de;color:#fff;font:inherit;font-weight:600;cursor:pointer'

/** The script, as the page's head runs it. */
export function staleChunkScript(notice: StaleNotice): string {
  const json = JSON.stringify
  return `(function(){var K=${json(STALE_RELOAD_KEY)},G=${STALE_RELOAD_GAP_MS},busy=false;
function show(){var b=document.body;if(!b){document.addEventListener('DOMContentLoaded',show);return}
var d=document.createElement('div');d.setAttribute('role','alert');d.style.cssText=${json(NOTICE_STYLE)};
var p=document.createElement('p');p.textContent=${json(notice.text)};p.style.cssText='margin:0';
var r=document.createElement('button');r.setAttribute('type','button');r.textContent=${json(notice.action)};r.style.cssText=${json(BUTTON_STYLE)};
r.addEventListener('click',function(){location.reload()});d.appendChild(p);d.appendChild(r);b.appendChild(d)}
function path(u){try{var x=new URL(u,location.href);return x.origin===location.origin?x.pathname:null}catch(e){return null}}
function entry(){var s=document.querySelector('script[type="module"][src*="/assets/index-"]');return s?path(s.src):null}
function reload(){var now=Date.now();
try{if(now-(Number(sessionStorage.getItem(K))||0)<=G)return show();sessionStorage.setItem(K,String(now))}catch(e){return show()}
location.reload()}
function stale(){if(busy)return;busy=true;check(${STALE_RELOAD_TRIES},false)}
function check(n,seen){if(n<=0){if(seen)reload();else busy=false;return}
function later(){setTimeout(function(){check(n-1,seen)},${STALE_RELOAD_WAIT_MS})}
fetch(location.href,{cache:'no-store'}).then(function(r){return r.text()}).then(function(h){var m=/\\/assets\\/index-[\\w-]+\\.js/.exec(h);
if(!m)return 'wait';var mine=m[0]===entry();return fetch(m[0],{cache:'no-store'}).then(function(r){
if(!r.ok){seen=true;return 'wait'}return mine?'fine':'reload'})}).then(function(a){
if(a==='reload')reload();else if(a==='fine')busy=false;else later()},function(){busy=false})}
window.addEventListener('error',function(e){var t=e.target,u=t&&(t.tagName==='SCRIPT'||t.tagName==='LINK')?path(t.src||t.href):null;
if(u&&u.indexOf('/assets/')===0)stale()},true);
window.addEventListener('vite:preloadError',function(){stale()});
window.addEventListener('unhandledrejection',function(e){var m=e.reason&&e.reason.message;if(typeof m==='string'&&/^(Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed)/.test(m))stale()})})()`
}
