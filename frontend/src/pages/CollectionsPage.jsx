import { useEffect, useState } from 'react'
import { FolderHeart, Pencil, Plus, Trash2 } from 'lucide-react'
import { Button } from '../components/Button.jsx'
import { EmptyState } from '../components/EmptyState.jsx'
import { Modal } from '../components/Modal.jsx'
import { PageError, PageState } from './DashboardPage.jsx'
import { getBooks } from '../services/bookService.js'
import {
  addBookToCollection,
  deleteCollection,
  getCollection,
  getCollections,
  removeBookFromCollection,
  saveCollection,
} from '../services/collectionService.js'

export function CollectionsPage() {
  const [collections, setCollections] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [actionError, setActionError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [editingCollection, setEditingCollection] = useState(null)
  const [showForm, setShowForm] = useState(false)
  const [managingCollection, setManagingCollection] = useState(null)

  useEffect(() => {
    const controller = new AbortController()
    getCollections(controller.signal)
      .then((result) => {
        setCollections(result)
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

  function reloadCollections() {
    setLoading(true)
    setError('')
    setReloadKey((key) => key + 1)
  }

  function handleSaved(message) {
    setSuccessMessage(message)
    setShowForm(false)
    setEditingCollection(null)
    reloadCollections()
  }

  async function handleDelete(collection) {
    if (!window.confirm(`Permanently delete the “${collection.name}” collection? Its books will remain in your library.`)) return

    setActionError('')
    setSuccessMessage('')
    try {
      await deleteCollection(collection.id)
      setSuccessMessage('Collection permanently deleted. Its books remain in your library.')
      reloadCollections()
    } catch (deleteError) {
      setActionError(deleteError.message)
    }
  }

  if (loading && !collections.length && !error) {
    return <PageState message="Gathering your collections…" />
  }

  if (error && !collections.length) {
    return <PageError message={error} onRetry={reloadCollections} title="Collections could not load" />
  }

  return (
    <div>
      <header className="flex flex-wrap items-end justify-between gap-5">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-brown">Your private library</p>
          <h1 className="mt-2 font-display text-4xl tracking-[-0.03em]">Collections</h1>
          <p className="mt-2 text-sm text-muted">Create personal shelves and gather books around a theme.</p>
        </div>
        <Button onClick={() => { setEditingCollection(null); setShowForm(true) }}>
          <Plus size={16} /> New collection
        </Button>
      </header>

      {actionError && <p aria-live="polite" className="mt-5 rounded-lg bg-[#f7e9e7] px-3 py-2 text-sm text-[#994b50]">{actionError}</p>}
      {successMessage && <p aria-live="polite" className="mt-5 rounded-lg bg-[#eaf1e9] px-3 py-2 text-sm text-[#496451]">{successMessage}</p>}
      {error && <p aria-live="polite" className="mt-5 rounded-lg bg-[#f7e9e7] px-3 py-2 text-sm text-[#994b50]">{error}</p>}

      {loading ? (
        <div className="mt-7"><PageState message="Refreshing your collections…" /></div>
      ) : collections.length ? (
        <div className="mt-7 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {collections.map((collection) => (
            <article className="rounded-2xl border border-line bg-paper p-5" key={collection.id}>
              <div className="flex items-start gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#eee9df] text-brown">
                  <FolderHeart size={18} />
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="truncate font-display text-xl">{collection.name}</h2>
                  <p className="mt-1 text-xs text-muted">
                    {collection.books_count} {collection.books_count === 1 ? 'book' : 'books'}
                  </p>
                </div>
              </div>
              {collection.description && (
                <p className="mt-4 line-clamp-2 text-sm leading-6 text-muted">{collection.description}</p>
              )}
              {collection.books?.length > 0 ? (
                <p className="mt-4 truncate text-xs text-muted">
                  {collection.books.map((book) => book.title).join(' · ')}
                  {collection.books_count > collection.books.length ? ' · …' : ''}
                </p>
              ) : (
                <p className="mt-4 text-xs text-muted">This shelf is ready for its first book.</p>
              )}
              <div className="mt-5 flex flex-wrap gap-2 border-t border-line pt-4">
                <Button onClick={() => setManagingCollection(collection)} variant="secondary">Manage books</Button>
                <Button
                  aria-label={`Edit ${collection.name}`}
                  onClick={() => { setEditingCollection(collection); setShowForm(true) }}
                  variant="quiet"
                >
                  <Pencil size={14} /> Edit
                </Button>
                <Button
                  aria-label={`Delete ${collection.name}`}
                  onClick={() => handleDelete(collection)}
                  variant="quiet"
                >
                  <Trash2 size={14} /> Delete
                </Button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="mt-7">
          <EmptyState
            action={<Button onClick={() => { setEditingCollection(null); setShowForm(true) }}><Plus size={15} /> Create a collection</Button>}
            description="Create a personal shelf, then add or remove books without changing the books in your library."
            title="No collections yet"
          />
        </div>
      )}

      {showForm && (
        <CollectionFormModal
          collection={editingCollection}
          onClose={() => { setShowForm(false); setEditingCollection(null) }}
          onSaved={handleSaved}
        />
      )}

      {managingCollection && (
        <CollectionBooksModal
          collectionId={managingCollection.id}
          onClose={() => setManagingCollection(null)}
          onChanged={reloadCollections}
        />
      )}
    </div>
  )
}

function CollectionFormModal({ collection, onClose, onSaved }) {
  const [name, setName] = useState(collection?.name || '')
  const [description, setDescription] = useState(collection?.description || '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(event) {
    event.preventDefault()
    setSaving(true)
    setError('')

    try {
      await saveCollection(collection?.id, { name, description })
      onSaved(collection ? 'Collection updated.' : 'Collection created.')
    } catch (saveError) {
      setError(Object.values(saveError.errors || {}).flat()[0] || saveError.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal onClose={() => { if (!saving) onClose() }} title={collection ? 'Edit collection' : 'New collection'}>
      <form className="space-y-4" onSubmit={handleSubmit}>
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium">Name</span>
          <input
            autoFocus
            className="h-11 w-full rounded-xl border border-line bg-white px-3 text-base outline-none focus:border-brown sm:text-sm"
            maxLength={120}
            onChange={(event) => setName(event.target.value)}
            required
            value={name}
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium">Description</span>
          <textarea
            className="min-h-24 w-full resize-y rounded-xl border border-line bg-white px-3 py-2.5 text-sm outline-none focus:border-brown"
            maxLength={2000}
            onChange={(event) => setDescription(event.target.value)}
            value={description}
          />
        </label>
        {error && <p aria-live="polite" className="rounded-lg bg-[#f7e9e7] px-3 py-2 text-sm text-[#994b50]">{error}</p>}
        <div className="grid grid-cols-2 gap-2 border-t border-line pt-4 sm:flex sm:justify-end">
          <Button disabled={saving} onClick={onClose} variant="secondary">Cancel</Button>
          <Button disabled={saving} type="submit">{saving ? 'Saving…' : 'Save collection'}</Button>
        </div>
      </form>
    </Modal>
  )
}

function CollectionBooksModal({ collectionId, onClose, onChanged }) {
  const [collection, setCollection] = useState(null)
  const [books, setBooks] = useState([])
  const [page, setPage] = useState(1)
  const [lastPage, setLastPage] = useState(1)
  const [query, setQuery] = useState('')
  const [loadingCollection, setLoadingCollection] = useState(true)
  const [loadingBooks, setLoadingBooks] = useState(true)
  const [collectionError, setCollectionError] = useState('')
  const [booksError, setBooksError] = useState('')
  const [actionError, setActionError] = useState('')
  const [notice, setNotice] = useState('')
  const [busyBookId, setBusyBookId] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    getCollection(collectionId, controller.signal)
      .then(setCollection)
      .catch((requestError) => {
        if (!controller.signal.aborted) setCollectionError(requestError.message)
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingCollection(false)
      })

    return () => controller.abort()
  }, [collectionId, reloadKey])

  useEffect(() => {
    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      getBooks({ q: query.trim(), page, per_page: 12 }, controller.signal)
        .then((result) => {
          setBooks(result.books)
          setLastPage(result.meta.last_page)
          setBooksError('')
        })
        .catch((requestError) => {
          if (!controller.signal.aborted) setBooksError(requestError.message)
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoadingBooks(false)
        })
    }, query ? 180 : 0)

    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [page, query])

  async function changeMembership(book, currentlyIncluded) {
    setBusyBookId(book.id)
    setActionError('')
    setNotice('')

    try {
      if (currentlyIncluded) {
        await removeBookFromCollection(collectionId, book.id)
        setNotice(`Removed “${book.title}” from this collection.`)
      } else {
        await addBookToCollection(collectionId, book.id)
        setNotice(`Added “${book.title}” to this collection.`)
      }

      setReloadKey((key) => key + 1)
      onChanged()
    } catch (requestError) {
      setActionError(requestError.message)
    } finally {
      setBusyBookId(null)
    }
  }

  const includedBookIds = new Set((collection?.books || []).map((book) => book.id))

  return (
    <Modal onClose={onClose} title={collection ? `Books in ${collection.name}` : 'Manage collection books'}>
      {loadingCollection ? (
        <PageState message="Opening this collection…" />
      ) : collectionError ? (
        <PageError message={collectionError} onRetry={() => {
          setLoadingCollection(true)
          setCollectionError('')
          setReloadKey((key) => key + 1)
        }} title="Collection could not load" />
      ) : (
        <div className="space-y-5">
          <section>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">Books in this collection</h3>
            {collection.books.length ? (
              <ul className="mt-2 max-h-40 space-y-2 overflow-y-auto">
                {collection.books.map((book) => (
                  <li className="flex items-center gap-3 rounded-lg border border-line bg-white px-3 py-2" key={book.id}>
                    <span className="min-w-0 flex-1 truncate text-sm">{book.title}</span>
                    <span className="hidden max-w-32 truncate text-xs text-muted sm:block">{book.author || 'Author unknown'}</span>
                    <Button
                      disabled={busyBookId === book.id}
                      onClick={() => changeMembership(book, true)}
                      variant="quiet"
                    >
                      Remove
                    </Button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 rounded-lg bg-cream/60 px-3 py-3 text-sm text-muted">No books have been added to this collection yet.</p>
            )}
          </section>

          <section className="border-t border-line pt-4">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">Add books from your library</h3>
            <input
              aria-label="Search library books to add"
              className="mt-2 h-11 w-full rounded-xl border border-line bg-white px-3 text-base outline-none focus:border-brown sm:text-sm"
              onChange={(event) => { setQuery(event.target.value); setPage(1); setLoadingBooks(true) }}
              placeholder="Search title, author, or ISBN"
              type="search"
              value={query}
            />
            {booksError && <p aria-live="polite" className="mt-3 rounded-lg bg-[#f7e9e7] px-3 py-2 text-xs text-[#994b50]">{booksError}</p>}
            {loadingBooks ? (
              <p className="py-5 text-center text-sm text-muted">Searching your books…</p>
            ) : books.length ? (
              <ul className="mt-3 max-h-52 space-y-2 overflow-y-auto">
                {books.map((book) => {
                  const included = includedBookIds.has(book.id)
                  return (
                    <li className="flex items-center gap-3 rounded-lg border border-line bg-white px-3 py-2" key={book.id}>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm">{book.title}</span>
                        <span className="mt-0.5 block truncate text-xs text-muted">{book.author || 'Author unknown'}</span>
                      </span>
                      <Button
                        disabled={included || busyBookId === book.id}
                        onClick={() => changeMembership(book, false)}
                        variant="secondary"
                      >
                        {included ? 'Added' : busyBookId === book.id ? 'Saving…' : 'Add'}
                      </Button>
                    </li>
                  )
                })}
              </ul>
            ) : (
              <p className="py-5 text-center text-sm text-muted">
                {query ? 'No books match this search.' : 'Your library is empty. Add books before making a collection.'}
              </p>
            )}
            {lastPage > 1 && (
              <div className="mt-3 flex items-center justify-between">
                <Button disabled={page <= 1 || loadingBooks} onClick={() => { setPage((value) => value - 1); setLoadingBooks(true) }} variant="secondary">Previous</Button>
                <span className="text-xs text-muted">Page {page} of {lastPage}</span>
                <Button disabled={page >= lastPage || loadingBooks} onClick={() => { setPage((value) => value + 1); setLoadingBooks(true) }} variant="secondary">Next</Button>
              </div>
            )}
          </section>

          {actionError && <p aria-live="polite" className="rounded-lg bg-[#f7e9e7] px-3 py-2 text-sm text-[#994b50]">{actionError}</p>}
          {notice && <p aria-live="polite" className="rounded-lg bg-[#eaf1e9] px-3 py-2 text-sm text-[#496451]">{notice}</p>}
        </div>
      )}
      <div className="mt-5 flex justify-end border-t border-line pt-4">
        <Button onClick={onClose} variant="secondary">Done</Button>
      </div>
    </Modal>
  )
}
