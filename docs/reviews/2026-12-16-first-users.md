# First users, round 1: the feedback and what we decided

Date: 2026-12-16. Source: the owner's notes after the first people tried the product, worked into a brief with a reviewer
(`docs/plans/2026-12-16-first-users-feedback.md`). The owner agreed to all five points and their order on the same day.
The notes are condensed; no number of people was recorded, so read them as observations, not as measurements.

## The feedback and the decisions

| # | What was seen | Decision | Stage | State |
|---|---|---|---|---|
| 1 | Almost nobody presses "Next step" in the home page's demo, least of all on a phone | The steps play by themselves once; anything the visitor does in the demo stops them; Pause / Play; none under reduced motion | 1 | built on `feat/home-demo-autoplay` |
| 1b | In step 1 "Your style" four plain tiles look like pictures that did not load | Four real photos from the quiz | 1 | built, same branch |
| 2 | The quiz does not tell enough: loft against Scandinavian minimal is a hard and poor choice | Better photos and a better mechanic | 4 | design: `docs/superpowers/specs/2026-12-16-quiz-v2-design.md`, waits for the owner |
| 3 | Sizes and the start of a project are hard for someone who opens the editor without reading (the owner had the same trouble) | Three equal ways to start, one of them a box of the flat's area; more hints while working | 3 | design: `docs/superpowers/specs/2026-12-16-project-start-design.md`, waits for the owner |
| 4 | Look at Sweet Home 3D and SketchUp and take what works | Labels at the cursor and a tape measure go into stage 3, the rest is a study | 3, 5 | `docs/superpowers/specs/2026-12-16-ideas-from-sweet-home-and-sketchup.md`, waits for the owner |
| 5 | We do not see where people drop off | Events without cookies, for guests too; **in production before paid ads and before the link goes to the realtor** | 2 | options: `docs/superpowers/specs/2026-12-16-guest-events-options.md`, waits for the owner |

Stage 2 goes before 3 and 4: without it nobody can tell whether the new start and the new quiz help.

## What the code says about it

- **The steps of 2026-12-04 stood still on purpose.** Then the timer was removed because people did not see why it stopped
  under the focus, and Pause confused them. The new version answers both: it stops only after something the person did, and
  Pause goes away with it.
- **On a phone the stage stands under the list of steps and the buttons**, below the first screen. The autoplay starts when
  the stage comes into view, so a visitor who never scrolls still does not see it. See the open question below.
- **A guest cannot start a project at all.** The brief speaks of guests "in a local project"; since 2026-11-30 projects live
  in an account, and `/projects`, `/editor` and `/catalog` show a guest an invitation to sign up. A guest's whole path is
  home page, quiz, sign-up. The editor's steps (a room, an item) are always an account's, and those are counted today.
  So the first unknown number is how many people the sign-up turns away.
- **The quiz's photos differ in more than style.** Seen side by side: several are close-ups of a corner in the dark (both
  small Japandi tables, the green sofa, the rattan lamp), three of the four industrial ones are the same loft, and the rustic
  ones are American houses. A person may be choosing light and a whole room against a dark detail.

## The order on a phone

Owner, 2026-12-16: on one column the stage stands above the list of steps, and the main button stays on the first screen.
Built: heading, buttons, stage, list. The main button is whole on the first screen from 320 × 568 up; on a Pixel 7 the whole
stage is too, on an iPhone 13 two thirds of it. Layout shift on a phone (Pixel 7, CPU 4x slower, slow 4G, 12 s with the steps playing):
0.0001, against 0 before, when the stage was off the screen; "good" ends at 0.1. The largest paint is the heading, as before
(2.07 s before, 2.08 s now in Czech, 1.66 s both in English).
