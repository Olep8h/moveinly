# Right panel of the editor: inventory (2026-12-01, branch feat/first-visit-polish)

> Slice 2 built (2026-12-02, `feat/panel-slice-2`): see `docs/superpowers/plans/2026-12-02-right-panel-slice-2.md`. The inventory below is the state before it.

Where: `PlanWorkspace.tsx` renders one `<aside>` at the top right, `w-64` (256 px), `max-h: 100% - 6rem`
(756 px at a 1440×900 window), scrolling. In it, top to bottom:
`SelectionPanel` → `ShoppingPanel` → `RoomsPanel` → `StructureLock` → `ItemsPanel` → `UnderlayPanel`.
The left side has the toolbar (top) and the furniture catalogue `CataloguePanel` (240 px, folds; folded by default under 1024 px).

Shortcuts: `keyboard/shortcuts.ts`. Menu: `SelectionMenu.tsx` + `menu/*MenuItems.tsx` (right click, long press, menu key, Shift+F10).
"Use" is **my estimate** for a person furnishing a flat (often / sometimes / rare / once), not measured.

## Selected item (sofa with a product): `ItemProperties` inside `PanelFrame` "Item"

| Block / field (label in `en.json`) | Shortcut | Menu | Use (estimate) |
|---|---|---|---|
| Name | - | - | sometimes |
| Width, cm / Depth, cm / Height, cm (read-only when "Size as the product") | resize handles on the plan, arrows on a handle | - | often (without a product), rare (with one) |
| Note "This size follows the product…" | - | - | shown with a product size |
| Above floor, cm (+ "Stands on: X. It moves with it.") | - | Stand on what is under it / Put on the floor | rare (stacking and catalogue set it) |
| Free under it, cm | - | - | rare (catalogue sets it for beds, tables) |
| Rotation, ° | Q / E (15°), Shift+Q / Shift+E (90°), rotate handle | Rotate 90° | often, but by key or handle; the field rarely |
| Shape: Rectangle / Round / Corner / U shape (+ cut side, cut width/depth, or arm width, back depth) | - | - | rare (the catalogue entry already has its shape) |
| Colour (8 swatches) | - | Colour › | sometimes |
| Do not warn about this item (checkbox) | - | - | rare |
| **Position**: centre X, centre Y | X, Y | Position › | sometimes |
| Position: against the wall left / right / above / below (4 icons) | - | Position › | sometimes |
| Position: To the wall on the left/right/above/below, cm (up to 4 fields) | - (the same numbers are written on the plan, read-only) | - | sometimes |
| Position: Line up with + What to line up + Line up | - | - | rare |
| **Product**: name, price · shop | - | - | often (looked at) |
| Open in the shop (+ "Partner link") | - | - | sometimes |
| Compare prices (Heureka / Google Shopping) | - | - | rare |
| Edit the product | B | Product… | sometimes |
| Unlink | - | - | rare |
| Find another in the catalogue | K | Find in catalogue | sometimes |
| Size as the product (checkbox) + note / does not fit / too tall | - | Size as the product | sometimes |
| Swap width and depth | - | - | rare |
| (no product) Add a product by link / Find in catalogue / Or one from the list | B / K / - | Product… / Find… / - | often before a product exists |
| Stand on what is under it | - | yes | rare |
| Put on the floor (only when above the floor) | - | yes | rare |
| Rotate 90° | Shift+E | yes | sometimes (mostly by key) |
| Duplicate | Ctrl+D | yes | sometimes |
| Lock / Unlock | L | yes | sometimes |
| Delete | Del, Backspace | yes | often (mostly by key) |

Panel-only today (no shortcut, no menu): Name, Free under it, Shape, Do not warn, wall distances, Line up with, Open in the shop, Compare prices, Unlink, Swap width and depth, Or one from the list.
Rendered height for this sofa (mockup at the real class sizes, `panels.html`, "Today"): the whole column is about 2 220 px in a 756 px window
(1 466 px out of sight); the item card alone is about 1 400 px of it.

## Other selections

| Selection | Blocks and fields | Shortcut | Menu |
|---|---|---|---|
| Room | Name, Area (read-only), Type (Indoor room / Balcony / Loggia / Terrace), Sides (wall / railing / none, outdoor only), Join with {name} | N walks; sizes and corners are edited on the plan | Join with {name}, Lock, Delete |
| Wall (free) | Length, Thickness, Divide the room here / Extend… | - | Divide…, Lock, Delete |
| Door / window / passage | Kind (Hinged / Sliding / Pocket / No door) or Type (Standard / To the floor), Width, Height, Sill height, From wall start, Opens (Into the room / Outwards), Flip hinge side, Open the other way, Duplicate | H, F, Ctrl+D | Kind ›, Flip…, Open the other way, Duplicate, Lock, Delete |
| Column | Shape (Rectangular / Round), Width, Depth, Rotation | Q/E, Shift+E, Ctrl+D | Duplicate, Rotate 90°, Lock, Delete |
| Every selection | Lock / Unlock, Delete, "Locked with the room or wall it is in." | L, Del | yes |

These cards are short (5-9 rows); the overload is the item card plus the plan-wide cards under it.

## Always under the selection (also with nothing selected)

| Block | What it holds | Shortcut | Menu | Use (estimate) |
|---|---|---|---|---|
| Shopping list | "Products: N · total", opens the dialog | Shift+B | - | sometimes |
| Rooms | list with areas; Rooms / Outdoor totals with a balcony | N / Shift+N select | - | sometimes (overview, keyboard way to a room) |
| Lock rooms, walls, doors and windows | one switch for the building | **none** | **none** | once or twice per project |
| Furniture on the plan | list, size or warning (overlaps / blocks a door / covers a window) | N / Shift+N | - | sometimes (warnings, keyboard way to an item) |
| Plan image | Add plan image; or name, Set scale, Opacity, Width on plan, Lock position, Replace, Remove | - (adding: drop a file on the plan) | - | once per project, then rare |

Gaps against the CLAUDE.md rule "panel, shortcut and context menu": Lock structure and Plan image have neither a shortcut nor a menu;
for an item, Shape, Free under it, Do not warn, distances, Line up with, Unlink, Swap width and depth live in the panel only.
