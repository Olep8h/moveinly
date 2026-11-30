# Projects under an account, and a first visit that shows the way (review 2026-11-30, group 0.2)

Status: approved by the owner on 2026-11-30 (home B; the calls marked "my call" accepted). Built in two parts: first without a look (session, ownership, sign-out, no silent moving, the pending quiz), then the screens. Decision: `docs/PLAN.md`, 2026-11-30 ("Проекты только с аккаунтом").

## Why

- After signing out, the projects of the account stayed on the screen. Anyone at the same computer saw them. The owner wants the usual model: projects belong to an account and are seen only while it is signed in.
- A new visitor today lands in an editor full of controls ("the cockpit of an old plane") and does not know where to start. The owner wants the way shown in steps, with pictures and motion, and almost no text: taste → account → project → furniture → a real product → the catalogue.
- The style quiz stays open to everyone: it is the friendly first step and needs no account.

## Goals

1. Signed out, no project is shown or opened: `/projects`, `/projects/$id` and `/editor` show the welcome (below) with "Create account" and "Sign in", and come back to where the person was going (`/account?next=`).
2. Signing out takes the account's projects out of this browser, without losing work that has not reached the account yet.
3. Projects made in this browser before this change (no account) are not lost: at the first sign-in the person is asked to move them into the account.
4. The quiz works signed out. Its result is kept in the browser and saved to the account as soon as the person has one.
5. A first visit shows the steps: on the home page (for everyone), and as a short strip on the welcome screen. After the first sign-in, an empty projects page leads to the first project, and a small "getting started" list follows the person through the next steps until they are done or dismissed.

## Non-goals

- No new sign-in methods, no change to the auth service or the gate.
- No offline sign-in for a new device. A device that was signed in keeps working offline (below).
- No sharing of projects between accounts.
- No tour with pop-ups over the editor's controls (heavy, and it breaks with every layout change). The steps live on the home page, the welcome screen and the checklist.

## Anti-goals (a failure even if it "works")

- Work lost on sign-out, or a project silently moved into the wrong account.
- An offline person who was signed in being treated as signed out and locked out of their own plans.
- Walls of text. Each step is a picture or a short loop and a few words.

## Approaches considered

- **A. Projects only with an account** (picked by the owner): one model, the usual one, simple to explain.
- B. A guest draft: one project without an account, moved into the account on sign-up. Lower barrier, but two modes in code and tests. Not picked.

## Design

### Who is signed in, and when we do not know

- Today `fetchSession` returns null both for "nobody" and for "the service did not answer". That would lock an offline person out.
- New: the session has three answers: a user, nobody, or unknown. "Unknown" uses the last account this browser saw (remembered in `localStorage`: id and e-mail only). The editor and the projects work as signed in; sync waits until the service answers. The server still checks every request, so nothing is opened on the server by this memory.
- Signing out forgets the remembered account.
- "Nobody" is the service's own answer: 200 with no user, or 401. Anything else (no network, a timeout, 5xx, an answer that does not parse) is "unknown". (My call.)
- **The session ended without our sign-out** (it expired, was revoked, or the person signed out in another tab or device): the service says "nobody" while the browser remembers U. Nothing can be sent without a session. So:
  - U's projects that are fully in the account are removed from this browser;
  - unsent ones stay, hidden, until U signs in again;
  - the person sees the welcome screen;
  - nothing is lost.

  The check runs wherever the session is asked (page load, focus), not only in the sign-out action. (My call.)

### Projects belong to an account in this browser

- Each project in the browser database belongs to an account, by its sync state (`SyncState.ownerId`), or to nobody (made before this change, or never sent).
- Signed in as U, the list and the editor show U's projects only. Projects held for another account, and projects of nobody, are never shown, opened, sent or fetched while U is signed in. Nobody's projects reach an account only through the dialog below.
- The sync engine filters by owner: it works on U's projects and ignores the rest. The "other account" stop (`holdsOtherAccount`, the banner) and `detach` go: with projects scoped by owner, two accounts on one browser no longer meet. Closing an account removes that account's projects from the browser instead of detaching them. (My call: it follows from "never shown, sent or fetched"; detaching turned one person's projects into another's.)
- A new project made while signed in is U's at once: it gets a sync state with U as owner before its first save, so it can never become "nobody's".

### Signing out

1. The page sends everything that has something to send (`pushAll`).
2. If all of U's projects are in the account: the sign-out request goes first, while the account is still remembered; once it went through, they are removed from this browser (plans, pending saves and sync states; image files go with the next `sweepImages`) and the remembered account is forgotten. A failed request removes nothing. If the page stops before the removal, the ended-session check does it at the next load. The person lands on the welcome screen.
3. If some could not be sent (offline, conflict, refused): a dialog names them, and offers:
   - "Try again";
   - "Sign out and keep them here": they stay in this browser, hidden, until U signs in here again and they are sent. Everything else of U's is removed as in step 2;
   - "Stay signed in" (the default focus).
   Nothing is deleted that is not on the server.
