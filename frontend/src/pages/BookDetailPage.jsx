import { useEffect, useState } from 'react'
import { Bookmark, Download, Pencil, Trash2, ArrowLeft } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { BookCover } from '../components/BookCover.jsx'
import { BookFormModal } from '../components/BookFormModal.jsx'
import { StatusBadge } from '../components/StatusBadge.jsx'
import { PageError, PageState } from './DashboardPage.jsx'
import { deleteBook, getBook, getCategories } from '../services/bookService.js'

export function BookDetailPage() {
  const { bookId } = useParams()
  const navigate = useNavigate()
  const [book, setBook] = useState(null)
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(false)
  const [actionError, setActionError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    window.localStorage.setItem('allyria:selected-book', bookId)
    Promise.all([getBook(bookId, controller.signal), getCategories(controller.signal)])
      .then(([selected, categoryResult]) => { setBook(selected); setCategories(categoryResult); setError('') })
      .catch((requestError) => { if (!controller.signal.aborted) setError(requestError.message) })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [bookId])

  async function handleDelete() {
    if (!window.confirm(`Permanently delete “${book.title}” and its private files?`)) return
    setActionError('')
    try {
      await deleteBook(book.id)
      window.localStorage.removeItem('allyria:selected-book')
      navigate('/library', { replace: true })
    } catch (deleteError) {
      setActionError(deleteError.message)
    }
  }

  async function refreshBook() {
    setLoading(true)
    setEditing(false)
    setError('')
    try {
      const selected = await getBook(bookId)
      setBook(selected)
    } catch (requestError) {
      setError(`Updated details could not be refreshed: ${requestError.message}`)
    } finally {
      setLoading(false)
    }
  }

  if (loading) return <PageState message="Opening this book…" />
  if (error) return <PageError message={error} onRetry={() => window.location.reload()} title="This book could not be opened" />

  const progress = book.progress
  const metadata = [
    ['Author', book.author],
    ['Category', book.category?.name],
    ['Genre', book.genre_text || book.genre?.name],
    ['Publisher', book.publisher],
    ['Publication year', book.published_year],
    ['Language', book.language],
    ['ISBN', book.isbn],
    ['Format', book.format],
  ].filter(([, value]) => value !== null && value !== undefined && String(value).trim())

  return (
    <div>
      <Link className="mb-6 inline-flex min-h-11 items-center gap-2 text-xs text-muted hover:text-ink" to="/library">
        <ArrowLeft size={14} /> Back to List Book
      </Link>
      {actionError && <p className="mb-4 rounded-lg bg-[#f7e9e7] px-3 py-2 text-sm text-[#994b50]">{actionError}</p>}
      <section className="grid gap-8 md:grid-cols-[minmax(180px,270px)_1fr] lg:grid-cols-[260px_1fr]">
        <div className="mx-auto w-full max-w-[230px] md:mx-0">
          <Link
            aria-label={`Read ${book.title}`}
            state={{ openingBook: { id: book.id, title: book.title, cover_url: book.cover_url } }}
            to={`/read/${book.id}`}
          >
            <BookCover bookId={book.id} coverUrl={book.cover_url} large title={book.title} />
          </Link>
        </div>
        <div className="min-w-0">
          <StatusBadge status={book.status} />
          <h1 className="mt-4 max-w-3xl font-display text-4xl leading-[1.05] tracking-[-0.035em] sm:text-5xl">{book.title}</h1>
          {book.author && <p className="mt-3 text-sm text-muted">{book.author}</p>}
          {book.description && (
            <div className="mt-7 max-w-2xl">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brown">Description</p>
              <p className="mt-3 text-sm leading-7 text-[#57554f]">{book.description}</p>
            </div>
          )}
          <div className="mt-7 flex flex-wrap gap-2">
            {book.files?.length > 0
              ? <Link className="inline-flex min-h-11 items-center rounded-full bg-ink px-5 text-sm font-medium text-paper hover:bg-[#454347]" to={`/read/${book.id}`} state={{ openingBook: book }}>{progress?.current_page ? 'Continue reading' : 'Start reading'} <span className="ml-2">↗</span></Link>
              : <span className="inline-flex min-h-11 items-center rounded-full border border-line px-4 text-sm text-muted">No private reading file</span>}
            <Link aria-label="Open bookmarks" className="grid h-11 w-11 place-items-center rounded-full border border-line bg-paper text-muted hover:text-ink" to={`/read/${book.id}?panel=bookmarks`} state={{ openingBook: book }}><Bookmark size={16} /></Link>
            {book.files?.[0] && (
              <a aria-label="Download book" className="grid h-11 w-11 place-items-center rounded-full border border-line bg-paper text-muted hover:text-ink" href={book.files[0].download_url}><Download size={16} /></a>
            )}
            <button aria-label="Edit book" className="grid h-11 w-11 place-items-center rounded-full border border-line bg-paper text-muted hover:text-ink" onClick={() => setEditing(true)} type="button"><Pencil size={16} /></button>
            <button aria-label="Delete book" className="grid h-11 w-11 place-items-center rounded-full border border-line bg-paper text-muted hover:bg-[#f7e9e7] hover:text-[#994b50]" onClick={handleDelete} type="button"><Trash2 size={16} /></button>
          </div>
          {progress?.total_pages > 0 && (
            <div className="mt-6 max-w-xl">
              <div className="flex justify-between text-xs text-muted"><span>Reading progress</span><span>{progress.current_page} / {progress.total_pages} pages</span></div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-line"><div className="progress-fill h-full bg-brown" style={{ width: `${Math.min(100, Math.round(progress.current_page / progress.total_pages * 100))}%` }} /></div>
            </div>
          )}
        </div>
      </section>
      {metadata.length > 0 && (
        <section className="mt-10 grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
          {metadata.map(([label, value]) => (
            <article className="bg-paper px-5 py-4" key={label}>
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">{label}</p>
              <p className="mt-2 text-sm">{value}</p>
            </article>
          ))}
        </section>
      )}
      {editing && (
        <BookFormModal
          book={book}
          categories={categories}
          onCategoryCreated={(category) => setCategories((current) => [...current, category])}
          onClose={() => setEditing(false)}
          onSaved={() => refreshBook()}
        />
      )}
    </div>
  )
}
