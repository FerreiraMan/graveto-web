---
target: Categories page restyle + Create category -> modal conversion
total_score: 36
max_score: 36
timestamp: 2026-10-30T12-19-22Z
slug: tures-moneytracker-categories-categorylistpage-tsx
---
# Critique: Categories page restyle + Create category -> modal conversion

Score: 34/36 (converged), fixed to 36/36 after applying the one finding.

## Findings

1. P2 - CategoryTreeItem's row-toggle button had no accessible name beyond
   the bare category.displayName (chevron is aria-hidden, intent rode
   solely on aria-expanded). Unlike CategorySpendingPanel/CategoryPicker's
   similar toggles (which only exist on nodes with children and always
   reveal subcategories), this page's toggle exists on leaf nodes too and
   reveals a details panel, not children - so a blind copy of the
   siblings' "Expand/Collapse X subcategories" label would have been
   wrong for leaves. FIXED: distinct aria-label per case ("show/hide
   details" for leaves, "show/hide details and subcategories" when
   hasChildren), plus aria-controls pointing at a new wrapper div holding
   both the details panel and the children list.

## Verified correct, no action needed
- CreateCategoryModal's shell (focus trap, scroll lock, Escape,
  overlay-click, autoFocus) matches CreateAccountModal's established
  pattern exactly; focus-restore to the triggering button on both close
  and successful create is present and correct in the parent page.
- Whole-row-click-to-expand tree interaction: keyboard accessible,
  correct aria-expanded, width:100% makes the whole row the hit target,
  genuine improvement over the old small-chevron-only toggle.
- Depth-based indentation is linear and structurally sound at arbitrary
  depth, including the synthetic-parent rendering path.
- refetchToken pattern correctly triggers a refetch with current filter
  state (it's a dependency of the existing filtered-fetch effect, not a
  separate code path); no race condition with the debounced name filter.
- No dead code, unused imports, or dangling references left over from
  deleting CreateCategoryPage.tsx and its /categories/new route - tsc
  clean, zero remaining references anywhere in src.
