import { useEffect, useState } from 'react'
import { Bookmark, Clock3, FolderHeart, NotebookPen, Settings } from 'lucide-react'
import { EmptyState } from '../components/EmptyState.jsx'
import { PageError, PageState } from './DashboardPage.jsx'
import { useAuth } from '../hooks/useAuth.js'
import { getOverview } from '../services/libraryService.js'

const sections = {
  collections: {
    endpoint: 'collections',
    title: 'Collections',
    description: 'Small shelves within your library, gathered around a theme.',
    emptyTitle: 'No collections yet',
    emptyDescription: 'Collections will appear here when you start grouping books into personal shelves.',
    icon: FolderHeart,
  },
  history: {
    endpoint: 'reading-history',
    title: 'Reading History',
    description: 'A quiet record of your reading sessions.',
    emptyTitle: 'Your history is clear',
    emptyDescription: 'Reading sessions will be listed here once they are recorded.',
    icon: Clock3,
  },
  bookmarks: {
    endpoint: 'bookmarks',
    title: 'Bookmarks',
    description: 'Passages and pages you have saved along the way.',
    emptyTitle: 'No bookmarks saved',
    emptyDescription: 'Bookmarked pages will be collected here when that workflow is available.',
    icon: Bookmark,
  },
  notes: {
    endpoint: 'notes',
    title: 'Notes',
    description: 'Your thoughts connected to books in your library.',
    emptyTitle: 'No notes yet',
    emptyDescription: 'Notes will appear here after you add them to a book.',
    icon: NotebookPen,
  },
  settings: {
    endpoint: 'settings',
    title: 'Settings',
    description: 'Your account and personal library preferences.',
    emptyTitle: 'No preferences saved',
    emptyDescription: 'Your library preferences will be listed here when you choose them.',
    icon: Settings,
  },
}

export function LibrarySectionPage({ section }) {
  const config = sections[section]
  const { user } = useAuth()
  const [records, setRecords] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const Icon = config.icon

  useEffect(() => {
    const controller = new AbortController()

    getOverview(config.endpoint, controller.signal)
      .then((result) => {
        setRecords(Array.isArray(result) ? result : result.data || [])
        setError('')
      })
      .catch((requestError) => {
        if (!controller.signal.aborted) setError(requestError.message)
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [config.endpoint, reloadKey])

  if (loading) return <PageState message={`Opening ${config.title.toLowerCase()}…`} />
  if (error) {
    return (
      <PageError
        message={error}
        onRetry={() => {
          setLoading(true)
          setError('')
          setReloadKey((key) => key + 1)
        }}
        title={`${config.title} could not load`}
      />
    )
  }

  return (
    <div>
      <header className="mb-8">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-brown">Your private library</p>
        <h1 className="mt-2 font-display text-4xl tracking-[-0.03em]">{config.title}</h1>
        <p className="mt-2 text-sm text-muted">{config.description}</p>
      </header>

      {section === 'settings' && (
        <section className="mb-5 rounded-2xl border border-line bg-paper p-5 sm:p-6">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-full bg-[#eee9df] text-brown">
              <Icon size={18} />
            </span>
            <div>
              <h2 className="text-sm font-medium">{user?.name}</h2>
              <p className="mt-1 text-xs text-muted">{user?.email}</p>
            </div>
          </div>
        </section>
      )}

      {records.length === 0 ? (
        <EmptyState description={config.emptyDescription} title={config.emptyTitle} />
      ) : (
        <div className="space-y-3">
          {records.map((record) => (
            <RecordCard key={record.id ?? record.key} record={record} section={section} />
          ))}
        </div>
      )}
    </div>
  )
}

function RecordCard({ record, section }) {
  const bookLabel = record.book?.title

  return (
    <article className="rounded-xl border border-line bg-paper p-4 sm:p-5">
      {section === 'collections' && (
        <>
          <h2 className="font-display text-xl">{record.name}</h2>
          <p className="mt-1 text-xs text-muted">{record.books_count} {record.books_count === 1 ? 'book' : 'books'}</p>
          {record.books?.length > 0 && (
            <p className="mt-3 truncate text-sm text-muted">{record.books.map((book) => book.title).join(' · ')}</p>
          )}
        </>
      )}
      {section === 'history' && (
        <>
          <h2 className="text-sm font-medium">{bookLabel || 'Book no longer available'}</h2>
          <p className="mt-1 text-xs text-muted">{formatDate(record.started_at)}</p>
          <p className="mt-2 text-xs text-muted">
            {record.pages_read ?? 0} pages · {formatDuration(record.duration_seconds)}
          </p>
        </>
      )}
      {section === 'bookmarks' && (
        <>
          <p className="text-xs text-muted">{bookLabel || 'Book no longer available'}{record.page ? ` · page ${record.page}` : ''}</p>
          <h2 className="mt-2 font-display text-lg">{record.label || 'Saved passage'}</h2>
          {record.excerpt && <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-muted">{record.excerpt}</p>}
        </>
      )}
      {section === 'notes' && (
        <>
          <p className="text-xs text-muted">{bookLabel || 'Book no longer available'}{record.page ? ` · page ${record.page}` : ''}</p>
          <p className="mt-2 whitespace-pre-wrap text-sm leading-6">{record.content}</p>
          <p className="mt-3 text-[11px] text-muted">{formatDate(record.updated_at)}</p>
        </>
      )}
      {section === 'settings' && (
        <>
          <h2 className="text-sm font-medium">{record.key}</h2>
          <pre className="mt-2 overflow-auto text-xs text-muted">{JSON.stringify(record.value, null, 2)}</pre>
        </>
      )}
    </article>
  )
}

function formatDate(value) {
  if (!value) return 'Date not recorded'
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
}

function formatDuration(seconds = 0) {
  const minutes = Math.floor(seconds / 60)
  return minutes >= 60 ? `${Math.floor(minutes / 60)} hr ${minutes % 60} min` : `${minutes} min`
}
