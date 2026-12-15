import { useEffect, useRef, useState } from 'react'
import { Upload, X } from 'lucide-react'
import { importBook } from '../services/bookService.js'
import { Modal } from './Modal.jsx'
import { Button } from './Button.jsx'

export function SmartImportModal({ onClose, onImported }) {
  const inputRef = useRef(null)
  const objectUrls = useRef(new Set())
  const [items, setItems] = useState([])
  const [dragging, setDragging] = useState(false)
  const activeUploads = items.some((item) => item.status === 'uploading')
  const activeExtraction = items.some((item) => item.status === 'extracting')
  const activeUploadsRef = useRef(false)

  useEffect(() => () => objectUrls.current.forEach((url) => URL.revokeObjectURL(url)), [])

  function acceptedFiles(files) {
    Array.from(files).forEach((file) => {
      if (!/\.(pdf|epub|txt)$/i.test(file.name)) {
        setItems((current) => [...current, {
          id: crypto.randomUUID(), file, name: file.name, status: 'error',
          error: 'Unsupported format. Choose PDF, EPUB, or TXT.',
        }])
      } else {
        queueFile(file)
      }
    })
  }

  async function queueFile(file) {
    const item = { id: crypto.randomUUID(), file, name: file.name, status: 'extracting', progress: 0, error: '' }
    setItems((current) => [...current, item])

    try {
      const { extractMetadata } = await import('../services/metadataExtraction.js')
      const metadata = await extractMetadata(file)
      if (metadata.coverUrl) objectUrls.current.add(metadata.coverUrl)
      setItems((current) => current.map((entry) => entry.id === item.id
        ? { ...entry, ...metadata, status: 'ready', coverFile: metadata.coverFile }
        : entry))
    } catch (error) {
      setItems((current) => current.map((entry) => entry.id === item.id
        ? {
          ...entry,
          title: file.name.replace(/\.[^.]+$/, '').trim(),
          status: 'ready',
          error: `Metadata extraction failed; importing with the filename as title. ${error.message}`,
        }
        : entry))
    }
  }

  async function uploadItem(item) {
    setItems((current) => current.map((entry) => entry.id === item.id
      ? { ...entry, status: 'uploading', progress: 0, error: '' }
      : entry))

    const formData = new FormData()
    formData.set('book_file', item.file)
    if (item.title) formData.set('title', item.title)
    if (item.author) formData.set('author', item.author)
    if (item.isbn) formData.set('isbn', item.isbn)
    if (item.publisher) formData.set('publisher', item.publisher)
    if (item.published_year) formData.set('published_year', item.published_year)
    if (item.language) formData.set('language', item.language)
    if (item.genre_text) formData.set('genre_text', item.genre_text)
    if (item.description) formData.set('description', item.description)
    if (item.coverFile) formData.set('cover', item.coverFile)

    try {
      await importBook(formData, (progress) => {
        setItems((current) => current.map((entry) => entry.id === item.id
          ? { ...entry, progress }
          : entry))
      })
      setItems((current) => current.map((entry) => entry.id === item.id
        ? { ...entry, status: 'success', progress: 100 }
        : entry))
      onImported('Imported file added to My Library.')
    } catch (error) {
      setItems((current) => current.map((entry) => entry.id === item.id
        ? { ...entry, status: 'error', progress: 0, error: error.errors
          ? Object.values(error.errors).flat()[0]
          : error.message }
        : entry))
    }
  }

  async function uploadAll() {
    if (activeUploadsRef.current) return
    const ready = items.filter((item) => item.status === 'ready')
    activeUploadsRef.current = true
    try {
      for (const item of ready) {
        await uploadItem(item)
      }
    } finally {
      activeUploadsRef.current = false
    }
  }

  function removeItem(item) {
    if (item.coverUrl) {
      URL.revokeObjectURL(item.coverUrl)
      objectUrls.current.delete(item.coverUrl)
    }
    setItems((current) => current.filter((entry) => entry.id !== item.id))
  }

  function requestClose() {
    if (!activeUploadsRef.current && !activeExtraction) onClose()
  }

  return (
    <Modal onClose={requestClose} title="Smart import">
      <div
        className={`grid min-h-36 place-items-center rounded-2xl border border-dashed px-5 text-center transition ${dragging ? 'border-brown bg-cream' : 'border-line bg-white'}`}
        onDragOver={(event) => { event.preventDefault(); setDragging(true) }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => { event.preventDefault(); setDragging(false); acceptedFiles(event.dataTransfer.files) }}
      >
        <div>
          <Upload className="mx-auto text-brown" size={22} />
          <p className="mt-3 text-sm font-medium">Drop PDF, EPUB, or TXT files</p>
          <p className="mt-1 text-xs text-muted">Metadata is read locally. Unsupported files are reported below.</p>
          <Button className="mt-4" onClick={() => inputRef.current?.click()} variant="secondary">Choose files</Button>
          <input
            className="hidden"
            multiple
            onChange={(event) => acceptedFiles(event.target.files)}
            ref={inputRef}
            type="file"
          />
        </div>
      </div>

      {items.length > 0 && (
        <div className="mt-5 space-y-3">
          {items.map((item) => (
            <article className="rounded-xl border border-line bg-white p-3" key={item.id}>
              <div className="flex items-start gap-3">
                {item.coverUrl
                  ? <img alt="" className="h-20 w-14 shrink-0 rounded object-cover" src={item.coverUrl} />
                  : <div className="grid h-20 w-14 shrink-0 place-items-center rounded bg-cream px-2 text-center font-display text-xs">{item.title || item.name}</div>}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{item.title || item.name}</p>
                  <p className="mt-1 truncate text-xs text-muted">{item.author || 'Author not extracted'} · {item.format || fileExtension(item.name)}</p>
                  <p className="mt-2 text-[11px] capitalize text-muted">
                    {item.status === 'ready' ? 'Ready to import' : item.status}
                    {item.status === 'uploading' ? ` · ${item.progress}%` : ''}
                  </p>
                  {item.error && <p className="mt-1 text-xs text-[#994b50]">{item.error}</p>}
                  {item.status === 'uploading' && (
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#ece6da]">
                      <div className="h-full bg-brown" style={{ width: `${item.progress}%` }} />
                    </div>
                  )}
                </div>
                {item.status !== 'uploading' && (
                  <button aria-label={`Remove ${item.name}`} className="grid h-11 w-11 place-items-center rounded-full text-muted hover:bg-cream" onClick={() => removeItem(item)} type="button"><X size={15} /></button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      <div className="mt-5 flex justify-end gap-2 border-t border-line pt-4">
        <Button disabled={activeUploads || activeExtraction} onClick={requestClose} variant="secondary">
          {activeUploads ? 'Uploading…' : activeExtraction ? 'Reading metadata…' : 'Close'}
        </Button>
        <Button disabled={activeUploads || !items.some((item) => item.status === 'ready')} onClick={uploadAll}>
          Import {items.filter((item) => item.status === 'ready').length || ''} file(s)
        </Button>
      </div>
    </Modal>
  )
}

function fileExtension(name) {
  return name.split('.').pop()?.toLowerCase() || ''
}
