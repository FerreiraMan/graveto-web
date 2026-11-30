---
target: Categories page redesign (drill-down)
total_score: 14
max_score: 20
timestamp: 2026-11-30T16-44-26Z
slug: tures-moneytracker-categories-categorylistpage-tsx
---
# Critique: Categories page redesign (drill-down with breadcrumb, seed 02e7113a)

Score: 14/20 (single independent review), fixed findings below.

- P1 duplicate id `category-account` between page and create modal: modal now uses `create-category-account`.
- P1 "Custom only" could stay on after switching to an account with no custom categories (toggle hidden, view stuck at 0 matches): reset on every account change; toggle stays visible while pressed.
- P2 after create, level resolved against the stale list (wrong level when the parent is another account's custom category): reveal deferred until the refetch contains the new category.
- P2 highlight timer started before the row existed: same fix, highlight starts on reveal.
- P2 aria-live count mounted together with its content: now always mounted.
- P2 focus lost when jumping to the other type from search: focus returned to the search input.
- P2 no create path from an empty search: "Create “query” here" action, modal pre-fills the name.
- P3 Custom only count now per active type.
- Deferred P3: stale `path` sids kept after an account switch (pruned by effectivePath, harmless); breadcrumb uses aria-current="location".
