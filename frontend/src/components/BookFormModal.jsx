import { useEffect, useMemo, useState } from 'react'
import { Download, Plus, Trash2 } from 'lucide-react'
import { Button } from './Button.jsx'
import { Modal } from './Modal.jsx'
import { createCategory, deleteBookFile, saveBook } from '../services/bookService.js'

const initialForm = {
  title: '',
  author: '',
  isbn: '',
  publisher: '',
  published_year: '',
  language: '',
  format: '',
  description: '',
  category_id: '',
  genre_id: '',
  status: 'want_to_read',
}

export function BookFormModal({ book, categories, onCategoryCreated, onClose, onSaved }) {
  const [values, setValues] = useState(() => ({
    ...initialForm,
    ...book,
    category_id: book?.category?.id || '',
    genre_id: book?.genre?.id || '',
  }))
  const [cover, setCover] = useState(null)
  const [bookFile, setBookFile] = useState(null)
  const [removeCover, setRemoveCover] = useState(false)
  const [files, setFiles] = useState(book?.files || [])
  const [categoryName, setCategoryName] = useState('')
  const [categoryKind, setCategoryKind] = useState('category')
  const [error, setError] = useState('')
  const [categoryError, setCategoryError] = useState('')
  const [fileError, setFileError] = useState('')
  const [fileNotice, setFileNotice] = useState('')
  const [saving, setSaving] = useState(false)
  const [creatingCategory, setCreatingCategory] = useState(false)
  const [removingFileId, setRemovingFileId] = useState(null)
  const [uploadProgress, setUploadProgress] = useState(null)
  const coverPreview = useMemo(() => cover ? URL.createObjectURL(cover) : null, [cover])

  useEffect(() => () => {
    if (coverPreview) URL.revokeObjectURL(coverPreview)
  }, [coverPreview])

  function updateField(event) {
    const { name, value } = event.target
    setValues((current) => ({ ...current, [name]: value }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setSaving(true)
    setUploadProgress(0)

    const formData = new FormData()
    Object.keys(initialForm).forEach((key) => formData.set(key, values[key] ?? ''))
    if (cover) formData.set('cover', cover)
    formData.set('remove_cover', removeCover ? '1' : '0')
    if (bookFile) formData.set('book_file', bookFile)

    try {
      await saveBook(book?.id, formData, setUploadProgress)
      onSaved(book ? 'Book details updated.' : 'Book added to your library.')
    } catch (saveError) {
      setError(
        Object.values(saveError.errors || {}).flat()[0] ||
          saveError.message ||
          'The book could not be saved.',
      )
    } finally {
      setSaving(false)
    }
  }

  function chooseCover(event) {
    const selected = event.target.files?.[0] || null
    if (selected && book?.cover_url && !cover && !removeCover
      && !window.confirm('Replace the saved cover? The old private image will be deleted after saving.')) {
      event.target.value = ''
      return
    }

    setCover(selected)
    setRemoveCover(false)
  }

  function clearCover() {
    if (cover) {
      setCover(null)
      return
    }

    if (book?.cover_url && !removeCover
      && window.confirm('Remove this saved cover? Its private image will be permanently deleted after saving.')) {
      setRemoveCover(true)
    }
  }

  async function handleDeleteFile(file) {
    if (!window.confirm(`Permanently delete "${file.original_name}" from this book?`)) return

    setRemovingFileId(file.id)
    setFileError('')
    setFileNotice('')

    try {
      await deleteBookFile(book.id, file.id)
      setFiles((current) => current.filter((item) => item.id !== file.id))
      setFileNotice('Book file deleted.')
    } catch (deleteError) {
      setFileError(deleteError.message)
    } finally {
      setRemovingFileId(null)
    }
  }

  async function handleCreateCategory(event) {
    event.preventDefault()
    setCategoryError('')
    setCreatingCategory(true)

    try {
      const newCategory = await createCategory(categoryName.trim(), categoryKind)
      onCategoryCreated(newCategory)
      setValues((current) => ({
        ...current,
        [categoryKind === 'genre' ? 'genre_id' : 'category_id']: String(newCategory.id),
      }))
      setCategoryName('')
    } catch (createError) {
      setCategoryError(
        Object.values(createError.errors || {}).flat()[0] ||
          createError.message ||
          'The category could not be created.',
      )
    } finally {
      setCreatingCategory(false)
    }
  }

  const categoriesForBooks = categories.filter((category) => category.kind === 'category')
  const genres = categories.filter((category) => category.kind === 'genre')
  const displayedCover = coverPreview || (!removeCover ? book?.cover_url : null)
  const requestClose = () => {
    if (!saving) onClose()
  }

  return (
    <Modal onClose={requestClose} title={book ? 'Edit book details' : 'Add a book'}>
      <form className="space-y-4" onSubmit={handleSubmit}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Title" name="title" onChange={updateField} required value={values.title} />
          <Field label="Author" name="author" onChange={updateField} value={values.author || ''} />
          <Field label="ISBN" name="isbn" onChange={updateField} value={values.isbn || ''} />
          <Field label="Publisher" name="publisher" onChange={updateField} value={values.publisher || ''} />
          <Field
            label="Published year"
            max="9999"
            min="0"
            name="published_year"
            onChange={updateField}
            type="number"
            value={values.published_year || ''}
          />
          <Field label="Language" name="language" onChange={updateField} value={values.language || ''} />
          <SelectField label="Category" name="category_id" onChange={updateField} value={values.category_id}>
            <option value="">No category</option>
            {categoriesForBooks.map((category) => (
              <option key={category.id} value={category.id}>{category.name}</option>
            ))}
          </SelectField>
          <SelectField label="Genre" name="genre_id" onChange={updateField} value={values.genre_id}>
            <option value="">No genre</option>
            {genres.map((genre) => <option key={genre.id} value={genre.id}>{genre.name}</option>)}
          </SelectField>
          <SelectField label="Reading status" name="status" onChange={updateField} value={values.status}>
            <option value="want_to_read">Want to read</option>
            <option value="reading">Reading</option>
            <option value="completed">Completed</option>
          </SelectField>
          <SelectField label="Edition format" name="format" onChange={updateField} value={values.format || ''}>
            <option value="">Choose a format</option>
            <option value="print">Print</option>
            <option value="ebook">E-book</option>
            <option value="audiobook">Audiobook</option>
          </SelectField>
        </div>
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium">Description</span>
          <textarea
            className="min-h-24 w-full resize-y rounded-xl border border-line bg-white px-3 py-3 text-base sm:text-sm outline-none focus:border-brown"
            maxLength={10000}
            name="description"
            onChange={updateField}
            value={values.description || ''}
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium">Book cover</span>
          <input
            accept=".jpg,.jpeg,.png,.webp"
            className="block w-full rounded-xl border border-line bg-white px-3 py-2 text-sm file:mr-3 file:rounded-full file:border-0 file:bg-cream file:px-3 file:py-1 file:text-xs"
            onChange={chooseCover}
            type="file"
          />
          <span className="mt-1 block text-[11px] text-muted">JPG, PNG, or WebP up to 5 MB. Stored privately.</span>
          {displayedCover && (
            <div className="mt-3 flex items-center gap-3">
              <img alt="Book cover preview" className="h-24 w-16 rounded-lg border border-line object-cover" src={displayedCover} />
              <Button onClick={clearCover} variant="secondary">
                {cover ? 'Clear selected cover' : 'Remove saved cover'}
              </Button>
            </div>
          )}
        </label>

        <section className="space-y-3 rounded-xl border border-line bg-white p-3">
          <div>
            <p className="text-xs font-medium">Book file</p>
            <p className="mt-1 text-[11px] text-muted">PDF, EPUB, or plain-text TXT up to 34 MB. Stored privately.</p>
          </div>
          {files.length > 0 && (
            <ul className="space-y-2">
              {files.map((file) => (
                <li className="flex items-center gap-2 rounded-lg bg-cream/60 px-3 py-2" key={file.id}>
                  <span className="min-w-0 flex-1 truncate text-xs">{file.original_name}</span>
                  <span className="shrink-0 text-[10px] text-muted">{formatBytes(file.size_bytes)}</span>
                  <a
                    aria-label={`Download ${file.original_name}`}
                    className="grid h-11 w-11 place-items-center rounded-full text-muted hover:bg-paper hover:text-ink"
                    href={file.download_url}
                    title="Download private book file"
                  >
                    <Download size={14} />
                  </a>
                  <button
                    aria-label={`Delete ${file.original_name}`}
                    className="grid h-11 w-11 place-items-center rounded-full text-muted hover:bg-[#f7e9e7] hover:text-[#994b50] disabled:opacity-50"
                    disabled={removingFileId === file.id || saving}
                    onClick={() => handleDeleteFile(file)}
                    type="button"
                  >
                    <Trash2 size={14} />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <input
            accept=".pdf,.epub,.txt,application/pdf,application/epub+zip,text/plain"
            className="block w-full rounded-xl border border-line bg-paper px-3 py-2 text-sm file:mr-3 file:rounded-full file:border-0 file:bg-cream file:px-3 file:py-1 file:text-xs"
            onChange={(event) => {
              setBookFile(event.target.files?.[0] || null)
              setFileError('')
            }}
            type="file"
          />
          {bookFile && <p className="text-xs text-muted">Selected: {bookFile.name} · {formatBytes(bookFile.size)}</p>}
          {fileNotice && <p aria-live="polite" className="text-xs text-[#496451]">{fileNotice}</p>}
          {fileError && <p aria-live="polite" className="text-xs text-[#994b50]">{fileError}</p>}
        </section>

        <div className="rounded-xl border border-line bg-[#f7f4ee] p-3">
          <p className="text-xs font-medium">Create a category or genre</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <input
              aria-label="New category name"
              className="h-11 min-w-[120px] flex-1 rounded-lg border border-line bg-paper px-3 text-sm outline-none focus:border-brown"
              maxLength={100}
              onChange={(event) => setCategoryName(event.target.value)}
              placeholder="Name"
              value={categoryName}
            />
            <select
              aria-label="New category type"
              className="h-11 rounded-lg border border-line bg-paper px-2 text-sm"
              onChange={(event) => setCategoryKind(event.target.value)}
              value={categoryKind}
            >
              <option value="category">Category</option>
              <option value="genre">Genre</option>
            </select>
            <Button disabled={!categoryName.trim() || creatingCategory} onClick={handleCreateCategory} variant="secondary">
              <Plus size={14} /> Add
            </Button>
          </div>
          {categoryError && <p aria-live="polite" className="mt-2 text-xs text-[#994b50]">{categoryError}</p>}
        </div>

        {error && <p aria-live="polite" className="rounded-lg bg-[#f7e9e7] px-3 py-2 text-sm text-[#994b50]">{error}</p>}
        {saving && (
          <div aria-label={`Upload progress ${uploadProgress ?? 0}%`} aria-valuemax="100" aria-valuemin="0" aria-valuenow={uploadProgress ?? 0} className="space-y-1" role="progressbar">
            <div className="h-1.5 overflow-hidden rounded-full bg-[#e8e2d7]">
              <div className="h-full rounded-full bg-brown transition-[width]" style={{ width: `${uploadProgress ?? 0}%` }} />
            </div>
            <p className="text-right text-[11px] text-muted">{uploadProgress ?? 0}% uploaded</p>
          </div>
        )}
        <div className="grid grid-cols-2 gap-2 border-t border-line pt-4 sm:flex sm:justify-end">
          <Button disabled={saving} onClick={requestClose} variant="secondary">Cancel</Button>
          <Button disabled={saving} type="submit">{saving ? 'Saving…' : 'Save book'}</Button>
        </div>
      </form>
    </Modal>
  )
}

function formatBytes(bytes = 0) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function Field({ label, max, min, name, onChange, required = false, type = 'text', value }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-medium">{label}</span>
      <input
        className="h-11 w-full rounded-xl border border-line bg-white px-3 text-base outline-none focus:border-brown sm:text-sm"
        max={max}
        min={min}
        name={name}
        onChange={onChange}
        required={required}
        type={type}
        value={value}
      />
    </label>
  )
}

function SelectField({ children, label, name, onChange, value }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-medium">{label}</span>
      <select
        className="h-11 w-full rounded-xl border border-line bg-white px-3 text-base outline-none focus:border-brown sm:text-sm"
        name={name}
        onChange={onChange}
        value={value}
      >
        {children}
      </select>
    </label>
  )
}
