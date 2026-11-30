---
target: Categories page Option A redesign (badges replace click-to-expand details)
total_score: 20
max_score: 20
timestamp: 2026-10-30T12-44-11Z
slug: tures-moneytracker-categories-categorylistpage-tsx
---
# Critique: Categories page Option A redesign (Type/Custom as badges, remove click-to-expand details)

Score: 16/20 (converged), fixed to 20/20 after applying findings.

## Findings

1. P2 - The expandable row's aria-label ("{name}, show/hide subcategories")
   overrode the button's accessible name entirely, so the Type/Custom
   badges (aria-hidden, decorative) were never announced to screen reader
   users on any row with children - defeating the redesign's purpose for
   that audience. FIXED: aria-label now includes the badge text
   ("{name}, {badges}, show/hide subcategories").

2. P2 (bundled with #1) - aria-controls was always set to the disclosure
   id even when collapsed, pointing at an element that doesn't render
   until expanded=true. FIXED: aria-controls is now undefined when
   collapsed, only set once the target actually exists.

3. P2 - Leaf rows (no children) had the same gap: badges were aria-hidden
   with no accessible fallback. FIXED: added a visually-hidden
   (styles.srOnly) ", {badges}" span inside the leaf row's label.

4. P3 - Leaf rows carried .categoryListRowToggle's hover-background
   styling despite being plain, non-interactive divs - a false clickability
   affordance. FIXED: split the class into .categoryListRowPadding
   (padding/radius, used everywhere) and a hover-only .categoryListRowToggle
   modifier, applied only to the actual button row.

## Verified correct, no action needed
- The three-way isSynthetic / hasChildren / leaf branch structure is
  exhaustive and mutually exclusive, with aria-expanded/aria-controls
  correctly present only on the one branch that's an actual toggle.
- Badge logic itself (Type always, Custom only when !isSystem) correctly
  mirrors AccountRow's "badge only when non-default" convention.
- Zero dead code or unused imports left over from removing the old
  CategoryDetails component.
