# The start of a project: three ways, a template, hints

Stage 3 of `docs/plans/2026-12-16-first-users-feedback.md`. Status: accepted by the owner 2026-12-16 (the box with "divide it with
walls", ceiling 2.6 m, the order template, picture, scratch, no guest editor for now). Slices 3.1 and 3.2 are built, see "As built".

## 1. Three ways, the same weight

`/projects/new` already asks "How do you want to start?" with two cards (`StartChoice`: the plan card, `DrawCard`). It gets a third, and the
order is by how little a person must know:

1. **From the size of your flat** (new, the template).
2. **From a picture of the plan**: the card as it is today. It already shows the honest state (ask, waiting, approved with
   attempts left, not approved), never a dead button.
3. **From scratch.**

When the picture feature is off, two cards stay. An empty project offers the same three over the empty plan, in place of today's
single entry (`EditorPictureEntry`), until the first room is there.

## 2. The template

| Field | | Why |
|---|---|---|
| Area, m² | required, 15 to 300 | It is in every contract |
| Layout | cs: 1+kk, 1+1, 2+kk … 4+1, other; en: studio, 1 to 4 bedrooms, other | Gives the list of rooms for the next step; "other" gives no list |
| Outer width, m | optional | Without it the sides are 4 : 3; a handle on the preview changes them, the area stays |
| Ceiling, m | 2.6 | see below |

**The area and the box agree exactly.** By the Czech rule
([decree 366/2013, § 3](https://www.tzb-info.cz/pravni-predpisy/narizeni-c-366-2013-sb-o-uprave-nekterych-zalezitosti-souvisejicich-s-bytovym-spoluvlastnictvim))
a flat's floor area is everything inside its outer walls, the inner walls' footprint included, balconies not. That is
the inner contour of our box. One line under the field says so: "As in your contract, without the balcony."

**Ceiling 2.6 m.** It is our default today. The Czech minimum for living rooms is 2.5 m
([decree 146/2024](https://www.zakonyprolidi.cz/cs/2024-146)), so 2.6 is close to the low end. If we guess too low, we warn about a
wardrobe that would have fitted; if we guess too high, we promise one that will not. The first mistake is cheaper.

### What it creates

- **A. One box, then "divide it with walls" (recommended).** Always true, and dividing a room with a wall exists (`splitRoomByWall`,
  `divideIfAcross`). Cost: the person still draws three to six walls.
- **B. A rough layout from the disposition.** Looks finished at once, but two flats "2+kk, 54 m²" differ in where the door, the
  windows and the bathroom are. Moving wrong walls is harder than drawing right ones, and a wrong plan undermines "will it fit".
- **C. A now, B later as "Suggest a layout".** Decide after the numbers of stage 2 show how many boxes are left undivided.

Recommended: **A, with C left open.**

### After the box

A small panel over the plan: "Divide it with walls". It lists the rooms the layout implies (for 2+kk: living room with a kitchen,
bedroom, bathroom, hall), the wall tool is already on, and the sentence says what to do: "Draw a wall from one side to the other."
Every new room offers those names. The list ticks off as rooms get their names; "Done" or the first piece of furniture closes it.
It works from the keyboard: Enter adds a wall, the arrows move it, as today.

The box is one ordinary room. Creating it is one undo step, back to the empty plan (the way `applyPlanDraft` does it). No change of the plan schema.

## 3. Hints while working

**Labels at the cursor**, after SketchUp. Today a wall or a room being drawn shows its length, and a dragged piece pulses where it catches, but
nothing says *what* it caught. New: one short label beside the length, the strongest only:

| Label | When |
|---|---|
| Corner | the point is on a corner |
| Middle of the wall | new snap target |
| On the wall | the end joined a wall |
| In line with the corner | one axis matches, with a thin dashed line to it |
| Straight, Square to the wall | the angle was straightened |

`snapInPlanWithTargets` says today only *that* an axis caught something; it must also say what, which is most of the work. Text and a mark, never
only colour. The live region gets the result when the point is placed, not every move.

**Typing a length while drawing.** Digits open a field beside the cursor; Enter finishes. A rectangle takes two, "4 × 3". The label says
so the first time: "Type a length, then Enter".

**Tape measure (key M).** Two clicks, the distance between them, with the same snapping; walls and furniture catch by their edges, so
table to wall is the gap between them. From the keyboard: with a piece selected, M measures from it to the next thing, N to the one after. Escape
clears it; nothing is saved. It answers "will I get past the table".

**A first-run tour**, four steps, each pointing at the real thing: where the rooms are drawn, how to type an exact length, where the
furniture is, where help is. Skip at any step, again from the `?` dialog. Remembered in the account beside the flags of "Getting started" (a column, so a
migration), so it does not return on the tablet.

**How it sits with what exists.** "Getting started" stays the list across the whole product (five steps, per account); the tour explains the screen once;
`Hint` stays the one line about the current tool. The empty plan's hint becomes "Draw the first room, or start from the size of your flat".
While the tour or the dividing panel is open, `Hint` is silent: one voice at a time.

**Phones.** The template works (a form). Dividing needs drawing, which the phone's editor does not have: there the box is made and the page says
to go on at a computer.

## 4. Slices

| Slice | What | Size |
|---|---|---|
| 3.1 | Three cards, the template, one undo, empty states, events | M |
| 3.2 | The panel "Divide it with walls" | M |
| 3.3 | Tape measure | S |
| 3.4 | Labels at the cursor | M |
| 3.5 | Typing a length while drawing | M |
| 3.6 | The tour | S |

3.1 and 3.2 are the point of the stage and go out together; the rest one by one.

## As built (3.1 and 3.2)

- `/projects/new?start=size` is the form; the choice is the page without it. "New project" always goes to the choice, also while the picture
  is off (then two cards). `/editor` still opens the latest project.
- The shape is changed by a slider under the outline, not by a handle on it: the same control works with a mouse, a finger, the arrow keys and a
  screen reader. A width that is typed moves it, and the other way round.
- The box goes to the editor the way a draft from a picture does (`handOffDraft`, with the flat's `layout`), so it is one undo step, and only
  a blank plan takes it.
- The panel stands at the bottom of the plan in place of the hint line and says the notices itself. A wall that stops short gets the
  button "Extend and divide" there. The names are buttons: one names the selected room. "Other" offers the usual names and is never finished by
  itself. It lives through a reload of the tab (`moveinly:divide` in `sessionStorage`), and closes by "Done" or with the first piece of furniture.
- On a phone there is no panel: the message says that walls are drawn on a computer or a tablet.
- Events (accounts): `start_template`, `start_picture`, `start_scratch` (which way was taken), `plan_picture_requested`, `template_created`.

## As built (3.3 to 3.6)

- **Tape (M).** Two clicks; the ends catch corners, walls, furniture. The tape goes square to the wall it started from when it is nearly so. With a piece
  selected, M measures from it to the nearest thing; N and Shift+N go on to the next, Escape gives the piece back. The line at the bottom says what was
  measured and how long it is, so a screen reader hears it. It changes nothing on the plan and is not in the history. Not on a phone.
- **What is caught** is written beside the point while a wall or a room is drawn: corner, middle of the wall, on the wall, in line with the corner, square
  to the wall, straight. The middle of a wall is a new thing to catch, for walls only. Not built: names while furniture is dragged (it has its
  guides), and speaking the names (they follow the pointer, which a screen reader's user does not use here).
- **Typing a length.** A click starts a shape, the pointer shows it, a digit opens a small field beside it: "317,5" for a wall, "400 × 300" for a room;
  Enter finishes it. Dragging works as before. The letters of the Czech digit row count as digits. While a shape is open, 2 and 3 do not switch the view.
- **The tour.** Four cards (drawing, exact length, furniture, help), on a computer or a tablet, the first time an account opens a project. Any way of closing it ends
  it for good (`account_settings.editor_tour_seen`, migration 0012); "Show the tour again" is in the list of keys. If the account cannot be asked,
  it stays away. While it is open, the hint line and "Divide it with walls" wait. The tour also opens once for accounts that existed before it.

## Questions for the owner (answered 2026-12-16)

1. A with C left open (recommended)?
2. The template first, the picture second (recommended while it is a beta by approval), or the picture first?
3. Should a guest be able to try the editor without an account, and be asked to sign up when saving? It reverses the decision of
   2026-11-30 and is bigger than this whole stage. Recommended: not now; decide after the first weeks of `welcome_viewed` against `signed_up`.
