/*
 * THESIS: one level at a time with the path always in view, refusing the
 * everything-expanded tree where depth, type and ownership all compete on
 * one row.
 * OWN-WORLD: Night Ledger. Near-black ground, one raised list panel with
 * hairline row dividers, teal only for the live path and actions; type is
 * the tab you're on, never a colored pill.
 * STORY: pick an account (or browse defaults), pick Income or Expense, walk
 * down the breadcrumb, see what's custom, add a category exactly where you
 * stand, or search and jump straight to where something sits.
 * FIRST VIEWPORT: account select, Expense | Income tabs, search + Custom
 * only, breadcrumb with "New category" on its right, then the current
 * level's rows (name, Custom chip, "N subcategories" + chevron).
 * FORM: drill-down with breadcrumb, structure 6 of 7, seed 02e7113a.
 * FINISH: unreviewed and undocumented is unfinished; this build ends with
 * the finish review, the verdict, DESIGN.md, and every shipping raster
 * carrying its provenance
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { fetchAllAccounts } from '../accounts/api'
import type { Account } from '../accounts/types'
import { fetchAllCategories } from './api'
import { CreateCategoryModal } from './CreateCategoryModal'
import { TabBar, TabPanel } from '../shared/TabBar'
import { CATEGORY_TRANSACTION_TYPES, type Category, TRANSACTION_TYPE_LABELS, type TransactionType } from './types'
import styles from '../MoneyTracker.module.css'

const TYPE_TABS = [...CATEGORY_TRANSACTION_TYPES]
  .reverse() // Expense first: it's where nearly all categories live.
  .map((type) => ({ id: type, label: TRANSACTION_TYPE_LABELS[type] }))

const byName = (a: Category, b: Category) => a.displayName.localeCompare(b.displayName)

function ChevronIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 16 16" fill="none" aria-hidden="true" focusable="false">
      <path d="M6 3.5 10.5 8 6 12.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function PlusIcon() {
  return (
    <svg className={styles.catButtonIcon} viewBox="0 0 16 16" fill="none" aria-hidden="true" focusable="false">
      <path d="M8 3v10M3 8h10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  )
}

// Wraps the matched part of a name in <mark> so search results show why
// they matched. Plain substring, same case-insensitive rule as the filter.
function Highlighted({ text, query }: { text: string; query: string }) {
  const index = query ? text.toLowerCase().indexOf(query) : -1
  if (index < 0) return <>{text}</>
  return (
    <>
      {text.slice(0, index)}
      <mark>{text.slice(index, index + query.length)}</mark>
      {text.slice(index + query.length)}
    </>
  )
}

function CustomChip() {
  return <span className={styles.catCustom}>Custom</span>
}

export function CategoryListPage() {
  const [accounts, setAccounts] = useState<Account[]>([])
  const [accountSid, setAccountSid] = useState('')
  const [type, setType] = useState<TransactionType>('EXPENSE')
  // sids from the root down to the category whose children are shown.
  const [path, setPath] = useState<string[]>([])
  const [direction, setDirection] = useState<'in' | 'out'>('in')
  const [search, setSearch] = useState('')
  const [customOnly, setCustomOnly] = useState(false)
  const [categories, setCategories] = useState<Category[]>([])
  // Which account the current list belongs to. Loading is "list doesn't
  // match the selected account yet", so a refetch after creating a category
  // keeps the old rows on screen instead of flashing "Loading…".
  const [loadedFor, setLoadedFor] = useState<string | null>(null)
  const [refetchToken, setRefetchToken] = useState(0)
  const [isCreating, setIsCreating] = useState(false)
  const [createName, setCreateName] = useState('')
  const [highlightSid, setHighlightSid] = useState<string | null>(null)
  // A just-created category to reveal once the refetch includes it; it may
  // live under another account's custom parent, so its level can only be
  // resolved against the refreshed list, not the one on screen at submit.
  const [pendingRevealSid, setPendingRevealSid] = useState<string | null>(null)
  const createButtonRef = useRef<HTMLButtonElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLUListElement>(null)

  useEffect(() => {
    fetchAllAccounts()
      .then(setAccounts)
      .catch(() => {
        // Account select is optional; defaults still load without it.
      })
  }, [])

  // One request per account: without an account the backend returns only
  // the default categories; with one, defaults plus that account's custom
  // categories. The tree is small (max depth 3), so type, levels, search
  // and the custom filter are all derived client-side from this one list.
  useEffect(() => {
    let cancelled = false
    fetchAllCategories(accountSid ? { accountSid } : undefined)
      .then((result) => {
        if (cancelled) return
        setCategories(result)
        setLoadedFor(accountSid)
      })
      .catch(() => {
        // The global toast already reports the failure; settle to empty so
        // the page doesn't sit on "Loading…" forever.
        if (cancelled) return
        setCategories([])
        setLoadedFor(accountSid)
      })
    return () => {
      cancelled = true
    }
  }, [accountSid, refetchToken])

  const bySid = useMemo(() => new Map(categories.map((c) => [c.sid, c])), [categories])

  const childrenOf = useMemo(() => {
    const map = new Map<string, Category[]>()
    for (const category of categories) {
      const key = category.parentSid ?? ''
      const siblings = map.get(key) ?? []
      siblings.push(category)
      map.set(key, siblings)
    }
    for (const siblings of map.values()) siblings.sort(byName)
    return map
  }, [categories])

  function ancestorsOf(category: Category): Category[] {
    const chain: Category[] = []
    let parent = category.parentSid ? bySid.get(category.parentSid) : undefined
    while (parent) {
      chain.unshift(parent)
      parent = parent.parentSid ? bySid.get(parent.parentSid) : undefined
    }
    return chain
  }

  // Keep only the part of the path that still exists in this list (an
  // account switch can drop a custom category the user was inside).
  const effectivePath: Category[] = []
  for (const sid of path) {
    const category = bySid.get(sid)
    if (!category || category.type !== type) break
    effectivePath.push(category)
  }
  const currentParent = effectivePath.at(-1)
  const levelItems = (childrenOf.get(currentParent?.sid ?? '') ?? []).filter((c) => c.type === type)

  const query = search.trim().toLowerCase()
  const isFlat = Boolean(query) || customOnly
  const matches = (category: Category) =>
    (!customOnly || !category.isSystem) && (!query || category.displayName.toLowerCase().includes(query))
  const results = isFlat ? categories.filter((c) => c.type === type && matches(c)) : []
  const otherType = type === 'EXPENSE' ? 'INCOME' : 'EXPENSE'
  const otherTypeCount = isFlat ? categories.filter((c) => c.type === otherType && matches(c)).length : 0
  const hasAnyCustom = categories.some((c) => !c.isSystem)
  const customCount = categories.filter((c) => !c.isSystem && c.type === type).length

  const isLoading = loadedFor !== accountSid
  const accountName = accounts.find((a) => a.sid === accountSid)?.institution

  useEffect(() => {
    if (!pendingRevealSid) return
    const created = bySid.get(pendingRevealSid)
    if (!created) return
    const ancestorSids: string[] = []
    let parent = created.parentSid ? bySid.get(created.parentSid) : undefined
    while (parent) {
      ancestorSids.unshift(parent.sid)
      parent = parent.parentSid ? bySid.get(parent.parentSid) : undefined
    }
    setType(created.type)
    setPath(ancestorSids)
    setHighlightSid(created.sid)
    setPendingRevealSid(null)
  }, [bySid, pendingRevealSid])

  // After a jump from search or a create, move focus to where the user
  // landed so keyboard and screen reader users follow the navigation.
  useEffect(() => {
    if (!highlightSid) return
    document.getElementById(`category-row-${highlightSid}`)?.focus()
    const timer = window.setTimeout(() => setHighlightSid(null), 1800)
    return () => window.clearTimeout(timer)
  }, [highlightSid])

  function goTo(depth: number) {
    setDirection('out')
    setPath(effectivePath.slice(0, depth).map((c) => c.sid))
    requestAnimationFrame(() => listRef.current?.focus())
  }

  function drillInto(category: Category) {
    setDirection('in')
    setPath([...effectivePath.map((c) => c.sid), category.sid])
    requestAnimationFrame(() => listRef.current?.focus())
  }

  function jumpTo(category: Category) {
    setDirection('in')
    setType(category.type)
    setPath(ancestorsOf(category).map((c) => c.sid))
    setSearch('')
    setCustomOnly(false)
    setHighlightSid(category.sid)
  }

  function handleTypeChange(next: TransactionType) {
    setType(next)
    setPath([])
    setDirection('in')
  }

  function handleAccountChange(next: string) {
    setAccountSid(next)
    // Any switch, not only clearing: an account with no custom categories
    // hides the toggle, which would otherwise strand the view on 0 matches.
    setCustomOnly(false)
  }

  function openCreate(name = '') {
    setCreateName(name)
    setIsCreating(true)
  }

  function renderRow(category: Category) {
    const childCount = (childrenOf.get(category.sid) ?? []).length
    const highlightClass = highlightSid === category.sid ? styles.catRowHighlight : ''
    const content = (
      <>
        <span className={styles.catName}>{category.displayName}</span>
        <span className={styles.catMeta}>
          {!category.isSystem && <CustomChip />}
          {childCount > 0 && (
            <>
              <span>
                {childCount} {childCount === 1 ? 'subcategory' : 'subcategories'}
              </span>
              <ChevronIcon className={styles.catChevron} />
            </>
          )}
        </span>
      </>
    )

    return (
      <li key={category.sid}>
        {childCount > 0 ? (
          <button
            type="button"
            id={`category-row-${category.sid}`}
            className={`${styles.catRow} ${styles.catRowButton} ${highlightClass}`}
            onClick={() => drillInto(category)}
          >
            {content}
          </button>
        ) : (
          <div id={`category-row-${category.sid}`} tabIndex={-1} className={`${styles.catRow} ${highlightClass}`}>
            {content}
          </div>
        )}
      </li>
    )
  }

  function renderResult(category: Category) {
    const ancestors = ancestorsOf(category)
    return (
      <li key={category.sid}>
        <button type="button" className={`${styles.catRow} ${styles.catRowButton}`} onClick={() => jumpTo(category)}>
          <span className={styles.catResultText}>
            <span className={styles.catName}>
              <Highlighted text={category.displayName} query={query} />
            </span>
            <span className={styles.catPath}>
              {ancestors.length > 0 ? ancestors.map((c) => c.displayName).join(' / ') : 'Top level'}
            </span>
          </span>
          <span className={styles.catMeta}>
            {!category.isSystem && <CustomChip />}
            <span className={styles.srOnly}>, show where it sits</span>
            <ChevronIcon className={styles.catChevron} />
          </span>
        </button>
      </li>
    )
  }

  const levelLabel = currentParent ? currentParent.displayName : `${TRANSACTION_TYPE_LABELS[type]} categories`
  const createLabel = currentParent ? `New in ${currentParent.displayName}` : `New ${TRANSACTION_TYPE_LABELS[type].toLowerCase()} category`

  const body = (
    <>
      <div className={styles.catToolbar}>
        <input
          ref={searchRef}
          type="search"
          className={styles.catSearch}
          placeholder={`Search ${TRANSACTION_TYPE_LABELS[type].toLowerCase()} categories`}
          aria-label="Search categories"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        {accountSid && (hasAnyCustom || customOnly) && (
          <button
            type="button"
            className={styles.filterToggle}
            aria-pressed={customOnly}
            onClick={() => setCustomOnly((on) => !on)}
          >
            Custom only ({customCount})
          </button>
        )}
      </div>

      {/* Always mounted so screen readers announce count changes; a live
       * region that appears together with its content often isn't read. */}
      <p className={styles.catResultCount} aria-live="polite">
        {!isLoading && isFlat && (
          <>
            {results.length} {results.length === 1 ? 'match' : 'matches'}
            {otherTypeCount > 0 && (
              <>
                {' · '}
                <button
                  type="button"
                  className={styles.linkButton}
                  onClick={() => {
                    handleTypeChange(otherType)
                    // The tab switch remounts this panel; put focus back on
                    // the search so the user keeps their place.
                    requestAnimationFrame(() => searchRef.current?.focus())
                  }}
                >
                  {otherTypeCount} in {TRANSACTION_TYPE_LABELS[otherType]}
                </button>
              </>
            )}
          </>
        )}
      </p>

      {isLoading && <p className={styles.mutedText}>Loading…</p>}

      {!isLoading && isFlat && (
        <>
          {results.length > 0 && (
            <ul className={styles.catList} aria-label="Matching categories">
              {[...results].sort(byName).map(renderResult)}
            </ul>
          )}
          {results.length === 0 && query && (
            <div className={styles.catEmpty}>
              <p className={styles.catEmptyText}>No {TRANSACTION_TYPE_LABELS[type].toLowerCase()} category matches “{search.trim()}”.</p>
              <button type="button" ref={createButtonRef} className={styles.linkButton} onClick={() => openCreate(search.trim())}>
                Create “{search.trim()}” {currentParent ? `in ${currentParent.displayName}` : 'as a top-level category'}
              </button>
            </div>
          )}
        </>
      )}

      {!isLoading && !isFlat && (
        <>
          <div className={styles.catPathBar}>
            <nav aria-label="Category path">
              <ol className={styles.catBreadcrumb}>
                <li>
                  {effectivePath.length === 0 ? (
                    <span aria-current="location">All</span>
                  ) : (
                    <button type="button" className={styles.catCrumb} onClick={() => goTo(0)}>
                      All
                    </button>
                  )}
                </li>
                {effectivePath.map((category, index) => (
                  <li key={category.sid}>
                    <ChevronIcon className={styles.catCrumbSep} />
                    {index === effectivePath.length - 1 ? (
                      <span aria-current="location">{category.displayName}</span>
                    ) : (
                      <button type="button" className={styles.catCrumb} onClick={() => goTo(index + 1)}>
                        {category.displayName}
                      </button>
                    )}
                  </li>
                ))}
              </ol>
            </nav>
            <button
              type="button"
              ref={createButtonRef}
              className={`${styles.primaryButton} ${styles.catCreateButton}`}
              onClick={() => openCreate()}
            >
              <PlusIcon />
              {createLabel}
            </button>
          </div>

          {levelItems.length === 0 ? (
            <p className={styles.catEmpty}>
              No {TRANSACTION_TYPE_LABELS[type].toLowerCase()} categories here yet.
            </p>
          ) : (
            <ul
              key={currentParent?.sid ?? 'root'}
              ref={listRef}
              tabIndex={-1}
              aria-label={levelLabel}
              className={`${styles.catList} ${direction === 'in' ? styles.catLevelIn : styles.catLevelOut}`}
            >
              {levelItems.map(renderRow)}
            </ul>
          )}
        </>
      )}
    </>
  )

  return (
    <div className={styles.catPage}>
      <h1 className={styles.srOnly}>Categories</h1>

      <div className={styles.catScope}>
        <div className={styles.field}>
          <label htmlFor="category-account">Account</label>
          <select id="category-account" value={accountSid} onChange={(e) => handleAccountChange(e.target.value)}>
            <option value="">Defaults only</option>
            {accounts.map((account) => (
              <option key={account.sid} value={account.sid}>
                {account.institution}
              </option>
            ))}
          </select>
        </div>
        <p className={styles.catScopeHint}>
          {accountSid
            ? `Default categories plus the ones created for ${accountName ?? 'this account'}, marked Custom.`
            : 'Showing the default categories every account shares. Pick an account to see its custom ones.'}
        </p>
      </div>

      <TabBar idPrefix="category-type" label="Category type" tabs={TYPE_TABS} activeTab={type} onTabChange={handleTypeChange} />
      {TYPE_TABS.map((tab) => (
        <TabPanel key={tab.id} idPrefix="category-type" tabId={tab.id} isActive={type === tab.id}>
          {body}
        </TabPanel>
      ))}

      {isCreating && (
        <CreateCategoryModal
          initialAccountSid={accountSid}
          initialType={type}
          initialParentSid={currentParent?.sid ?? ''}
          initialName={createName}
          onClose={() => {
            setIsCreating(false)
            createButtonRef.current?.focus()
          }}
          onCreated={(created) => {
            setIsCreating(false)
            // The new category may belong to another account than the one
            // being browsed (the modal lets you change it); switch to it,
            // then reveal it at its level once the refetch includes it.
            if (created.accountSid && created.accountSid !== accountSid) handleAccountChange(created.accountSid)
            setSearch('')
            setCustomOnly(false)
            setPendingRevealSid(created.sid)
            setRefetchToken((token) => token + 1)
          }}
        />
      )}
    </div>
  )
}
