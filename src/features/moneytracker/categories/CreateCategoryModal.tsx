import { useEffect, useRef, useState, type FormEvent } from 'react'
import { fetchAllAccounts } from '../accounts/api'
import type { Account } from '../accounts/types'
import { createCategory, fetchAllCategories } from './api'
import { CategoryPicker } from './CategoryPicker'
import { groupByParent, isEligibleParent } from './categoryTree'
import { CATEGORY_TRANSACTION_TYPES, type Category, TRANSACTION_TYPE_LABELS, type TransactionType } from './types'
import { ApiError } from '../../../shared/api/errors'
import styles from '../MoneyTracker.module.css'

// Renders over CategoryListPage rather than navigating to its own route,
// matching every other Create flow in the app (CreateAccountModal,
// CreateTransactionModal, etc.) - this used to be its own page/route, but
// that was the odd one out once the others had all converted to modals.
// initial* props let the Categories page open this already positioned at
// the level the user is browsing (account, type, parent), so "New category
// here" lands where they were looking instead of at a blank form.
export function CreateCategoryModal({
  onClose,
  onCreated,
  initialAccountSid = '',
  initialType = 'EXPENSE',
  initialParentSid = '',
  initialName = '',
}: {
  onClose: () => void
  onCreated: (created: Category) => void
  initialAccountSid?: string
  initialType?: TransactionType
  initialParentSid?: string
  initialName?: string
}) {
  const [accounts, setAccounts] = useState<Account[]>([])
  const [accountSid, setAccountSid] = useState(initialAccountSid)
  const [availableParents, setAvailableParents] = useState<Category[]>([])
  const [hasLoadedParentsOnce, setHasLoadedParentsOnce] = useState(false)
  const [displayName, setDisplayName] = useState(initialName)
  const [parentSid, setParentSid] = useState(initialParentSid)
  const [transactionType, setTransactionType] = useState<TransactionType>(initialType)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [isSubmitting, setIsSubmitting] = useState(false)
  const modalRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    fetchAllAccounts()
      .then(setAccounts)
      .catch(() => {
        // Handled implicitly: account dropdown stays empty, submit disabled until one loads.
      })
  }, [])

  // Same pattern as CreateTransactionForm/AccountTransactionsPanel's
  // category fetches: hasLoadedParentsOnce only flips once per
  // account/type pair (reset below), so CategoryPicker shows a stable
  // "Loading…" row instead of its empty "No parent"-only state while the
  // new account's parents are in flight - without this, switching
  // accounts flashed empty-then-populated on every change. The selected
  // parent is kept when it's still valid for the new account/type (so a
  // pre-filled parent survives the first load) and cleared otherwise.
  useEffect(() => {
    setHasLoadedParentsOnce(false)

    if (!accountSid) {
      setAvailableParents([])
      return
    }

    let cancelled = false

    fetchAllCategories({ accountSid, type: transactionType })
      .then((result) => {
        if (cancelled) return
        setAvailableParents(result)
        setParentSid((current) => (result.some((c) => c.sid === current) ? current : ''))
        setHasLoadedParentsOnce(true)
      })
      .catch(() => {
        if (cancelled) return
        setAvailableParents([])
        setParentSid('')
        setHasLoadedParentsOnce(true)
      })

    return () => {
      cancelled = true
    }
  }, [accountSid, transactionType])

  // aria-modal="true" only tells assistive tech the background is inert -
  // it doesn't stop a sighted keyboard user's Tab key from reaching it, so
  // the trap has to be enforced here. Cycles within the panel's own
  // focusable elements rather than pulling in a dependency for something
  // this small.
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key !== 'Tab' || !modalRef.current) return

      const focusable = modalRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      )
      if (focusable.length === 0) return

      const first = focusable[0]
      const last = focusable[focusable.length - 1]

      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [])

  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previousOverflow
    }
  }, [])

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && !isSubmitting) onClose()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [isSubmitting, onClose])

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setFieldErrors({})
    setIsSubmitting(true)
    try {
      const created = await createCategory({
        name: displayName.trim(),
        accountSid,
        parentSid: parentSid || undefined,
        transactionType,
      })
      onCreated(created)
    } catch (err) {
      // Field-level validation errors render inline next to their own
      // input. Any other failure already surfaces via the global toast.
      if (err instanceof ApiError && err.problem?.invalid_params) {
        setFieldErrors(err.problem.invalid_params)
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  function handleOverlayClick() {
    if (!isSubmitting) onClose()
  }

  const parentGroups = groupByParent(availableParents)

  return (
    <div className={styles.overlay} onClick={handleOverlayClick}>
      <div
        className={styles.modal}
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-category-title"
        ref={modalRef}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="create-category-title" className={styles.modalTitle}>
          New category
        </h2>

        <form onSubmit={handleSubmit}>
          <div className={styles.field}>
            <label htmlFor="create-category-account">Account</label>
            <select
              id="create-category-account"
              required
              autoFocus={!initialAccountSid}
              value={accountSid}
              onChange={(e) => setAccountSid(e.target.value)}
            >
              <option value="" disabled>
                Select an account
              </option>
              {accounts.map((account) => (
                <option key={account.sid} value={account.sid}>
                  {account.institution}
                </option>
              ))}
            </select>
            {fieldErrors.accountSid && <span className={styles.fieldError}>{fieldErrors.accountSid}</span>}
          </div>

          <div className={styles.field}>
            <label htmlFor="category-display-name">Name</label>
            <input
              id="category-display-name"
              name="displayName"
              autoFocus={Boolean(initialAccountSid)}
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
            />
            {fieldErrors.displayName && <span className={styles.fieldError}>{fieldErrors.displayName}</span>}
          </div>

          <div className={styles.field}>
            <label htmlFor="category-type">Transaction type</label>
            <select
              id="category-type"
              value={transactionType}
              onChange={(e) => setTransactionType(e.target.value as TransactionType)}
            >
              {CATEGORY_TRANSACTION_TYPES.map((type) => (
                <option key={type} value={type}>
                  {TRANSACTION_TYPE_LABELS[type]}
                </option>
              ))}
            </select>
            {fieldErrors.transactionType && <span className={styles.fieldError}>{fieldErrors.transactionType}</span>}
          </div>

          <fieldset className={styles.field} disabled={!accountSid}>
            <legend>Parent category (optional)</legend>
            <CategoryPicker
              groups={parentGroups}
              selectedSid={parentSid}
              onSelect={setParentSid}
              noSelectionLabel="No parent"
              name="parentSid"
              isSelectable={(category) => isEligibleParent(category, availableParents)}
              isLoading={Boolean(accountSid) && !hasLoadedParentsOnce}
            />
            {fieldErrors.parentSid && <span className={styles.fieldError}>{fieldErrors.parentSid}</span>}
          </fieldset>

          <div className={styles.formActions}>
            <button type="submit" className={styles.primaryButton} disabled={isSubmitting || !accountSid}>
              {isSubmitting ? 'Creating…' : 'Create'}
            </button>
            <button type="button" className={styles.secondaryButton} onClick={onClose} disabled={isSubmitting}>
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