4. If the sign-out request fails, the person is told so and stays signed in (done 2026-11-30).

### First sign-in with projects of nobody

- The trigger is a state, not an event: someone is signed in and the browser holds projects of nobody. So people already signed in when this ships are asked too. Any account signed in on this browser is asked; the first one to say "Move" takes them.
- A dialog: "Move these projects into your account?", each with its picture and name, all ticked.
- "Move" sends the ticked ones into U's account. "Not now" leaves them as they are, hidden, and the question comes back in the next browser session (not on every page). (My call.)
- Unticked projects stay nobody's. My call: no "delete" in this dialog; deleting stays in the project's own menu.
- Today the sync sends projects of nobody to the account of whoever signs in, silently. That stops: only the dialog moves them.

### The quiz signed out

- The quiz runs to the result without an account. The answers go to `sessionStorage` (`pending-taste`, with the quiz version): they last for this tab's visit, not for the next person at the same computer.
- The result screen says "Create an account to keep your style", with the two buttons, and `next` back to where they were going.
- A pending result is saved to the account only at a sign-in or sign-up started from those buttons in the same visit, then forgotten. One of an older `QUIZ_VERSION` is dropped. It replaces a profile the account already has: the person has just taken the quiz, so it is the newer one. (My call, all three.)
- The catalogue's "By taste" and the account page read the account's profile as today.

### Welcome and the steps

- **Home page** (`/`, `/cs`, prerendered, the same for everyone): the steps as a sequence of short visual blocks, each a picture or a looped animation and one line:
  1. your style;
  2. an account;
  3. a project, which is the plan of the flat;
  4. furniture with real sizes;
  5. a real product by link;
  6. the catalogue, with what fits the place.

  One call to action: "Start with your style" (the quiz). A second, quieter one: "Sign in".
- **Welcome screen** (signed out on `/projects`, `/projects/$id`, `/editor`): the same six steps as a compact strip of icons, "Create account" (primary), "Sign in", "Take the style quiz first".
- **Empty projects page** (signed in, no projects): one big "Create your first project" with a picture of an empty plan becoming a furnished one.
- **Getting started list** (signed in): a small card on the projects page and a button in the editor's header. Five ticks:
  - style taken;
  - project made;
  - an item placed;
  - a product added;
  - something chosen from the catalogue.

  Each is ticked by what the person has really done (worked out from the account and the plans, not stored clicks):
  - the style by the account's profile;
  - a project by the account's projects;
  - an item by any project's items;
  - "a product added" by any product, by link or by hand.

  "Chosen from the catalogue" cannot be read from a plan: a product does not say where it came from. So "Choose" and "Put on a plan" set a flag in the account. The flag, and "dismissed", live in `account_settings`, so they follow the person to another device. This is one migration, shipped with the catalogue migration of group 1. (My call.)

  The list is dismissable, and it disappears when all five are done.
- Motion follows the catalogue's rules: `transform` and `opacity` only, nothing under reduced motion, pictures with a fixed size (no layout shift). Copy in English and Czech, a few words per step.
- Mockups come first: the owner picks the look before any code of the welcome, the home page steps, the checklist and the dialogs. Mockups: https://claude.ai/artifact/YAToYXQeybQvbkoLA3hFzD (home A as a scrolling story, home B as one stage with six steps, the welcome, the first sign-in with the checklist, the two dialogs).
- The parts with no look of their own can start before that (my call):
  - the three-way session;
  - projects scoped by owner;
  - removal on sign-out;
  - the end of silent moving;
  - the pending quiz result.

### Closing an account

Unchanged, except that the projects in this browser go too: they were the account's.

## Constraints

- Every message key in `en` and `cs`. The home page stays prerendered: nothing on it depends on the session.
- Browser tests: the default fixture stays signed out, so it now shows the welcome. Editor tests get a fixture that signs in a fake user and answers `/api/projects` from memory. About 24 spec files change their setup line, not their steps.
- No new dependencies. Pictures for the steps are static files (WebP or SVG) made for the mockups; the loops are Motion in a lazy chunk or CSS.

## Left to the builder

- Where the remembered account and the pending quiz live in code (`src/features/account`, `src/features/taste`), and their exact keys.
- The order of removal on sign-out, as long as nothing is removed before the server has it.
- Test names, file splits (one component per file).

## Open for the owner

- Home A or home B, and any change to the welcome, the checklist and the dialogs (mockups above).
- The calls marked "my call" above.
