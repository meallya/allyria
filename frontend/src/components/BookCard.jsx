import { Pencil, Trash2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { BookCover } from './BookCover.jsx'
import { StatusBadge } from './StatusBadge.jsx'

export function BookCard({ book, list = false, onDelete, onEdit }) {
  if (list) {
    return (
      <article className="book-card flex min-w-0 items-center gap-4 rounded-xl border border-line bg-paper p-3 sm:gap-5 sm:p-4">
        <Link
          aria-label={`Read ${book.title}`}
          className="w-16 shrink-0 sm:w-[72px]"
          state={{ openingBook: { id: book.id, title: book.title, cover_url: book.cover_url } }}
          to={`/read/${book.id}`}
        >
          <BookCover bookId={book.id} title={book.title} coverUrl={book.cover_url} />
        </Link>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-sm font-semibold"><Link className="hover:text-rose" to={`/books/${book.id}`}>{book.title}</Link></h2>
          <p className="mt-1 truncate text-xs text-muted">{book.author || 'Author unknown'}</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <StatusBadge status={book.status} />
            {book.category?.name && <span className="text-[11px] text-muted">{book.category.name}</span>}
            {(book.genre_text || book.genre?.name) && <span className="text-[11px] text-muted">· {book.genre_text || book.genre.name}</span>}
          </div>
        </div>
        <BookActions book={book} onDelete={onDelete} onEdit={onEdit} />
      </article>
    )
  }

  return (
    <article className="book-card min-w-0">
      <Link
        aria-label={`Read ${book.title}`}
        state={{ openingBook: { id: book.id, title: book.title, cover_url: book.cover_url } }}
        to={`/read/${book.id}`}
      >
        <BookCover bookId={book.id} title={book.title} coverUrl={book.cover_url} />
      </Link>
      <div className="mt-3 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="truncate text-sm font-medium"><Link className="hover:text-rose" to={`/books/${book.id}`}>{book.title}</Link></h2>
          <p className="mt-1 truncate text-xs text-muted">{book.author || 'Author unknown'}</p>
        </div>
        <StatusBadge status={book.status} />
      </div>
      {(book.category?.name || book.genre_text || book.genre?.name) && (
        <p className="mt-2 truncate text-[11px] text-muted">
          {[book.category?.name, book.genre_text || book.genre?.name].filter(Boolean).join(' · ')}
        </p>
      )}
      <div className="mt-3 flex justify-end">
        <BookActions book={book} onDelete={onDelete} onEdit={onEdit} />
      </div>
    </article>
  )
}

function BookActions({ book, onDelete, onEdit }) {
  return (
    <div className="flex items-center gap-1">
      <button
        aria-label={`Edit ${book.title}`}
        className="grid h-11 w-11 place-items-center rounded-full border border-line/70 bg-paper text-muted shadow-sm hover:bg-cream hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose"
        onClick={() => onEdit(book)}
        type="button"
      >
        <Pencil size={14} />
      </button>
      <button
        aria-label={`Delete ${book.title}`}
        className="grid h-11 w-11 place-items-center rounded-full border border-line/70 bg-paper text-muted shadow-sm hover:bg-[#f7e9e7] hover:text-[#994b50] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose"
        onClick={() => onDelete(book)}
        type="button"
      >
        <Trash2 size={14} />
      </button>
    </div>
  )
}
