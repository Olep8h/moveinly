# Dimension lines and the plan as a PDF

Owner, 2026-12-16: "11. Да, после этапа 4" (both ideas of `2026-12-16-ideas-from-sweet-home-and-sketchup.md`).
Built in the night of 2026-12-16/17 on `feat/plan-pdf` with the recommended variants **1А + 2А + 3Б**.
**Confirmed by the owner on 2026-12-17**, with the two answers below; goes into the next release.

A sample: `docs/superpowers/specs/2026-12-17-plan-pdf-sample.pdf` (a made-up flat).

## What a person gets

"Export" in the project's bar (on a phone "⋯", on the projects page the card's "⋯") has "Plan as PDF"
beside "Export to file". One file comes down:

1. **The overview**: the whole flat with furniture, the name and area of each room, the length of
   its sides and the flat over its outer walls. A4 at 1 : 50, else A4 at 1 : 75, then A3 at 1 : 50; a house goes to 1 : 100.
2. **A sheet for each room** (always A4, 1 : 20 to 1 : 100, as large as it fits): every side cut at its
   doors, windows and partitions, and its whole length; numbered furniture and lettered openings; beside
   it the list with sizes, the linked product and its shop, the size of doors and windows, sills, the ceiling.

Every sheet has a scale bar, so the scale can be read off a print at another size too.

## The variants

### 1. Where dimension lines live

| | What | For | Against |
|---|---|---|---|
| **1А (built)** | Worked out from the plan, shown only in the PDF | No work for the person; nothing to keep in step; no schema change, so no rollback limit | A size nobody thought of (from a pillar to a socket) cannot be added |
| 1Б | Drawn by the person on the plan and stored | Any size at all | Schema 9 with a migration; a tool, handles, undo, locks, a phone view; the lines go stale when walls move unless they are tied to them |
| 1В | Both | The most complete | All of 1Б's work |

Cost of changing: `dimensions.ts` gives `DimensionLine`s and the drawing does not ask where they came from.
1Б adds a second source of the same type (and its editor part, about the size of the tape measure). Nothing
of 1А is thrown away.

### 2. Where the file is made

| | What | For | Against |
|---|---|---|---|
| **2А (built)** | In the browser, with a library | Exact scale, one press, the same on a phone, nothing leaves the device | 172 KB (compressed) more, loaded only when the menu is opened |
| 2Б | The browser's print of a page | No library | Scale and margins are the browser's to change; on an iPhone three more steps; each browser prints differently |
| 2В | On the server | Nothing to load | 10 ms of CPU a request on the free plan: not possible there; the plan's data in one more place |

Cost of changing: the sheets are plain data (`sheet.ts`: lines, polygons, texts in millimetres of paper).
Only `renderPdf.ts` (140 lines) knows the library. 2Б would draw the same shapes as SVG.

The library, measured on 2026-12-16 (bundled, minified, gzip):

| Library | Size | Czech letters | Last release |
|---|---|---|---|
| **jsPDF 4.2.1 (chosen)** | 134 KB | built in, from a TrueType file | 2026-03 |
| @pdfme/pdf-lib 6.2.8 | 593 KB | with fontkit (counted in) | 2026-12 |
| pdf-lib 1.17.1 | 546 KB | with fontkit (counted in) | 2022 |

Fonts: Inter Regular and SemiBold cut down to Latin (Czech, Slovak and their neighbours) and Cyrillic, 19 KB
each compressed (`src/features/planPdf/fonts/README.md` says how they were made). Other scripts print "?".
jsPDF's parts for HTML and SVG (html2canvas, canvg, dompurify) are not installed.

### 3. What is in it

| | What | For | Against |
|---|---|---|---|
| 3А | The overview alone | One page | Sizes of openings do not fit on it; a fitter asks again |
| **3Б (built)** | The overview, then each room with its list | What a fitter, a kitchen studio or a painter needs | 5-7 pages for a usual flat |
| 3В | 3Б and the shopping list with prices | Everything in one file | The price one pays is not for a fitter to see: it should be a choice, so a dialog before the file |

Cost of changing: `planSheets.ts` lists the sheets: 3А drops one line, 3В adds one sheet of rows with the
list that is there (`lists.ts`) and a checkbox.

## Where a size is written

Over the middle of its stretch, away from the wall. Where that place is taken (two sides meet in a niche, a
stretch is narrower than its number) it goes to the cheapest free place by its line, with a thin line back to
the stretch: never over another number, a wall, a column or a mark while there is another place, and not over the
room's floor from outside (`placeNumbers.ts`; the prices are the list at its top). A test holds the sample flat,
which has such a niche, to "no number over a number or a wall".

## The owner's answers (2026-12-17)

1. **A4 at 1 : 75 before A3**: a flat of about 50 m² prints at home. The exact sizes are on the rooms' sheets.
2. **The event `plan_pdf_made`**: yes, the first time for an account, with its words in the privacy policy.

## Not in it

- Distances of furniture from the walls, sockets, the plan image under the plan.
- Columns are drawn but not measured.
- Two sides in one line (a corner point in the middle of a straight wall) are measured one by one.
