function clean(value) {
  if (typeof value !== 'string') return ''
  return value.replace(/\s+/g, ' ').trim()
}

function firstValue(...values) {
  return values.map(clean).find(Boolean) || ''
}

function yearFrom(...values) {
  const date = firstValue(...values)
  return date.match(/\b(?:1[5-9]\d{2}|20\d{2}|21\d{2})\b/)?.[0] || ''
}

function isbnFrom(...values) {
  for (const value of values) {
    const match = clean(value).match(/\bISBN(?:-1[03])?\s*[:=]?\s*([0-9Xx][0-9Xx\s-]{8,20}[0-9Xx])\b/i)
    if (match) {
      const isbn = match[1].replace(/[\s-]/g, '').toUpperCase()
      if (isbn.length === 10 || isbn.length === 13) return isbn
    }
    const identifier = clean(value).match(/\burn:isbn:(97[89][0-9\s-]{10,16}|[0-9]{9}[0-9Xx])\b/i)
      || clean(value).match(/\b(97[89][0-9\s-]{10,16})\b/i)
    if (identifier) {
      const isbn = identifier[1].replace(/[\s-]/g, '').toUpperCase()
      if (isbn.length === 10 || isbn.length === 13) return isbn
    }
  }
  return ''
}

function metadataValue(metadata, keys) {
  for (const key of keys) {
    try {
      const value = metadata?.get?.(key)
      if (Array.isArray(value)) {
        const found = value.map((item) => typeof item === 'object' ? item?.['#text'] : item).map(clean).filter(Boolean).join(', ')
        if (found) return found
      }
      const normalized = clean(typeof value === 'object' ? value?.['#text'] : value)
      if (normalized) return normalized
    } catch {
      // Metadata packets are optional and can contain unsupported values.
    }
  }
  return ''
}

export async function extractMetadata(file) {
  const extension = file.name.split('.').pop()?.toLowerCase()
  const fallbackTitle = file.name.replace(/\.[^.]+$/, '').trim()
  if (extension === 'txt') {
    return { title: fallbackTitle, format: 'TXT' }
  }

  if (extension === 'pdf') {
    const [{ getDocument, GlobalWorkerOptions }, { default: workerUrl }] = await Promise.all([
      import('pdfjs-dist'),
      import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
    ])
    GlobalWorkerOptions.workerSrc = workerUrl
    const pdf = await getDocument({ data: await file.arrayBuffer() }).promise
    const metadata = await pdf.getMetadata().catch(() => ({ info: {}, metadata: null }))
    const info = metadata.info || {}
    const xmp = metadata.metadata
    const title = firstValue(info.Title, metadataValue(xmp, ['dc:title'])) || fallbackTitle
    const author = firstValue(info.Author, metadataValue(xmp, ['dc:creator']))
    const publisher = firstValue(info.Publisher, metadataValue(xmp, ['dc:publisher']))
    const description = firstValue(info.Description, metadataValue(xmp, ['dc:description']))
    const genreText = firstValue(info.Genre, info.Subject, metadataValue(xmp, ['dc:subject']))
    const language = firstValue(info.Language, metadataValue(xmp, ['dc:language']))
    const date = firstValue(info.PublicationDate, info.PublishedDate, metadataValue(xmp, ['dc:date']))
    const identifier = metadataValue(xmp, ['dc:identifier'])
    const page = await pdf.getPage(1)
    const originalViewport = page.getViewport({ scale: 1 })
    const maxDimension = 1400
    const maxPixels = 2_000_000
    const scale = Math.min(
      0.8,
      maxDimension / originalViewport.width,
      maxDimension / originalViewport.height,
      Math.sqrt(maxPixels / (originalViewport.width * originalViewport.height)),
    )
    const viewport = page.getViewport({ scale })
    const canvas = document.createElement('canvas')
    canvas.width = viewport.width
    canvas.height = viewport.height
    await page.render({ canvasContext: canvas.getContext('2d'), canvas, viewport }).promise
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.82))
    return {
      title,
      author,
      publisher,
      description,
      genre_text: genreText,
      language,
      isbn: isbnFrom(info.ISBN, identifier, info.Keywords),
      published_year: yearFrom(date),
      format: 'PDF',
      ...(blob ? { coverFile: coverFile(blob, 'cover.jpg'), coverUrl: URL.createObjectURL(blob) } : {}),
    }
  }

  if (extension === 'epub') {
    const { default: ePub } = await import('epubjs')
    const book = ePub(await file.arrayBuffer())
    await book.ready
    const metadata = await book.loaded.metadata
    const metadataObject = book.package?.metadata || {}
    let coverFileValue
    let coverUrl
    try {
      const source = await book.coverUrl()
      if (source) {
        const response = await fetch(source)
        if (response.ok) {
          let blob = await response.blob()
          if (!['image/jpeg', 'image/png', 'image/webp'].includes(blob.type)) {
            const image = await createImageBitmap(blob)
            const canvas = document.createElement('canvas')
            canvas.width = image.width
            canvas.height = image.height
            canvas.getContext('2d').drawImage(image, 0, 0)
            blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9))
            image.close()
          }
          const ext = extensionForMime(blob.type)
          coverFileValue = coverFile(blob, `cover.${ext}`)
          coverUrl = URL.createObjectURL(blob)
        }
      }
    } catch {
      // Covers are optional; leave the title placeholder when no cover can be read.
    }
    const identifier = firstValue(metadata.identifier, metadataObject.identifier)
    const creators = Array.isArray(metadata.creator) ? metadata.creator.join(', ') : metadata.creator
    const subject = Array.isArray(metadata.subject) ? metadata.subject.join(', ') : metadata.subject
    return {
      title: firstValue(metadata.title) || fallbackTitle,
      author: firstValue(creators, metadata.creator),
      publisher: firstValue(metadata.publisher),
      description: firstValue(metadata.description),
      genre_text: firstValue(subject),
      language: firstValue(metadata.language),
      isbn: isbnFrom(identifier),
      published_year: yearFrom(metadata.pubdate, metadata.date),
      format: 'EPUB',
      ...(coverFileValue ? { coverFile: coverFileValue, coverUrl } : {}),
    }
  }

  throw new Error('Only PDF, EPUB, and TXT are supported.')
}

function extensionForMime(mime) {
  if (/png/i.test(mime)) return 'png'
  if (/webp/i.test(mime)) return 'webp'
  return 'jpg'
}

function coverFile(blob, name) {
  const mime = blob.type || (name.endsWith('.png') ? 'image/png' : name.endsWith('.webp') ? 'image/webp' : 'image/jpeg')
  const extension = extensionForMime(mime)
  return new File([blob], `cover.${extension}`, { type: mime })
}
