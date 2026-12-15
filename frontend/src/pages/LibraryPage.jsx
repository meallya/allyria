import { useEffect, useMemo, useState } from 'react'
import { LayoutGrid, List } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { BookCard } from '../components/BookCard.jsx'
import { BookFormModal } from '../components/BookFormModal.jsx'
import { Button } from '../components/Button.jsx'
import { EmptyState } from '../components/EmptyState.jsx'
import { PageError, PageState } from './DashboardPage.jsx'
import { deleteBook, getBooks, getCategories } from '../services/bookService.js'
import { SmartImportModal } from '../components/SmartImportModal.jsx'
import { Upload } from 'lucide-react'

const initialFilters = {
  status: '',
  category_id: '',
  genre_id: '',
  sort: 'created_at',
  direction: 'desc',
}

export function LibraryPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const search = searchParams.get('q') || ''
  const page = Math.max(1, Number(searchParams.get('page')) || 1)
  const filters = useMemo(() => ({
    ...initialFilters,
    q: search,
    status: searchParams.get('status') || '',
    category_id: searchParams.get('category_id') || '',
    genre_id: searchParams.get('genre_id') || '',
    sort: searchParams.get('sort') || initialFilters.sort,
    direction: searchParams.get('direction') || initialFilters.direction,
  }), [search, searchParams])
  const [books, setBooks] = useState([])
  const [categories, setCategories] = useState([])
  const [lastPage, setLastPage] = useState(1)
  const [view, setView] = useState('grid')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [actionError, setActionError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const [editingBook, setEditingBook] = useState(null)
  const [showForm, setShowForm] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)
  const [showImport, setShowImport] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      Promise.all([
        getBooks({ ...filters, page, per_page: 24 }, controller.signal),
        getCategories(controller.signal),
      ])
        .then(([bookResult, categoryResult]) => {
          setBooks(bookResult.books)
          setLastPage(bookResult.meta.last_page)
          setCategories(categoryResult)
          setError('')
        })
        .catch((requestError) => {
          if (!controller.signal.aborted) setError(requestError.message)
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false)
        })
    }, search ? 180 : 0)

    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [filters, page, reloadKey, search])

  function updateFilter(event) {
    const { name, value } = event.target
    setLoading(true)
    setSearchParams((current) => {
      const next = new URLSearchParams(current)
      if (value) next.set(name, value)
      else next.delete(name)
      next.set('page', '1')
      return next
    }, { replace: true })
  }

  function updateSearch(value) {
    setLoading(true)
    setSearchParams((current) => {
      const next = new URLSearchParams(current)
      if (value.trim()) next.set('q', value.trim())
      else next.delete('q')
      next.set('page', '1')
      return next
    }, { replace: true })
  }

  function updateSort(value) {
    const [sort, direction] = value.split(':')
    setLoading(true)
    setSearchParams((current) => {
      const next = new URLSearchParams(current)
      next.set('sort', sort)
      next.set('direction', direction)
      next.set('page', '1')
      return next
    }, { replace: true })
  }

  function reloadBooks(message) {
    setLoading(true)
    setError('')
    setSuccessMessage(message || '')
    setShowForm(false)
    setEditingBook(null)
    setReloadKey((key) => key + 1)
  }

  function retryBooks() {
    setLoading(true)
    setError('')
    setReloadKey((key) => key + 1)
  }

  async function handleDelete(book) {
    if (!window.confirm(`Remove “${book.title}” from your library? Its private files will also be deleted.`)) return

    setActionError('')
    setSuccessMessage('')
    setLoading(true)
    try {
      await deleteBook(book.id)
      setSuccessMessage('Book and its private files permanently deleted.')
      setReloadKey((key) => key + 1)
    } catch (deleteError) {
      setActionError(deleteError.message)
      setLoading(false)
    }
  }

  function addCategory(category) {
    setCategories((current) => [...current.filter((item) => item.id !== category.id), category]
      .sort((first, second) => first.name.localeCompare(second.name)))
  }

  const sortedValue = `${filters.sort}:${filters.direction}`

  if (loading && !books.length && !error) {
    return <PageState message="Arranging your shelves…" />
  }

  if (error && !books.length) {
    return <PageError message={error} onRetry={retryBooks} title="My Library could not load" />
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-brown">List Book · Your personal shelves</p>
          <h1 className="mt-2 font-display text-4xl tracking-[-0.03em] sm:text-5xl">Keep the story going.</h1>
          <p className="mt-2 max-w-lg text-sm leading-6 text-muted">Browse the books you have gathered, find a favorite, or bring a new title onto your shelf.</p>
        </div>
        <div className="flex gap-2">
          <Button onClick={() => setShowImport(true)} variant="secondary"><Upload size={16} /> Smart import</Button>
        </div>
      </div>

      <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <input
          aria-label="Search books"
          className="h-11 rounded-xl border border-line bg-paper px-3 text-base outline-none focus:border-brown sm:col-span-2 sm:text-sm"
          onChange={(event) => updateSearch(event.target.value)}
          placeholder="Search title, author, or ISBN"
          type="search"
          value={search}
        />
        <SelectFilter label="Reading status" name="status" onChange={updateFilter} value={filters.status}>
          <option value="">All statuses</option>
          <option value="want_to_read">Want to read</option>
          <option value="reading">Reading</option>
          <option value="completed">Completed</option>
        </SelectFilter>
        <SelectFilter label="Category" name="category_id" onChange={updateFilter} value={filters.category_id}>
          <option value="">All categories</option>
          {categories.filter((category) => category.kind === 'category').map((category) => (
            <option key={category.id} value={category.id}>{category.name}</option>
          ))}
        </SelectFilter>
        <SelectFilter label="Genre" name="genre_id" onChange={updateFilter} value={filters.genre_id}>
          <option value="">All genres</option>
          {categories.filter((category) => category.kind === 'genre').map((genre) => (
            <option key={genre.id} value={genre.id}>{genre.name}</option>
          ))}
        </SelectFilter>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
        <label className="flex items-center gap-2 text-xs text-muted">
          Sort by
          <select
            aria-label="Sort books"
            className="h-11 rounded-lg border border-line bg-paper px-2 text-sm text-ink"
            onChange={(event) => updateSort(event.target.value)}
            value={sortedValue}
          >
            <option value="created_at:desc">Recently added</option>
            <option value="created_at:asc">Oldest added</option>
            <option value="last_read:desc">Last read</option>
            <option value="title:asc">Title A–Z</option>
            <option value="title:desc">Title Z–A</option>
            <option value="author:asc">Author A–Z</option>
            <option value="published_year:desc">Newest publication</option>
          </select>
        </label>
        <div aria-label="Book display" className="flex rounded-full border border-line bg-paper p-1" role="group">
          <button
            aria-label="Grid view"
            aria-pressed={view === 'grid'}
            className={`grid h-11 w-11 place-items-center rounded-full ${view === 'grid' ? 'bg-ink text-paper' : 'text-muted'}`}
            onClick={() => setView('grid')}
            type="button"
          >
            <LayoutGrid size={15} />
          </button>
          <button
            aria-label="List view"
            aria-pressed={view === 'list'}
            className={`grid h-11 w-11 place-items-center rounded-full ${view === 'list' ? 'bg-ink text-paper' : 'text-muted'}`}
            onClick={() => setView('list')}
            type="button"
          >
            <List size={15} />
          </button>
        </div>
      </div>

      {actionError && <p aria-live="polite" className="mt-4 rounded-lg bg-[#f7e9e7] px-3 py-2 text-sm text-[#994b50]">{actionError}</p>}
      {error && <p aria-live="polite" className="mt-4 rounded-lg bg-[#f7e9e7] px-3 py-2 text-sm text-[#994b50]">{error}</p>}
      {successMessage && <p aria-live="polite" className="mt-4 rounded-lg bg-[#eaf1e9] px-3 py-2 text-sm text-[#496451]">{successMessage}</p>}

      {loading ? (
        <PageState message="Updating your shelves…" />
      ) : books.length ? (
        <div className={`mt-7 ${view === 'grid' ? 'grid grid-cols-2 gap-x-5 gap-y-9 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5' : 'space-y-3'}`}>
          {books.map((book) => (
            <BookCard
              book={book}
              key={book.id}
              list={view === 'list'}
              onDelete={handleDelete}
              onEdit={(selectedBook) => { setEditingBook(selectedBook); setShowForm(true) }}
            />
          ))}
        </div>
      ) : (
        <div className="mt-7">
          <EmptyState
            action={!search && !filters.status && !filters.category_id && !filters.genre_id
              ? <Button onClick={() => setShowImport(true)}><Upload size={15} /> Smart Import</Button>
              : null}
            description={search || filters.status || filters.category_id || filters.genre_id
              ? 'Try adjusting the search or filters to find another book.'
              : 'Your library is private and ready for the books you choose to add.'}
            title={search || filters.status || filters.category_id || filters.genre_id ? 'No books match these filters' : 'Start with the books you love'}
          />
        </div>
      )}

      {lastPage > 1 && (
        <div className="mt-8 flex items-center justify-center gap-3">
          <Button disabled={page <= 1} onClick={() => {
            setLoading(true)
            setSearchParams((current) => {
              const next = new URLSearchParams(current)
              next.set('page', String(page - 1))
              return next
            }, { replace: true })
          }} variant="secondary">Previous</Button>
          <span className="text-xs text-muted">Page {page} of {lastPage}</span>
          <Button disabled={page >= lastPage} onClick={() => {
            setLoading(true)
            setSearchParams((current) => {
              const next = new URLSearchParams(current)
              next.set('page', String(page + 1))
              return next
            }, { replace: true })
          }} variant="secondary">Next</Button>
        </div>
      )}

      {showForm && (
        <BookFormModal
          book={editingBook}
          categories={categories}
          onCategoryCreated={addCategory}
          onClose={() => { setShowForm(false); setEditingBook(null) }}
          onSaved={reloadBooks}
        />
      )}
      {showImport && (
        <SmartImportModal
          onClose={() => setShowImport(false)}
          onImported={(message) => reloadBooks(message)}
        />
      )}
    </div>
  )
}

function SelectFilter({ children, label, name, onChange, value }) {
  return (
    <select
      aria-label={label}
      className="h-11 min-w-0 rounded-xl border border-line bg-paper px-3 text-base outline-none focus:border-brown sm:text-sm"
      name={name}
      onChange={onChange}
      value={value}
    >
      {children}
    </select>
  )
}
