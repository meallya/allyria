import { useEffect, useState } from 'react'
import { ArrowUpRight, BookOpen, Clock3, Library } from 'lucide-react'
import { Link } from 'react-router-dom'
import { BookCover } from '../components/BookCover.jsx'
import { Button } from '../components/Button.jsx'
import { EmptyState } from '../components/EmptyState.jsx'
import { useAuth } from '../hooks/useAuth.js'
import { getDashboard } from '../services/libraryService.js'

export function DashboardPage() {
  const { user } = useAuth()
  const [dashboard, setDashboard] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    getDashboard(controller.signal)
      .then((result) => { setDashboard(result); setError('') })
      .catch((requestError) => { if (!controller.signal.aborted) setError(requestError.message) })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [reloadKey])

  const retry = () => { setLoading(true); setReloadKey((key) => key + 1) }
  if (loading) return <PageState message="Gathering your shelves…" />
  if (error) return <PageError message={error} onRetry={retry} title="Your library could not load" />

  const firstName = user?.name?.trim().split(/\s+/)[0]
  const lastRead = dashboard?.currently_reading?.[0] || dashboard?.last_read || null
  const recentlyAdded = dashboard?.recently_added || []
  const stats = dashboard?.reading_stats || {}
  const hasBooks = Number(dashboard?.counts?.total_books || 0) > 0

  return (
    <div className="space-y-12">
      <section className="grid items-center gap-8 border-b border-line pb-9 md:grid-cols-[1fr_auto] md:gap-10">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-brown">Your private reading room</p>
          <h1 className="mt-4 max-w-2xl font-display text-4xl leading-[1.05] tracking-[-0.035em] sm:text-[52px]">
            {firstName ? `Happy reading, ${firstName}.` : 'A little room for reading.'}
          </h1>
          <p className="mt-4 max-w-md text-sm leading-6 text-muted">
            Keep the stories you love close, and pick up where you left off.
          </p>
          <Link className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-full bg-ink px-5 text-sm font-medium text-paper hover:bg-[#454347]" to="/library">
            List Book <ArrowUpRight size={15} />
          </Link>
        </div>
        {lastRead ? (
          <article className="grid w-full max-w-[500px] grid-cols-[96px_1fr] items-center gap-5 rounded-2xl bg-[#eee9df] p-4 sm:grid-cols-[118px_1fr] sm:p-5">
            <Link aria-label={`Continue ${lastRead.title}`} to={`/read/${lastRead.id}`} state={{ openingBook: lastRead }}>
              <BookCover bookId={lastRead.id} title={lastRead.title} coverUrl={lastRead.cover_url} />
            </Link>
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-brown">Pick up where you left off</p>
              <Link className="mt-2 block font-display text-2xl leading-tight hover:text-brown" to={`/books/${lastRead.id}`}>{lastRead.title}</Link>
              {lastRead.author && <p className="mt-1 truncate text-xs text-muted">{lastRead.author}</p>}
              <p className="mt-4 text-xs text-muted">
                {lastRead.progress?.total_pages
                  ? `Page ${lastRead.progress.current_page} of ${lastRead.progress.total_pages}`
                  : lastRead.progress?.current_page
                    ? `Page ${lastRead.progress.current_page}`
                    : 'Ready when you are'}
              </p>
              {lastRead.progress?.total_pages > 0 && (
                <div className="mt-2 h-1 overflow-hidden rounded-full bg-white/70">
                  <div className="progress-fill h-full bg-rose" style={{ width: `${Math.min(100, Math.round(lastRead.progress.current_page / lastRead.progress.total_pages * 100))}%` }} />
                </div>
              )}
              <Link className="mt-4 inline-flex min-h-11 items-center gap-2 text-sm font-medium text-rose hover:text-ink" to={`/read/${lastRead.id}`} state={{ openingBook: lastRead }}>
                Continue <ArrowUpRight size={14} />
              </Link>
            </div>
          </article>
        ) : (
          <div className="grid min-h-40 w-full max-w-[430px] place-items-center rounded-2xl border border-dashed border-line p-6 text-center">
            <div>
              <BookOpen className="mx-auto text-brown" size={22} />
              <p className="mt-3 font-display text-xl">Your next story awaits</p>
              <Link className="mt-2 inline-flex min-h-11 items-center text-sm text-rose" to="/library">Explore List Book <ArrowUpRight size={14} /></Link>
            </div>
          </div>
        )}
      </section>

      <section>
        <div className="mb-5 flex items-end justify-between gap-4">
          <div>
            <p className="text-[10px] uppercase tracking-[0.18em] text-muted">On your shelf</p>
            <h2 className="mt-1 font-display text-3xl">Recently added</h2>
          </div>
          <Link className="inline-flex min-h-11 items-center gap-1 text-xs text-muted hover:text-ink" to="/library">All books <ArrowUpRight size={13} /></Link>
        </div>
        {recentlyAdded.length ? (
          <div className="grid grid-cols-2 gap-x-5 gap-y-7 sm:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
            {recentlyAdded.map((book) => (
              <article className="min-w-0" key={book.id}>
                <Link
                  aria-label={`Read ${book.title}`}
                  state={{ openingBook: { id: book.id, title: book.title, cover_url: book.cover_url } }}
                  to={`/read/${book.id}`}
                >
                  <BookCover bookId={book.id} title={book.title} coverUrl={book.cover_url} />
                </Link>
                <Link className="mt-3 block truncate text-sm font-medium hover:text-rose" to={`/books/${book.id}`}>{book.title}</Link>
                {book.author && <p className="mt-1 truncate text-xs text-muted">{book.author}</p>}
              </article>
            ))}
          </div>
        ) : (
          <EmptyState
            action={<Link className="inline-flex min-h-11 items-center rounded-full bg-ink px-5 text-sm font-medium text-paper" to="/library">Add a book</Link>}
            description="Books you add will appear here, ready to return to."
            title={hasBooks ? 'No recent additions' : 'Your shelves are ready'}
          />
        )}
      </section>

      <section className="flex flex-wrap items-end justify-between gap-6 border-t border-line pt-6">
        <div>
          <p className="text-[10px] uppercase tracking-[0.18em] text-muted">This week</p>
          <h2 className="mt-1 font-display text-2xl">A quiet reading rhythm</h2>
        </div>
        <div className="grid grid-cols-3 gap-5 sm:gap-9">
          <Stat icon={Clock3} label="Sessions" value={stats.week_sessions} />
          <Stat icon={BookOpen} label="Pages" value={stats.week_pages} />
          <Stat icon={Library} label="Minutes" value={stats.week_minutes} />
        </div>
      </section>
    </div>
  )
}

function Stat({ icon: Icon, label, value }) {
  if (value === undefined || value === null) return null
  return (
    <div className="min-w-16">
      <div className="flex items-center gap-1.5 text-muted"><Icon size={13} /><span className="text-[10px]">{label}</span></div>
      <p className="mt-1 font-display text-2xl">{value}</p>
    </div>
  )
}

export function PageState({ message }) {
  return <div aria-live="polite" className="grid min-h-64 place-items-center text-sm text-muted">{message}</div>
}

export function PageError({ message, onRetry, title }) {
  return (
    <section className="grid min-h-64 place-items-center rounded-2xl border border-line bg-paper p-6 text-center">
      <div>
        <h2 className="font-display text-2xl">{title}</h2>
        <p className="mt-2 text-sm text-muted">{message}</p>
        <Button className="mt-5" onClick={onRetry} variant="secondary">Try again</Button>
      </div>
    </section>
  )
}
