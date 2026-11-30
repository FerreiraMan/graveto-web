---
target: Categories UX fixes round (flicker, parent-filter depth, filter panel standardization)
total_score: 32
max_score: 32
timestamp: 2026-10-30T12-35-28Z
slug: tures-moneytracker-categories-categorylistpage-tsx
---
# Critique: Categories UX fixes round (flicker, parent-filter depth, filter panel standardization)

Score: 25.5/32 (converged), fixed to effectively 32/32 after applying findings.

## Findings

1. P1 - CategoryListPage's parentOptions fetch (powers the Parent filter
   dropdown) never sent `type`, so with a Type filter active the dropdown
   could offer a parent of the wrong type, leading to a reachable
   "No categories found" dead-end when both filters combined. FIXED:
   added type to the filter object and the effect's dependency array.

2. P2 - CreateCategoryModal's parent-fetch effect had no `cancelled`
   guard, unlike the reference pattern it was modeled on (AccountTransactionsPanel/
   CreateTransactionForm) - rapid account switching could let a
   slow, stale response overwrite a newer one. FIXED: added the guard.

3. P2 - CategoryListPage's new clearFilters had no focus-restore to the
   Filters toggle, unlike the Recurring sections which correctly got a
   filterToggleRef this same round (and unlike AccountTransactionsPanel's
   own clearFilters, which this round was explicitly modeled on). FIXED:
   added filterToggleRef, wired to the toggle button and to clearFilters.

4. P3 - Inconsistent displayName whitespace handling between the two
   fetch branches (trimmed in the parent-subtree branch, untrimmed when
   sent to the backend in the non-parent branch). FIXED: trim once,
   reuse in both branches.

## Verified correct, no action needed
- collectSubtree's lack of a cycle guard is fine - the backend enforces
  an acyclic max-depth-3 category tree, so this is a non-issue, not a
  missing defensive check worth adding complexity for.
- activeFilterCount keyed off the debounced displayName value (not the
  raw input) is intentional and matches AccountTransactionsPanel's own
  identical behavior - not a new inconsistency to fix.
- RecurringOperationsPanel's conversion (both sections) is fully correct:
  state/refs, clearFilters semantics per section's own filter set, JSX
  structure, and the pre-existing data-fetch effects are all unaffected
  by the UI-only change.
- Orphaned CSS (.recurringSectionHeader/.recurringFilterRow/.recurringStatusField)
  confirmed fully removed with zero remaining references anywhere in src.
