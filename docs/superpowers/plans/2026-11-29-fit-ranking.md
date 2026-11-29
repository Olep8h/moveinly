# Products for a place (C3) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give every catalogue product a fit status for a stand-in's place (fits, snug, unknown, no) and order them by it, then taste, then price.

**Architecture:** One pure module `src/domain/plan/fitRanking.ts` over `fitsInPlace` (C2): two calls per product, the second with a 20 mm margin. Exported from `#/domain`.

**Tech Stack:** TypeScript, Vitest.

**Spec:** `docs/superpowers/specs/2026-11-29-fit-ranking-design.md`

## Global Constraints

- `SNUG_MARGIN = 20` (mm), added to width, depth and height (owner, 2026-11-29).
- Order: `fits`, `snug`, `unknown`, `no`; then score descending (null after any number), price ascending, id ascending.
- No imports from outside `src/domain`.

## Review Focus

1. A product whose own size fits but whose margin size is too tall (height near the ceiling) is `snug`, not `no` (test in Task 1).
2. A missing side filled from the stand-in that then does not fit is `no`, not `unknown` (test in Task 1).
3. A zero or negative size from bad data gives `no` with reason `no-room`, never a throw (`fitsInPlace` returns null for it) (test in Task 1).
4. Two products with equal status, score and price keep a stable order by id (test in Task 2).
5. An unknown stand-in id gives an empty list, not a throw (test in Task 2).

---

### Task 1: One product's status

**Files:** Create `src/domain/plan/fitRanking.ts`; test `src/domain/plan/fitRanking.test.ts`; modify `src/domain/index.ts` (export).

**Interfaces:**
- Produces: `SNUG_MARGIN = 20`; `type FitStatus = 'fits' | 'snug' | 'unknown' | 'no'`; `interface ProductSize { width: number | null; depth: number | null; height: number | null }`; `type PlaceFit = { status: 'fits' | 'snug'; centre: Point } | { status: 'unknown'; missing: Array<'width' | 'depth' | 'height'> } | { status: 'no'; reason: 'too-tall' | 'no-room' }`; `fitForPlace(plan: PlanDocument, itemId: string, size: ProductSize): PlaceFit | null` (null for an unknown id).

- [ ] **Step 1: Write the failing tests** (the room of `fitsInPlace.test.ts`: 4000 × 3000, ceiling 2600; a stand-in 4000 × 900 × 800 from wall to wall along the top wall):
  - `{ width: 3970, depth: 900, height: 800 }` → `fits` with a centre;
  - `{ width: 3990, depth: 900, height: 800 }` → `snug` (3990 + 20 is wider than the room);
  - `{ width: 3000, depth: 900, height: 2590 }` → `snug` (2590 + 20 is above the ceiling);
  - `{ width: 3000, depth: null, height: 800 }` → `{ status: 'unknown', missing: ['depth'] }`;
  - `{ width: 4100, depth: null, height: 800 }` → `{ status: 'no', reason: 'no-room' }`;
  - `{ width: 3000, depth: 900, height: 2700 }` → `{ status: 'no', reason: 'too-tall' }`;
  - `{ width: 0, depth: 900, height: 800 }` → `{ status: 'no', reason: 'no-room' }`;
  - unknown id → `null`.
- [ ] **Step 2: Run** `pnpm vitest run src/domain/plan/fitRanking.test.ts` — Expected: FAIL (module not found).
- [ ] **Step 3: Implement.** Missing sides take the stand-in's own width, depth or height. `fitsInPlace` null (a size that is not positive) counts as `no` / `no-room`. With a missing side, a fit is `unknown` (no margin check); without one, a second call with every side + `SNUG_MARGIN` decides `fits` or `snug`, and the centre is the first call's.
- [ ] **Step 4: Run** — Expected: PASS. **Step 5: Commit** — `feat(c3): a product's fit status for a place`

### Task 2: The ranked list

**Files:** Modify `src/domain/plan/fitRanking.ts`, its test; `CLAUDE.md` (Domain rules: one line); `docs/plans/2026-11-24-phase-3b-roadmap.md` (C status).

**Interfaces:**
- Produces: `interface PlaceCandidate extends ProductSize { id: string; score: number | null; price: number }`; `rankForPlace(plan, itemId, products: PlaceCandidate[]): Array<{ id: string; fit: PlaceFit }>` (empty for an unknown id).

- [ ] **Step 1: Write the failing tests:** six products mixing all four statuses, scores (one null) and prices come back in the Global Constraints order; two products equal in status, score and price come back by id; an unknown id gives `[]`.
- [ ] **Step 2: Run** — Expected: FAIL. **Step 3: Implement.** **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Measure once** (a scratch script, not committed): 200 products on a plan of 50 items and 20 openings. Expected: under 500 ms; note the figure in the roadmap's C status.
- [ ] **Step 6:** docs; `pnpm format:check && pnpm lint && pnpm typecheck && pnpm test` pass. **Commit** — `feat(c3): products ranked for a place`
