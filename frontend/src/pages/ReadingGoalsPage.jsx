import { useEffect, useState } from 'react'
import { Plus, Target, Trash2 } from 'lucide-react'
import { Button } from '../components/Button.jsx'
import { EmptyState } from '../components/EmptyState.jsx'
import { Modal } from '../components/Modal.jsx'
import { PageError, PageState } from './DashboardPage.jsx'
import { createReadingGoal, deleteReadingGoal, getReadingGoals } from '../services/libraryService.js'

export function ReadingGoalsPage() {
  const [goals, setGoals] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    getReadingGoals(controller.signal)
      .then((result) => {
        setGoals(result)
        setError('')
      })
      .catch((requestError) => {
        if (!controller.signal.aborted) setError(requestError.message)
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [reloadKey])

  async function handleDelete(goal) {
    if (!window.confirm(`Remove the reading goal “${goal.title}”?`)) return

    try {
      await deleteReadingGoal(goal.id)
      setLoading(true)
      setReloadKey((key) => key + 1)
    } catch (deleteError) {
      setError(deleteError.message)
    }
  }

  if (loading) return <PageState message="Gathering your goals…" />
  if (error && goals.length === 0) {
    return (
      <PageError
        message={error}
        onRetry={() => {
          setLoading(true)
          setError('')
          setReloadKey((key) => key + 1)
        }}
        title="Reading goals could not load"
      />
    )
  }

  return (
    <div>
      <header className="mb-8 flex flex-wrap items-end justify-between gap-5">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-brown">A gentle intention</p>
          <h1 className="mt-2 font-display text-4xl tracking-[-0.03em]">Reading Goals</h1>
          <p className="mt-2 text-sm text-muted">Progress is calculated from books completed and reading sessions recorded.</p>
        </div>
        <Button onClick={() => setShowForm(true)}><Plus size={16} /> Add a goal</Button>
      </header>

      {error && <p aria-live="polite" className="mb-4 rounded-lg bg-[#f7e9e7] px-3 py-2 text-sm text-[#994b50]">{error}</p>}
      {goals.length ? (
        <div className="grid gap-4 md:grid-cols-2">
          {goals.map((goal) => (
            <article className="rounded-2xl border border-line bg-paper p-5 sm:p-6" key={goal.id}>
              <div className="flex items-start gap-4">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#eee9df] text-brown">
                  <Target size={18} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="font-display text-xl">{goal.title}</h2>
                    <button
                      aria-label={`Delete ${goal.title}`}
                      className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-muted hover:bg-[#f7e9e7] hover:text-[#994b50]"
                      onClick={() => handleDelete(goal)}
                      type="button"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                  <p className="mt-1 text-xs text-muted">
                    {goal.progress.current} of {goal.progress.target} {goal.target_books ? 'books' : 'pages'}
                  </p>
                  <div className="mt-4 h-2 overflow-hidden rounded-full bg-[#eae5da]">
                    <span className="progress-fill block h-full rounded-full bg-brown" style={{ width: `${goal.progress.percent}%` }} />
                  </div>
                  <div className="mt-2 flex justify-between text-[11px] text-muted">
                    <span>{goal.progress.percent}% complete</span>
                    <span>{formatGoalDates(goal.starts_at, goal.ends_at)}</span>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <EmptyState
          action={<Button onClick={() => setShowForm(true)}><Plus size={15} /> Create a goal</Button>}
          description="Choose a book or page target. Progress only changes when completed books or reading sessions are recorded."
          title="Set a gentle intention"
        />
      )}

      {showForm && (
        <GoalForm
          onClose={() => setShowForm(false)}
          onSaved={() => {
            setShowForm(false)
            setLoading(true)
            setReloadKey((key) => key + 1)
          }}
        />
      )}
    </div>
  )
}

function GoalForm({ onClose, onSaved }) {
  const [targetKind, setTargetKind] = useState('books')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function submit(event) {
    event.preventDefault()
    setError('')
    setSaving(true)
    const formData = new FormData(event.currentTarget)
    const data = {
      title: formData.get('title'),
      [targetKind === 'books' ? 'target_books' : 'target_pages']: Number(formData.get('target')),
      starts_at: formData.get('starts_at') || null,
      ends_at: formData.get('ends_at') || null,
    }

    try {
      await createReadingGoal(data)
      onSaved()
    } catch (createError) {
      setError(Object.values(createError.errors || {}).flat()[0] || createError.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal onClose={onClose} title="Create a reading goal">
      <form className="space-y-4" onSubmit={submit}>
        <FormField label="Goal name">
          <input className="form-control" maxLength={120} name="title" required />
        </FormField>
        <FormField label="I want to count">
          <select className="form-control" onChange={(event) => setTargetKind(event.target.value)} value={targetKind}>
            <option value="books">Books completed</option>
            <option value="pages">Pages recorded</option>
          </select>
        </FormField>
        <FormField label={targetKind === 'books' ? 'Number of books' : 'Number of pages'}>
          <input className="form-control" min="1" name="target" required type="number" />
        </FormField>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Start date">
            <input className="form-control" name="starts_at" type="date" />
          </FormField>
          <FormField label="End date">
            <input className="form-control" name="ends_at" type="date" />
          </FormField>
        </div>
        {error && <p aria-live="polite" className="rounded-lg bg-[#f7e9e7] px-3 py-2 text-sm text-[#994b50]">{error}</p>}
        <div className="grid grid-cols-2 gap-2 border-t border-line pt-4 sm:flex sm:justify-end">
          <Button onClick={onClose} variant="secondary">Cancel</Button>
          <Button disabled={saving} type="submit">{saving ? 'Saving…' : 'Save goal'}</Button>
        </div>
      </form>
    </Modal>
  )
}

function FormField({ children, label }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-medium">{label}</span>
      {children}
    </label>
  )
}

function formatGoalDates(start, end) {
  if (start && end) return `${formatDate(start)} — ${formatDate(end)}`
  if (end) return `Until ${formatDate(end)}`
  if (start) return `From ${formatDate(start)}`
  return 'No date range'
}

function formatDate(value) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(value))
}
