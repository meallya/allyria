import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowLeft, Bookmark, BookmarkCheck, Highlighter, List, Maximize, Minus, Plus, RotateCcw, Settings } from 'lucide-react'
import { motion, useReducedMotion } from 'framer-motion'
import { Navigate, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { PageTurn } from '../components/PageTurn.jsx'
import { useAuth } from '../hooks/useAuth.js'
import {
  addBookmark, addHighlight, createReadingSession, deleteBookmark, deleteHighlight,
  getBookmarks, getHighlights, getBook, updateProgress,
} from '../services/bookService.js'

const HIGHLIGHT_COLORS = ['#d9c6a1', '#c8d8c0', '#d9c8dc', '#edc7bd']

export function ReaderPage() {
  const { bookId } = useParams()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const locationState = useLocation().state
  const { status } = useAuth()
  const openingBook = locationState?.openingBook
  const [book, setBook] = useState(null)
  const [error, setError] = useState('')
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [location, setLocation] = useState('')
  const [text, setText] = useState('')
  const [theme, setTheme] = useState('light')
  const [fontSize, setFontSize] = useState(18)
  const [fontFamily, setFontFamily] = useState('Georgia')
  const [lineHeight, setLineHeight] = useState(1.8)
  const [bookmarks, setBookmarks] = useState([])
  const [highlights, setHighlights] = useState([])
  const [showHighlights, setShowHighlights] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const [pendingHighlight, setPendingHighlight] = useState(null)
  const [selectedHighlightColor, setSelectedHighlightColor] = useState(HIGHLIGHT_COLORS[0])
  const [pdfZoom, setPdfZoom] = useState(1)
  const [pdfFit, setPdfFit] = useState('page')
  const [textPageLength, setTextPageLength] = useState(3000)
  const [readerFormat, setReaderFormat] = useState('')
  const [bookmarkNotice, setBookmarkNotice] = useState('')
  const [opened, setOpened] = useState(false)
  const [renderedPdfPage, setRenderedPdfPage] = useState(0)
  const [pageTurn, setPageTurn] = useState(null)
  const [isTurning, setIsTurning] = useState(false)
  const [showBookmarks, setShowBookmarks] = useState(searchParams.get('panel') === 'bookmarks')
  const [showOpeningCover, setShowOpeningCover] = useState(() => window.location.pathname.startsWith('/read/'))
  const [coverRevealTriggered, setCoverRevealTriggered] = useState(false)
  const reducedMotion = useReducedMotion() ?? false
  const startedAt = useRef(null)
  const startingPage = useRef(1)
  const sessionEnded = useRef(false)
  const pageRef = useRef(page)
  const locationRef = useRef(location)
  const bookRef = useRef(book)
  const pdfRef = useRef(null)
  const pdfCanvasRef = useRef(null)
  const pdfPageRef = useRef(null)
  const pdfTextLayerRef = useRef(null)
  const pdfHighlightLayerRef = useRef(null)
  const pdfTextLayerConstructorRef = useRef(null)
  const readerBodyRef = useRef(null)
  const textBodyRef = useRef(null)
  const epubRenditionRef = useRef(null)
  const epubRef = useRef(null)
  const epubTouchCleanupRef = useRef([])
  const epubTouchDocumentsRef = useRef(new WeakSet())
  const pageTurnRef = useRef(pageTurn)
  const turningRef = useRef(false)
  const turnSequenceRef = useRef(0)
  const navigatePageRef = useRef(null)
  const fontFamilyRef = useRef(fontFamily)
  const fontSizeRef = useRef(fontSize)
  const lineHeightRef = useRef(lineHeight)
  const highlightsRef = useRef(highlights)

  useEffect(() => { pageRef.current = page }, [page])
  useEffect(() => { locationRef.current = location }, [location])
  useEffect(() => { bookRef.current = book }, [book])
  useEffect(() => { fontFamilyRef.current = fontFamily }, [fontFamily])
  useEffect(() => { fontSizeRef.current = fontSize }, [fontSize])
  useEffect(() => { lineHeightRef.current = lineHeight }, [lineHeight])
  useEffect(() => { highlightsRef.current = highlights }, [highlights])
  useEffect(() => { pageTurnRef.current = pageTurn }, [pageTurn])

  useEffect(() => {
    if (status !== 'authenticated') return
    const controller = new AbortController()
    Promise.all([
      getBook(bookId, controller.signal),
      getBookmarks(bookId).then((saved) => ({ saved })).catch((bookmarkError) => ({ bookmarkError })),
      getHighlights(bookId).then((saved) => ({ saved })).catch((highlightError) => ({ highlightError })),
    ])
      .then(([selected, bookmarkResult, highlightResult]) => {
        if (controller.signal.aborted) return
        setBook(selected)
        const savedProgress = selected.progress
        if (savedProgress?.current_page) setPage(savedProgress.current_page)
        startingPage.current = savedProgress?.current_page || 1
        setLocation(savedProgress?.location || '')
        const saved = bookmarkResult.saved
        setBookmarks(Array.isArray(saved) ? saved : saved?.data || [])
        if (bookmarkResult.bookmarkError) setError(`Bookmarks could not be loaded: ${bookmarkResult.bookmarkError.message}`)
        const highlightSaved = highlightResult.saved
        setHighlights(Array.isArray(highlightSaved) ? highlightSaved : highlightSaved?.data || [])
        if (highlightResult.highlightError) setError(`Highlights could not be loaded: ${highlightResult.highlightError.message}`)
      })
      .catch((requestError) => {
        if (!controller.signal.aborted) {
          setError(requestError.message)
          setShowOpeningCover(false)
        }
      })
    return () => controller.abort()
  }, [bookId, status])

  useEffect(() => () => {
    epubTouchCleanupRef.current.forEach((cleanup) => cleanup())
    epubTouchCleanupRef.current = []
  }, [])

  const openDocument = useCallback(async (selected) => {
    setCoverRevealTriggered(false)
    setOpened(false)
    const file = selected.files?.find((item) => /\.(pdf|epub|txt)$/i.test(item.original_name))
    if (!file) {
      setError('This book has no supported PDF, EPUB, or TXT file.')
      setShowOpeningCover(false)
      return
    }

    const extension = file.original_name.split('.').pop().toLowerCase()
    try {
      const response = await fetch(file.download_url, { credentials: 'include' })
      if (!response.ok) throw new Error(`Could not open file (${response.status}).`)

      if (extension === 'pdf') {
        setReaderFormat('pdf')
        const [{ getDocument, GlobalWorkerOptions, TextLayer }, { default: workerUrl }] = await Promise.all([
          import('pdfjs-dist'),
          import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
        ])
        GlobalWorkerOptions.workerSrc = workerUrl
        pdfTextLayerConstructorRef.current = TextLayer
        const pdf = await getDocument({ data: await response.arrayBuffer() }).promise
        pdfRef.current = pdf
        setTotalPages(pdf.numPages)
        const resumePage = Math.max(1, Math.min(selected.progress?.current_page || 1, pdf.numPages))
        setPage(resumePage)
        setLocation(selected.progress?.location || `page:${resumePage}`)
        setRenderedPdfPage(0)
      } else if (extension === 'epub') {
        setReaderFormat('epub')
        const { default: ePub } = await import('epubjs')
        const epub = ePub(await response.arrayBuffer())
        epubRef.current = epub
        await epub.ready
        const rendition = epub.renderTo('epub-view', { width: '100%', height: '100%', spread: 'none' })
        epubRenditionRef.current = rendition
        rendition.themes.fontSize(`${fontSizeRef.current}px`)
        rendition.themes.font(fontFamilyRef.current)
        rendition.themes.override('line-height', String(lineHeightRef.current))
        setTotalPages(Math.max(1, epub.spine.length))
        setPage(Math.max(1, Math.min(selected.progress?.current_page || 1, epub.spine.length)))
        rendition.on('relocated', (event) => {
          setLocation(event.start.cfi)
          const index = epub.spine.spineItems.findIndex((item) => item.href === event.start.href)
          if (index >= 0) setPage(index + 1)
        })
        rendition.on('selected', (cfiRange, contents) => {
          const selection = contents?.window?.getSelection?.()
          const selectedText = selection?.toString().trim() || ''
          if (!selectedText || !selection?.rangeCount) return
          const selectionRange = selection.getRangeAt(0)
          const frame = contents?.document?.defaultView?.frameElement
          const bounds = selectionRange.getBoundingClientRect()
          const frameBounds = frame?.getBoundingClientRect()
          setPendingHighlight({
            text: selectedText,
            location: `epub-cfi:${cfiRange}`,
            page: pageRef.current,
            format: 'epub',
            x: Math.max(8, Math.min(window.innerWidth - 180, (frameBounds?.left || 0) + bounds.left + bounds.width / 2 - 80)),
            y: Math.max(8, (frameBounds?.top || 0) + bounds.top - 52),
          })
        })
        rendition.on('rendered', (_section, view) => {
          const document = view?.contents?.document
          if (!document || epubTouchDocumentsRef.current.has(document)) return
          epubTouchDocumentsRef.current.add(document)
          document.documentElement.style.touchAction = 'pan-y'
          if (document.body) document.body.style.touchAction = 'pan-y'

          let start = null
          let mouseStart = null
          let touchPointerId = null
          let mousePointerId = null
          const onPointerDown = (event) => {
            if (event.pointerType !== 'touch' && event.pointerType !== 'pen') {
              if (event.pointerType === 'mouse' && event.button === 0) {
                const width = document.documentElement.clientWidth
                const edgeSize = Math.min(48, width * 0.12)
                if (event.clientX <= edgeSize || event.clientX >= width - edgeSize) {
                  if (!document.getSelection()?.toString()) {
                    mouseStart = { x: event.clientX, y: event.clientY, time: performance.now() }
                    mousePointerId = event.pointerId
                    try { event.target.setPointerCapture?.(event.pointerId) } catch { /* capture unavailable */ }
                  }
                }
              }
              return
            }
            start = { x: event.clientX, y: event.clientY, time: performance.now() }
            touchPointerId = event.pointerId
            try { event.target.setPointerCapture?.(event.pointerId) } catch { /* capture unavailable */ }
          }
          const onPointerUp = (event) => {
            if (mouseStart && event.pointerType === 'mouse') {
              const deltaX = event.clientX - mouseStart.x
              const deltaY = event.clientY - mouseStart.y
              const elapsed = Math.max(1, performance.now() - mouseStart.time)
              const qualifies = Math.abs(deltaX) > document.documentElement.clientWidth * 0.22
                || (Math.abs(deltaX) > 24 && Math.abs(deltaX) / elapsed > 0.55)
              if (qualifies && Math.abs(deltaX) > Math.abs(deltaY) * 1.2 && !document.getSelection()?.toString()) {
                navigatePageRef.current?.(deltaX < 0 ? 1 : -1)
              }
              if (mousePointerId !== null) {
                try {
                  if (event.target.hasPointerCapture?.(mousePointerId)) event.target.releasePointerCapture(mousePointerId)
                } catch { /* capture already released */ }
              }
              mousePointerId = null
              mouseStart = null
            }
            if (!start) return
            const deltaX = event.clientX - start.x
            const deltaY = event.clientY - start.y
            const elapsed = Math.max(1, performance.now() - start.time)
            const qualifies = Math.abs(deltaX) > document.documentElement.clientWidth * 0.35
              || (Math.abs(deltaX) > 24 && Math.abs(deltaX) / elapsed > 0.65)
            const selectedText = document.getSelection()?.toString() || ''
            if (qualifies && Math.abs(deltaX) > Math.abs(deltaY) * 1.2 && !selectedText) {
              navigatePageRef.current?.(deltaX < 0 ? 1 : -1)
            }
            if (touchPointerId !== null) {
              try {
                if (event.target.hasPointerCapture?.(touchPointerId)) event.target.releasePointerCapture(touchPointerId)
              } catch { /* capture already released */ }
            }
            touchPointerId = null
            start = null
          }
          const onMouseDown = (event) => {
            if (event.button !== 0) return
            const width = document.documentElement.clientWidth
            const edgeSize = Math.min(48, width * 0.12)
            if (event.clientX > edgeSize && event.clientX < width - edgeSize) return
            if (document.getSelection()?.toString()) return
            mouseStart = { x: event.clientX, y: event.clientY, time: performance.now() }
          }
          const onMouseUp = (event) => {
            if (!mouseStart) return
            const deltaX = event.clientX - mouseStart.x
            const deltaY = event.clientY - mouseStart.y
            const elapsed = Math.max(1, performance.now() - mouseStart.time)
            const qualifies = Math.abs(deltaX) > document.documentElement.clientWidth * 0.22
              || (Math.abs(deltaX) > 24 && Math.abs(deltaX) / elapsed > 0.55)
            const selectedText = document.getSelection()?.toString() || ''
            if (qualifies && Math.abs(deltaX) > Math.abs(deltaY) * 1.2 && !selectedText) {
              navigatePageRef.current?.(deltaX < 0 ? 1 : -1)
            }
            mouseStart = null
          }
          const cancelPointerGesture = () => {
            start = null
            mouseStart = null
            touchPointerId = null
            mousePointerId = null
          }
          document.addEventListener('pointerdown', onPointerDown, { passive: true })
          document.addEventListener('pointerup', onPointerUp, { passive: true })
          document.addEventListener('pointercancel', cancelPointerGesture, { passive: true })
          document.addEventListener('lostpointercapture', cancelPointerGesture, { passive: true })
          document.addEventListener('mousedown', onMouseDown, { passive: true })
          document.addEventListener('mouseup', onMouseUp, { passive: true })
          epubTouchCleanupRef.current.push(() => {
            document.removeEventListener('pointerdown', onPointerDown)
            document.removeEventListener('pointerup', onPointerUp)
            document.removeEventListener('pointercancel', cancelPointerGesture)
            document.removeEventListener('lostpointercapture', cancelPointerGesture)
            document.removeEventListener('mousedown', onMouseDown)
            document.removeEventListener('mouseup', onMouseUp)
          })
        })
        await rendition.display(selected.progress?.location || undefined)
        setCoverRevealTriggered(true)
        highlightsRef.current.forEach((highlight) => {
          if (highlight.location?.startsWith('epub-cfi:')) {
            rendition.annotations.add(
              'highlight',
              highlight.location.replace(/^epub-cfi:/, ''),
              {},
              null,
              'allyria-highlight',
              { fill: highlight.color || '#d9c6a1', 'fill-opacity': '0.45', 'mix-blend-mode': 'multiply' },
            )
          }
        })
      } else {
        setReaderFormat('txt')
        const contents = await response.text()
        setText(contents)
        const pageLength = getTextPageLength(readerBodyRef.current, fontSizeRef.current, lineHeightRef.current)
        const pages = Math.max(1, Math.ceil(contents.length / pageLength))
        setTotalPages(pages)
        const savedOffset = parseOffset(selected.progress?.location)
        const resumePage = savedOffset === null
          ? Math.max(1, Math.min(selected.progress?.current_page || 1, pages))
          : Math.min(pages, Math.floor(savedOffset / pageLength) + 1)
        const offset = savedOffset ?? (resumePage - 1) * pageLength
        setTextPageLength(pageLength)
        setPage(resumePage)
        setLocation(`offset:${offset}`)
      }

      startedAt.current = new Date()
      sessionEnded.current = false
      setOpened(true)
    } catch (requestError) {
      setError(requestError.message)
      setShowOpeningCover(false)
    }
  }, [])

  useEffect(() => {
    if (!book) return
    const timer = window.setTimeout(() => openDocument(book), 0)
    return () => window.clearTimeout(timer)
  }, [book, openDocument])

  useEffect(() => {
    if (!pdfRef.current || !pdfCanvasRef.current || !opened) return
    let cancelled = false
    setRenderedPdfPage(0)
    const render = async () => {
      try {
        const pdfPage = await pdfRef.current.getPage(page)
        if (cancelled) return
        const canvas = pdfCanvasRef.current
        const area = readerBodyRef.current
        const pageContainer = pdfPageRef.current
        const textLayerContainer = pdfTextLayerRef.current
        const highlightLayer = pdfHighlightLayerRef.current
        const viewport = getPdfViewport(pdfPage, area, pdfFit, pdfZoom)
        const ratio = window.devicePixelRatio || 1
        const context = canvas.getContext('2d')
        canvas.width = Math.floor(viewport.width * ratio)
        canvas.height = Math.floor(viewport.height * ratio)
        canvas.style.width = `${viewport.width}px`
        canvas.style.height = `${viewport.height}px`
        pageContainer.style.width = `${viewport.width}px`
        pageContainer.style.height = `${viewport.height}px`
        textLayerContainer.replaceChildren()
        textLayerContainer.style.setProperty('--total-scale-factor', String(viewport.scale))
        textLayerContainer.style.width = `${viewport.width}px`
        textLayerContainer.style.height = `${viewport.height}px`
        highlightLayer.replaceChildren()
        await pdfPage.render({ canvasContext: context, canvas, viewport, transform: ratio !== 1 ? [ratio, 0, 0, ratio, 0, 0] : null }).promise
        if (cancelled) return
        const textContent = await pdfPage.getTextContent()
        const TextLayer = pdfTextLayerConstructorRef.current
        if (!TextLayer) throw new Error('PDF text selection is not supported by this PDF.js build.')
        const textLayer = new TextLayer({ textContentSource: textContent, container: textLayerContainer, viewport })
        await textLayer.render()
        if (cancelled) return
        renderPdfHighlights(textLayerContainer, highlightLayer, highlightsRef.current, page)
        setLocation(`page:${page}`)
        setRenderedPdfPage(page)
        setCoverRevealTriggered(true)
      } catch (renderError) {
        if (!cancelled) {
          setError(`Page could not be rendered: ${renderError.message}`)
          setShowOpeningCover(false)
          const activeTurn = pageTurnRef.current
          if (activeTurn?.type === 'pdf' && activeTurn.phase === 'wait' && activeTurn.target === page) {
            setPageTurn(null)
            pageTurnRef.current = null
            turningRef.current = false
            setIsTurning(false)
          }
        }
      }
    }
    render()
    window.addEventListener('resize', render)
    return () => {
      cancelled = true
      window.removeEventListener('resize', render)
    }
  }, [opened, page, pdfFit, pdfZoom])

  useEffect(() => {
    const activeTurn = pageTurnRef.current
    if (activeTurn?.type !== 'pdf' || activeTurn.phase !== 'wait' || renderedPdfPage !== activeTurn.target) return

    setPageTurn(null)
    pageTurnRef.current = null
    turningRef.current = false
    setIsTurning(false)
  }, [renderedPdfPage])

  useEffect(() => {
    if (readerFormat === 'pdf' && pdfTextLayerRef.current && pdfHighlightLayerRef.current) {
      renderPdfHighlights(pdfTextLayerRef.current, pdfHighlightLayerRef.current, highlights, page)
    }
  }, [highlights, page, readerFormat])

  useEffect(() => {
    if (!opened || !book) return
    const timer = window.setTimeout(async () => {
      try {
        await updateProgress(book.id, {
          current_page: page,
          total_pages: totalPages,
          location: location || `page:${page}`,
        })
        setError((current) => current.startsWith('Progress could not be saved:') ? '' : current)
      } catch (saveError) {
        setError(`Progress could not be saved: ${saveError.message}`)
      }
    }, 750)
    return () => window.clearTimeout(timer)
  }, [book, location, opened, page, totalPages])

  const finishSession = useCallback(async () => {
    const currentBook = bookRef.current
    if (!currentBook || !startedAt.current || sessionEnded.current) return null
    sessionEnded.current = true
    const endedAt = new Date()
    try {
      await createReadingSession(currentBook.id, {
        started_at: startedAt.current.toISOString(),
        ended_at: endedAt.toISOString(),
        pages_read: Math.max(0, pageRef.current - startingPage.current),
        duration_seconds: Math.max(1, Math.round((endedAt - startedAt.current) / 1000)),
      })
      return null
    } catch (sessionError) {
      sessionEnded.current = false
      return sessionError
    }
  }, [])

  useEffect(() => () => { finishSession() }, [finishSession, bookId])

  useEffect(() => {
    if (epubRenditionRef.current) {
      epubRenditionRef.current.themes.fontSize(`${fontSize}px`)
      epubRenditionRef.current.themes.font(fontFamily)
    }
  }, [fontFamily, fontSize])

  useEffect(() => {
    if (!epubRenditionRef.current) return
    const colors = theme === 'dark'
      ? { color: '#eee9df', background: '#171719' }
      : theme === 'sepia'
        ? { color: '#473a28', background: '#efe4c9' }
        : { color: '#292a2d', background: '#faf8f2' }
    epubRenditionRef.current.themes.override('color', colors.color)
    epubRenditionRef.current.themes.override('background', colors.background)
  }, [theme])

  useEffect(() => {
    epubRenditionRef.current?.themes.override('line-height', String(lineHeight))
  }, [lineHeight])

  useEffect(() => {
    if (!opened || readerFormat !== 'txt' || !text || !textBodyRef.current) return
    const frame = window.requestAnimationFrame(() => {
      setCoverRevealTriggered(true)
    })
    return () => window.cancelAnimationFrame(frame)
  }, [opened, page, readerFormat, text, textPageLength])

  useEffect(() => {
    if (!opened || readerFormat !== 'txt' || !text || !readerBodyRef.current) return undefined

    const resizeTextPages = () => {
      const nextLength = getTextPageLength(readerBodyRef.current, fontSize, lineHeight)
      const currentOffset = parseOffset(locationRef.current)
        ?? Math.max(0, (pageRef.current - 1) * textPageLength)
      if (nextLength === textPageLength) return

      const nextTotal = Math.max(1, Math.ceil(text.length / nextLength))
      const nextPage = Math.max(1, Math.min(nextTotal, Math.floor(currentOffset / nextLength) + 1))
      setTextPageLength(nextLength)
      setTotalPages(nextTotal)
      setPage(nextPage)
      setLocation(`offset:${currentOffset}`)
    }

    resizeTextPages()
    window.addEventListener('resize', resizeTextPages)
    return () => window.removeEventListener('resize', resizeTextPages)
  }, [fontSize, lineHeight, opened, readerFormat, text, textPageLength])

  useEffect(() => {
    if (!opened || readerFormat !== 'txt' || !textBodyRef.current) return undefined
    const offset = parseOffset(location)
    if (offset === null) return undefined

    const element = textBodyRef.current
    const pageStart = (page - 1) * textPageLength
    const localRatio = Math.max(0, Math.min(1, (offset - pageStart) / textPageLength))
    const frame = window.requestAnimationFrame(() => {
      element.scrollTop = localRatio * Math.max(0, element.scrollHeight - element.clientHeight)
    })
    return () => window.cancelAnimationFrame(frame)
  }, [location, opened, page, readerFormat, textPageLength])

  const gotoLocation = useCallback((bookmark) => {
    const savedLocation = bookmark.location || ''
    if (pdfRef.current) {
      const match = savedLocation.match(/^page:(\d+)$/)
      const target = Number(bookmark.page || match?.[1] || 1)
      const targetPage = Math.max(1, Math.min(totalPages, target))
      setPage(targetPage)
      setLocation(`page:${targetPage}`)
    } else if (epubRenditionRef.current) {
      epubRenditionRef.current.display(savedLocation || undefined).catch((navError) => {
        setError(`Could not open bookmark: ${navError.message}`)
      })
    } else if (text) {
      const offset = parseOffset(savedLocation)
      const targetOffset = Math.min(text.length, offset === null ? (Math.max(1, Number(bookmark.page) || 1) - 1) * textPageLength : offset)
      setPage(Math.max(1, Math.min(totalPages, Math.floor(targetOffset / textPageLength) + 1)))
      setLocation(`offset:${targetOffset}`)
    }
    setShowBookmarks(false)
  }, [text, textPageLength, totalPages])

  useEffect(() => {
    function handleReaderKeydown(event) {
      if (
        status !== 'authenticated'
        || !opened
        || showOpeningCover
        || isTurning
        || pendingHighlight
        || showHighlights
        || showBookmarks
        || showSettings
        || event.altKey
        || event.ctrlKey
        || event.metaKey
        || event.target.closest?.('input, textarea, select, button, [contenteditable="true"]')
        || window.getSelection()?.toString()
      ) return

      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
        event.preventDefault()
        navigatePageRef.current?.(event.key === 'ArrowRight' ? 1 : -1)
      }
    }

    window.addEventListener('keydown', handleReaderKeydown)
    return () => window.removeEventListener('keydown', handleReaderKeydown)
  }, [isTurning, opened, pendingHighlight, showBookmarks, showHighlights, showOpeningCover, showSettings, status])

  useEffect(() => {
    navigatePageRef.current = navigatePage
  })

  if (status === 'loading') return <div className="grid min-h-screen place-items-center bg-[#f4efe5] text-sm text-muted">Opening reader…</div>
  if (status !== 'authenticated') return <Navigate replace to="/login" state={{ from: { pathname: `/read/${bookId}` } }} />
  if (!book) return (
    <>
      {showOpeningCover && (
        <motion.div
          aria-hidden="true"
          layoutId={`book-cover-${openingBook?.id || bookId}`}
          className="reader-cover-opening fixed inset-0 z-[60] grid place-items-center overflow-hidden bg-[#eee9df]"
          animate={coverRevealTriggered ? { opacity: 0 } : { opacity: 1 }}
          initial={{ opacity: 1 }}
          onAnimationComplete={() => {
            if (coverRevealTriggered) setShowOpeningCover(false)
          }}
          style={{ pointerEvents: 'none' }}
        >
          {openingBook?.cover_url
            ? <img alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover" src={openingBook.cover_url} />
            : <span className="px-8 text-center font-display text-[clamp(2.5rem,9vw,7rem)] leading-tight text-ink">{openingBook?.title || 'Opening book'}</span>}
        </motion.div>
      )}
      <div className="grid min-h-screen place-items-center bg-[#f4efe5] px-5 text-center text-sm text-muted">{error || 'Loading book…'}</div>
    </>
  )

  const isPdf = readerFormat === 'pdf'
  const isEpub = readerFormat === 'epub'
  const themeClasses = theme === 'dark'
    ? 'bg-[#171719] text-[#eee9df]'
    : theme === 'sepia'
      ? 'bg-[#efe4c9] text-[#473a28]'
      : 'bg-[#faf8f2] text-[#292a2d]'
  const navigationDisabled = !opened
    || showOpeningCover
    || isTurning
    || Boolean(pendingHighlight)
    || showHighlights
    || showBookmarks
    || showSettings
  const swipeDisabled = navigationDisabled || (isPdf && pdfZoom > 1)

  async function saveAndExit() {
    try {
      await updateProgress(book.id, { current_page: page, total_pages: totalPages, location: location || `page:${page}` })
      const sessionError = await finishSession()
      if (sessionError) {
        setBookmarkNotice(`Reading session could not be recorded: ${sessionError.message}. Select Exit to retry.`)
        return
      }
      navigate(`/books/${bookId}`)
    } catch (saveError) {
      setError(`Progress could not be saved: ${saveError.message}`)
    }
  }

  function captureTxtSelection() {
    captureTextSelection(textBodyRef.current, 'txt', (pageRef.current - 1) * textPageLength)
  }

  function capturePdfSelection() {
    captureTextSelection(pdfTextLayerRef.current, 'pdf')
  }

  function captureTextSelection(container, format, baseOffset = 0) {
    if (!container) return
    const selection = window.getSelection()
    if (!selection || selection.rangeCount === 0) return
    const range = selection.getRangeAt(0)
    if (!container.contains(range.commonAncestorContainer)) return
    const rawText = selection.toString()
    const selectedText = rawText.trim()
    if (!selectedText) return
    const prefix = document.createRange()
    prefix.selectNodeContents(container)
    prefix.setEnd(range.startContainer, range.startOffset)
    const leadingTrim = rawText.length - rawText.trimStart().length
    const start = baseOffset + prefix.toString().length + leadingTrim
    const end = start + selectedText.length
    const bounds = range.getBoundingClientRect()
    const x = Math.max(8, Math.min(window.innerWidth - 180, bounds.left + bounds.width / 2 - 80))
    const y = Math.max(8, bounds.top - 52)
    setPendingHighlight({
      text: selectedText,
      location: format === 'pdf'
        ? `pdf-page:${pageRef.current}:${start}-${end}`
        : `offset:${start}-${end}`,
      page: pageRef.current,
      format,
      x,
      y,
    })
  }

  async function savePendingHighlight() {
    if (!pendingHighlight || !book) return
    try {
      const created = await addHighlight(book.id, {
        text: pendingHighlight.text,
        location: pendingHighlight.location,
        page: pendingHighlight.page,
        color: selectedHighlightColor,
      })
      setHighlights((current) => [...current, {
        ...(created || {}),
        text: pendingHighlight.text,
        location: pendingHighlight.location,
        page: pendingHighlight.page,
        color: selectedHighlightColor,
      }])
      setPendingHighlight(null)
      setBookmarkNotice('Highlight saved.')
    } catch (requestError) {
      setBookmarkNotice(`Highlight could not be saved: ${requestError.message}`)
    }
  }

  async function toggleBookmark() {
    setBookmarkNotice('')
    const currentLocation = location || `page:${page}`
    const existing = bookmarks.find((item) => item.location === currentLocation)
    try {
      if (existing) {
        await deleteBookmark(book.id, existing.id)
        setBookmarks((current) => current.filter((item) => item.id !== existing.id))
        setBookmarkNotice('Bookmark removed.')
      } else {
        const created = await addBookmark(book.id, { page, location: currentLocation, label: `Page ${page}` })
        setBookmarks((current) => [...current, created])
        setBookmarkNotice('Bookmark added.')
      }
    } catch (requestError) {
      setBookmarkNotice(`Bookmark action failed: ${requestError.message}`)
    }
  }

  function renderTextPage(pageNumber, interactive = false) {
    const start = (pageNumber - 1) * textPageLength
    const pageText = text.slice(start, start + textPageLength)

    return (
      <article
        className={`page-turn-text-content mx-auto max-w-3xl whitespace-pre-wrap ${interactive ? 'overflow-y-auto' : ''}`}
        onKeyUp={interactive ? captureTxtSelection : undefined}
        onMouseUp={interactive ? captureTxtSelection : undefined}
        onScroll={interactive ? (event) => {
          const element = event.currentTarget
          const ratio = element.scrollTop / Math.max(1, element.scrollHeight - element.clientHeight)
          setLocation(`offset:${Math.min(text.length, start + Math.round(ratio * textPageLength))}`)
        } : undefined}
        onTouchEnd={interactive ? captureTxtSelection : undefined}
        ref={interactive ? textBodyRef : undefined}
        style={{ fontFamily, fontSize, lineHeight }}
      >
        {renderHighlightedText(pageText, highlights, start)}
      </article>
    )
  }

  async function renderPdfPreview(targetPage) {
    const area = readerBodyRef.current
    const pdf = pdfRef.current
    if (!area || !pdf) throw new Error('The PDF page is not ready to turn.')

    const pdfPage = await pdf.getPage(targetPage)
    const viewport = getPdfViewport(pdfPage, area, pdfFit, pdfZoom)
    const ratio = window.devicePixelRatio || 1
    const canvas = document.createElement('canvas')
    canvas.width = Math.floor(viewport.width * ratio)
    canvas.height = Math.floor(viewport.height * ratio)
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Could not prepare the next PDF page.')

    await pdfPage.render({
      canvasContext: context,
      canvas,
      viewport,
      transform: ratio !== 1 ? [ratio, 0, 0, ratio, 0, 0] : null,
    }).promise

    return { src: canvas.toDataURL('image/png'), width: viewport.width, height: viewport.height }
  }

  function finishPageTurn() {
    setPageTurn(null)
    pageTurnRef.current = null
    turningRef.current = false
    setIsTurning(false)
  }

  function handlePageTurnComplete(id) {
    const activeTurn = pageTurnRef.current
    if (!activeTurn || activeTurn.id !== id || activeTurn.phase !== 'out') return

    if (activeTurn.type === 'pdf') {
      setLocation(`page:${activeTurn.target}`)
      setPage(activeTurn.target)
      setRenderedPdfPage(0)
      const waitingTurn = { ...activeTurn, phase: 'wait' }
      pageTurnRef.current = waitingTurn
      setPageTurn(waitingTurn)
      return
    }

    if (activeTurn.type === 'txt') {
      const offset = Math.min(text.length, (activeTurn.target - 1) * textPageLength)
      setPage(activeTurn.target)
      setLocation(`offset:${offset}`)
    }
    finishPageTurn()
  }

  async function handleEpubTurnMidpoint(id) {
    const activeTurn = pageTurnRef.current
    if (!activeTurn || activeTurn.id !== id || activeTurn.type !== 'epub') return
    const method = activeTurn.direction > 0 ? 'next' : 'prev'
    await epubRenditionRef.current?.[method]()
  }

  function handlePageTurnError(turnError) {
    setError(`Page turn failed: ${turnError.message}`)
  }

  async function navigatePage(direction) {
    if (
      !opened
      || showOpeningCover
      || turningRef.current
      || pendingHighlight
      || showHighlights
      || showBookmarks
      || showSettings
      || window.getSelection()?.toString()
    ) return

    const id = ++turnSequenceRef.current
    turningRef.current = true
    setIsTurning(true)

    if (epubRenditionRef.current) {
      const turn = { id, type: 'epub', phase: 'out', direction }
      pageTurnRef.current = turn
      setPageTurn(turn)
      return
    }

    const target = Math.max(1, Math.min(totalPages, page + direction))
    if (target === page) {
      finishPageTurn()
      return
    }

    if (pdfRef.current) {
      try {
        if (renderedPdfPage !== page || !pdfCanvasRef.current?.width) {
          throw new Error('Wait for the current page to finish rendering.')
        }

        const outgoing = {
          src: pdfCanvasRef.current.toDataURL('image/png'),
          width: Number.parseFloat(pdfCanvasRef.current.style.width),
          height: Number.parseFloat(pdfCanvasRef.current.style.height),
        }
        const incoming = await renderPdfPreview(target)
        const turn = {
          id,
          type: 'pdf',
          phase: 'out',
          direction,
          target,
          outgoing: <img alt="" className="page-turn-image" src={outgoing.src} style={{ width: outgoing.width, height: outgoing.height }} />,
          incoming: <img alt="" className="page-turn-image" src={incoming.src} style={{ width: incoming.width, height: incoming.height }} />,
        }
        pageTurnRef.current = turn
        setPageTurn(turn)
      } catch (turnError) {
        setError(`Page turn failed: ${turnError.message}`)
        finishPageTurn()
      }
      return
    }

    if (text) {
      const turn = {
        id,
        type: 'txt',
        phase: 'out',
        direction,
        target,
        outgoing: renderTextPage(page),
        incoming: renderTextPage(target),
      }
      pageTurnRef.current = turn
      setPageTurn(turn)
      return
    }

    finishPageTurn()
  }

  async function fullscreen() {
    try {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen()
      else await document.exitFullscreen()
    } catch (requestError) {
      setBookmarkNotice(`Fullscreen unavailable: ${requestError.message}`)
    }
  }

  return (
    <>
      {showOpeningCover && (
        <motion.div
          aria-hidden="true"
          layoutId={`book-cover-${book?.id || openingBook?.id || bookId}`}
          className="reader-cover-opening fixed inset-0 z-[60] grid place-items-center overflow-hidden bg-[#eee9df]"
          animate={coverRevealTriggered && (!isPdf || (renderedPdfPage === page))
            ? { opacity: reducedMotion ? 0 : [1, 1, 0] }
            : { opacity: 1 }}
          initial={{ opacity: 1 }}
          onAnimationComplete={() => {
            if (coverRevealTriggered && (!isPdf || renderedPdfPage === page)) setShowOpeningCover(false)
          }}
          style={{ pointerEvents: 'none' }}
          transition={reducedMotion
            ? { duration: 0.08 }
            : { duration: 0.9, times: [0, 0.72, 1], ease: 'easeInOut' }}
        >
          {(book?.cover_url || openingBook?.cover_url)
            ? <img alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover" src={book?.cover_url || openingBook?.cover_url} />
            : <span className="px-8 text-center font-display text-[clamp(2.5rem,9vw,7rem)] leading-tight text-ink">{book?.title || openingBook?.title || 'Opening book'}</span>}
        </motion.div>
      )}
      <main className={`fixed inset-0 z-50 flex flex-col ${themeClasses}`}>
      <header className="flex min-h-16 shrink-0 items-center justify-between gap-1 border-b border-black/10 px-2 sm:gap-3 sm:px-5">
        <button aria-label="Exit reader" className="flex min-h-11 shrink-0 items-center gap-2 rounded-full px-2 text-sm" onClick={saveAndExit} type="button"><ArrowLeft size={17} /><span className="hidden sm:inline">Exit</span></button>
        <p className="min-w-0 flex-1 truncate text-center text-xs font-medium sm:text-sm">{book.title}</p>
        <div className="flex shrink-0 items-center gap-0 sm:gap-1">
          <button aria-label={isPdf ? 'Zoom out' : 'Decrease font size'} className="grid h-10 w-9 place-items-center rounded-full hover:bg-black/5 sm:w-10" disabled={isTurning} onClick={() => isPdf ? setPdfZoom((value) => Math.max(0.5, value - 0.1)) : setFontSize((value) => Math.max(14, value - 1))} type="button"><Minus size={15} /></button>
          <button aria-label={isPdf ? 'Zoom in' : 'Increase font size'} className="grid h-10 w-9 place-items-center rounded-full hover:bg-black/5 sm:w-10" disabled={isTurning} onClick={() => isPdf ? setPdfZoom((value) => Math.min(3, value + 0.1)) : setFontSize((value) => Math.min(28, value + 1))} type="button"><Plus size={15} /></button>
          {isPdf && <button aria-label="Reset zoom" className="hidden h-10 w-10 place-items-center rounded-full hover:bg-black/5 sm:grid" disabled={isTurning} onClick={() => setPdfZoom(1)} type="button"><RotateCcw size={14} /></button>}
          <button aria-label="Toggle bookmark" className="grid h-10 w-9 place-items-center rounded-full hover:bg-black/5 sm:w-10" onClick={toggleBookmark} type="button">
            {bookmarks.some((item) => item.location === (location || `page:${page}`)) ? <BookmarkCheck size={17} /> : <Bookmark size={17} />}
          </button>
          <button aria-label="Show bookmarks" className="grid h-10 w-9 place-items-center rounded-full hover:bg-black/5 sm:hidden" onClick={() => setShowBookmarks((value) => !value)} type="button"><List size={15} /></button>
          <button aria-label="Show highlights" className="grid h-10 w-9 place-items-center rounded-full hover:bg-black/5" onClick={() => setShowHighlights((value) => !value)} type="button"><Highlighter size={15} /></button>
          <button aria-label="Reader settings" className="hidden h-10 w-10 place-items-center rounded-full hover:bg-black/5 sm:grid" onClick={() => setShowSettings((value) => !value)} type="button"><Settings size={15} /></button>
          <button aria-label="Fullscreen" className="grid h-10 w-9 place-items-center rounded-full hover:bg-black/5 sm:w-10" onClick={fullscreen} type="button"><Maximize size={15} /></button>
        </div>
      </header>

      <div className="flex min-h-12 shrink-0 items-center justify-center gap-1 border-b border-black/10 px-1 sm:gap-3">
        <select aria-label="Reader theme" className="h-10 max-w-24 rounded-lg border border-current/20 bg-transparent px-1.5 text-[11px] sm:px-2 sm:text-xs" onChange={(event) => setTheme(event.target.value)} value={theme}>
          <option value="light">Light</option><option value="dark">Dark</option><option value="sepia">Sepia</option>
        </select>
        <select aria-label="Font family" className="h-10 max-w-28 rounded-lg border border-current/20 bg-transparent px-1.5 text-[11px] sm:px-2 sm:text-xs" onChange={(event) => setFontFamily(event.target.value)} value={fontFamily}>
          <option value="Georgia">Serif</option><option value="Arial, sans-serif">Sans</option><option value="monospace">Mono</option>
        </select>
        <select aria-label="Line spacing" className="h-10 max-w-24 rounded-lg border border-current/20 bg-transparent px-1.5 text-[11px] sm:px-2 sm:text-xs" onChange={(event) => setLineHeight(Number(event.target.value))} value={lineHeight}>
          <option value="1.4">Compact</option><option value="1.8">Regular</option><option value="2.2">Wide</option>
        </select>
        {isPdf && (
          <>
            <button className={`h-9 rounded-full px-2 text-[11px] ${pdfFit === 'page' ? 'bg-black/10' : 'hover:bg-black/5'}`} disabled={isTurning} onClick={() => { setPdfFit('page'); setPdfZoom(1) }} type="button">Fit page</button>
            <button className={`h-9 rounded-full px-2 text-[11px] ${pdfFit === 'width' ? 'bg-black/10' : 'hover:bg-black/5'}`} disabled={isTurning} onClick={() => { setPdfFit('width'); setPdfZoom(1) }} type="button">Fit width</button>
          </>
        )}
        <button aria-label="Show bookmarks" className="hidden h-10 w-10 place-items-center rounded-full hover:bg-black/5 sm:grid" onClick={() => setShowBookmarks((value) => !value)} type="button"><List size={15} /></button>
        <button aria-label="Reader settings" className="grid h-10 w-10 place-items-center rounded-full hover:bg-black/5 sm:hidden" onClick={() => setShowSettings((value) => !value)} type="button"><Settings size={15} /></button>
      </div>

      {error && <p aria-live="polite" className="shrink-0 bg-[#f7e9e7] px-4 py-2 text-center text-xs text-[#994b50]">{error}</p>}
      {bookmarkNotice && <p aria-live="polite" className="shrink-0 px-4 py-1 text-center text-xs text-muted">{bookmarkNotice}</p>}
      {pendingHighlight && (
        <div
          aria-label="Selection actions"
          className="fixed z-[70] flex max-w-[calc(100vw-16px)] flex-wrap items-center gap-2 rounded-xl border border-line bg-paper p-2 text-ink shadow-lg"
          role="toolbar"
          style={{ left: `${pendingHighlight.x}px`, top: `${pendingHighlight.y}px` }}
        >
          <span className="max-w-40 truncate px-1 text-xs">{pendingHighlight.text}</span>
          <div aria-label="Highlight color" className="flex items-center gap-1" role="group">
            {HIGHLIGHT_COLORS.map((color, index) => (
              <button
                aria-label={`Highlight color ${index + 1}`}
                aria-pressed={selectedHighlightColor === color}
                className="grid h-9 w-9 place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brown"
                key={color}
                onClick={() => setSelectedHighlightColor(color)}
                onPointerDown={(event) => event.preventDefault()}
                style={{ backgroundColor: color }}
                type="button"
              >
                {selectedHighlightColor === color && <span aria-hidden="true" className="h-2 w-2 rounded-full bg-ink/70" />}
              </button>
            ))}
          </div>
          <button
            className="min-h-10 rounded-lg bg-ink px-3 text-xs font-medium text-paper hover:bg-[#454347]"
            onClick={savePendingHighlight}
            onPointerDown={(event) => event.preventDefault()}
            type="button"
          >
            Save highlight
          </button>
          <button
            aria-label="Dismiss selection actions"
            className="min-h-10 px-2 text-xs text-muted"
            onClick={() => setPendingHighlight(null)}
            onPointerDown={(event) => event.preventDefault()}
            type="button"
          >
            Close
          </button>
        </div>
      )}

      <div className={`relative min-h-0 flex-1 ${isPdf ? 'overflow-auto' : ''}`} ref={readerBodyRef}>
        <PageTurn
          navigationDisabled={navigationDisabled}
          onComplete={handlePageTurnComplete}
          onError={handlePageTurnError}
          onMidpoint={handleEpubTurnMidpoint}
          onSwipe={(direction) => navigatePageRef.current?.(direction)}
          swipeDisabled={swipeDisabled}
          transition={pageTurn}
        >
          <div className={`h-full min-h-0 w-full ${pageTurn ? 'pointer-events-none' : ''}`}>
            {isPdf && (
              <div className="reader-pdf-page relative mx-auto" ref={pdfPageRef}>
                <canvas className="block" onKeyUp={capturePdfSelection} onMouseUp={capturePdfSelection} onTouchEnd={capturePdfSelection} ref={pdfCanvasRef} />
                <div
                  aria-label={`Selectable text on page ${page}`}
                  className="allyria-pdf-text-layer textLayer"
                  onKeyUp={capturePdfSelection}
                  onMouseUp={capturePdfSelection}
                  onTouchEnd={capturePdfSelection}
                  ref={pdfTextLayerRef}
                  role="document"
                />
                <div aria-hidden="true" className="reader-pdf-highlights" ref={pdfHighlightLayerRef} />
              </div>
            )}
            {isEpub && <div className="h-full" id="epub-view" />}
            {!isPdf && !isEpub && opened && renderTextPage(page, true)}
          </div>
        </PageTurn>
        {showBookmarks && (
          <aside className="absolute right-2 top-2 z-10 w-[min(320px,calc(100%-16px))] rounded-2xl border border-black/10 bg-paper p-4 text-ink shadow-xl sm:right-4 sm:top-4">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium">Bookmarks</p>
              <button aria-label="Close bookmarks" className="min-h-11 px-3 text-xs text-muted" onClick={() => setShowBookmarks(false)} type="button">Close</button>
            </div>
            {bookmarks.length ? (
              <div className="mt-2 max-h-[45vh] space-y-1 overflow-y-auto">
                {bookmarks.map((bookmark) => (
                  <button className="flex min-h-11 w-full items-center justify-between rounded-lg px-3 text-left text-xs hover:bg-cream" key={bookmark.id} onClick={() => gotoLocation(bookmark)}>
                    <span>{bookmark.label || `Page ${bookmark.page}`}</span><span className="text-muted">Go</span>
                  </button>
                ))}
              </div>
            ) : <p className="mt-3 text-xs text-muted">No saved bookmarks.</p>}
          </aside>
        )}
        {showHighlights && (
          <aside className="absolute right-2 top-2 z-10 w-[min(340px,calc(100%-16px))] rounded-2xl border border-black/10 bg-paper p-4 text-ink shadow-xl sm:right-4 sm:top-4">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium">Highlights</p>
              <button aria-label="Close highlights" className="min-h-11 px-3 text-xs text-muted" onClick={() => setShowHighlights(false)} type="button">Close</button>
            </div>
            {highlights.length ? (
              <div className="mt-2 max-h-[45vh] space-y-2 overflow-y-auto">
                {highlights.map((highlight) => (
                  <div className="rounded-lg border border-line p-3" key={highlight.id}>
                    <button
                      className="w-full text-left"
                      onClick={async () => {
                        if (highlight.location?.startsWith('epub-cfi:')) {
                          await epubRenditionRef.current?.display(highlight.location.replace(/^epub-cfi:/, ''))
                        } else if (highlight.location?.startsWith('pdf-page:')) {
                          const targetPage = Number(highlight.location.match(/^pdf-page:(\d+):/)?.[1] || highlight.page || 1)
                          setPage(Math.max(1, Math.min(totalPages, targetPage)))
                        } else if (highlight.location?.startsWith('offset:')) {
                          const start = Number(highlight.location.match(/^offset:(\d+)/)?.[1] || 0)
                          setPage(Math.floor(start / textPageLength) + 1)
                          setLocation(`offset:${start}`)
                        } else if (highlight.page) {
                          setPage(Math.max(1, Math.min(totalPages, highlight.page)))
                        }
                        setShowHighlights(false)
                      }}
                      type="button"
                    >
                      <span className="mb-1 block text-[10px] uppercase tracking-[0.12em] text-muted">Page {highlight.page || '—'}</span>
                      <span className="line-clamp-3 text-xs leading-5">{highlight.text}</span>
                    </button>
                    <button
                      aria-label="Delete highlight"
                      className="mt-2 min-h-8 text-xs text-[#994b50]"
                      onClick={async () => {
                        try {
                          await deleteHighlight(book.id, highlight.id)
                          setHighlights((current) => current.filter((item) => item.id !== highlight.id))
                          if (highlight.location?.startsWith('epub-cfi:')) epubRenditionRef.current?.annotations.remove(highlight.location.replace(/^epub-cfi:/, ''), 'highlight')
                        } catch (requestError) {
                          setBookmarkNotice(`Highlight could not be removed: ${requestError.message}`)
                        }
                      }}
                      type="button"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="mt-3">
                <p className="text-xs text-muted">
                  {isPdf ? 'Select PDF text to save a highlight.' : 'Select text to add a highlight.'}
                </p>
              </div>
            )}
          </aside>
        )}
        {showSettings && (
          <aside className="absolute right-2 top-2 z-10 w-[min(300px,calc(100%-16px))] rounded-2xl border border-black/10 bg-paper p-4 text-ink shadow-xl sm:right-4 sm:top-4">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium">Reading settings</p>
              <button aria-label="Close settings" className="min-h-11 px-3 text-xs text-muted" onClick={() => setShowSettings(false)} type="button">Close</button>
            </div>
            <div className="mt-3 space-y-4">
              <label className="block text-xs text-muted">
                Theme
                <select className="form-control mt-1" onChange={(event) => setTheme(event.target.value)} value={theme}>
                  <option value="light">Light</option><option value="dark">Dark</option><option value="sepia">Sepia</option>
                </select>
              </label>
              <label className="block text-xs text-muted">
                Font
                <select className="form-control mt-1" onChange={(event) => setFontFamily(event.target.value)} value={fontFamily}>
                  <option value="Georgia">Serif</option><option value="Arial, sans-serif">Sans</option><option value="monospace">Mono</option>
                </select>
              </label>
              {isPdf && (
                <div>
                  <p className="mb-2 text-xs text-muted">Zoom</p>
                  <div className="flex gap-2">
                    <button className="h-10 flex-1 rounded-lg border border-line" onClick={() => setPdfZoom((value) => Math.max(0.5, value - 0.1))} type="button">−</button>
                    <button className="h-10 flex-1 rounded-lg border border-line" onClick={() => setPdfZoom(1)} type="button">Reset</button>
                    <button className="h-10 flex-1 rounded-lg border border-line" onClick={() => setPdfZoom((value) => Math.min(3, value + 0.1))} type="button">+</button>
                  </div>
                </div>
              )}
            </div>
          </aside>
        )}
      </div>

      <footer className="flex h-16 shrink-0 items-center justify-center gap-3 border-t border-black/10 px-2">
        <button aria-label="Previous page" className="min-h-11 rounded-full border border-current/20 px-3 text-xs sm:px-4 sm:text-sm" disabled={showOpeningCover || page <= 1 || isTurning} onClick={() => navigatePage(-1)} type="button">Previous</button>
        <span className="min-w-20 text-center text-xs">{page} / {totalPages}</span>
        <button aria-label="Next page" className="min-h-11 rounded-full border border-current/20 px-3 text-xs sm:px-4 sm:text-sm" disabled={showOpeningCover || page >= totalPages || isTurning} onClick={() => navigatePage(1)} type="button">Next</button>
      </footer>
      </main>
    </>
  )
}

function parseOffset(value) {
  const match = value?.match(/^offset:(\d+)(?:-\d+)?$/)
  return match ? Number(match[1]) : null
}

function getTextPageLength(area, fontSize, lineHeight) {
  const width = Math.max(220, area?.clientWidth || window.innerWidth) - 48
  const height = Math.max(300, area?.clientHeight || window.innerHeight - 128) - 48
  const charactersPerLine = Math.max(24, Math.floor(width / (fontSize * 0.52)))
  const linesPerScreen = Math.max(10, Math.floor(height / (fontSize * lineHeight)))

  return Math.max(600, charactersPerLine * linesPerScreen)
}

function getPdfViewport(pdfPage, area, fit, zoom) {
  const base = pdfPage.getViewport({ scale: 1 })
  const availableWidth = Math.max(1, area.clientWidth - 24)
  const availableHeight = Math.max(1, area.clientHeight - 24)
  const fitScale = fit === 'width'
    ? availableWidth / base.width
    : Math.min(availableWidth / base.width, availableHeight / base.height)

  return pdfPage.getViewport({ scale: Math.max(0.1, fitScale * zoom) })
}

function getOffsetRange(location) {
  const match = location?.match(/^offset:(\d+)-(\d+)$/)
  return match ? { start: Number(match[1]), end: Number(match[2]) } : null
}

function getPdfRange(location) {
  const match = location?.match(/^pdf-page:(\d+):(\d+)-(\d+)$/)
  return match
    ? { page: Number(match[1]), start: Number(match[2]), end: Number(match[3]) }
    : null
}

function highlightColor(value) {
  return HIGHLIGHT_COLORS.includes(value) ? value : HIGHLIGHT_COLORS[0]
}

function renderHighlightedText(value, highlights, baseOffset = 0) {
  const ranges = highlights
    .map((highlight) => ({ ...getOffsetRange(highlight.location), color: highlightColor(highlight.color) }))
    .filter((range) => Number.isInteger(range.start) && range.end > range.start)
    .map((range) => ({
      ...range,
      start: Math.max(0, Math.min(value.length, range.start - baseOffset)),
      end: Math.max(0, Math.min(value.length, range.end - baseOffset)),
    }))
    .filter((range) => range.end > range.start)
  const boundaries = [...new Set([0, value.length, ...ranges.flatMap(({ start, end }) => [start, end])])].sort((a, b) => a - b)
  return boundaries.slice(0, -1).map((start, index) => {
    const end = boundaries[index + 1]
    if (end <= start) return null
    const highlight = ranges.find((range) => range.start < end && range.end > start)
    const content = value.slice(start, end)
    return highlight
      ? <mark key={`${start}-${end}`} style={{ backgroundColor: highlight.color, color: 'inherit' }}>{content}</mark>
      : <span key={`${start}-${end}`}>{content}</span>
  })
}

function rangeForTextOffsets(container, start, end) {
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT)
  let node
  let position = 0
  let startNode = null
  let endNode = null
  let startOffset = 0
  let endOffset = 0
  while ((node = walker.nextNode())) {
    const nextPosition = position + node.textContent.length
    if (!startNode && start >= position && start <= nextPosition) {
      startNode = node
      startOffset = Math.min(node.textContent.length, start - position)
    }
    if (end >= position && end <= nextPosition) {
      endNode = node
      endOffset = Math.min(node.textContent.length, end - position)
      break
    }
    position = nextPosition
  }
  if (!startNode || !endNode) return null
  const range = document.createRange()
  range.setStart(startNode, startOffset)
  range.setEnd(endNode, endOffset)
  return range
}

function renderPdfHighlights(textLayer, highlightLayer, highlights, page) {
  highlightLayer.replaceChildren()
  const rootBounds = textLayer.getBoundingClientRect()
  highlights.forEach((highlight) => {
    const rangeData = getPdfRange(highlight.location)
    if (!rangeData || rangeData.page !== page || rangeData.end <= rangeData.start) return
    const range = rangeForTextOffsets(textLayer, rangeData.start, rangeData.end)
    if (!range) return
    Array.from(range.getClientRects()).forEach((rect) => {
      const mark = document.createElement('span')
      mark.className = 'reader-pdf-highlight'
      mark.style.left = `${rect.left - rootBounds.left}px`
      mark.style.top = `${rect.top - rootBounds.top}px`
      mark.style.width = `${rect.width}px`
      mark.style.height = `${rect.height}px`
      mark.style.backgroundColor = `${highlightColor(highlight.color)}88`
      highlightLayer.append(mark)
    })
  })
}

export default ReaderPage
