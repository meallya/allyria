import { apiRequest, apiUpload } from './api.js'

export async function getBooks(filters, signal) {
  const query = new URLSearchParams()
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== '' && value !== null && value !== undefined) {
      query.set(key, value)
    }
  })

  const result = await apiRequest(`/api/books?${query}`, { signal })
  return { books: result.data, meta: result.meta }
}

export async function getCategories(signal) {
  return apiRequest('/api/categories', { signal })
}

export async function getBook(bookId, signal) {
  const result = await apiRequest(`/api/books/${bookId}`, { signal })
  return result.data
}

export async function importBook(formData, onProgress) {
  const result = await apiUpload('/api/books/import', formData, onProgress)
  return result.data
}

export async function updateProgress(bookId, data) {
  const result = await apiRequest(`/api/books/${bookId}/progress`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  })
  return result
}

export async function getBookmarks(bookId) {
  const result = await apiRequest(`/api/books/${bookId}/bookmarks`)
  return result.data || result
}

export async function addBookmark(bookId, data) {
  const result = await apiRequest(`/api/books/${bookId}/bookmarks`, {
    method: 'POST',
    body: JSON.stringify(data),
  })
  return result.data || result
}

export async function deleteBookmark(bookId, bookmarkId) {
  return apiRequest(`/api/books/${bookId}/bookmarks/${bookmarkId}`, { method: 'DELETE' })
}

export async function getHighlights(bookId) {
  const result = await apiRequest(`/api/books/${bookId}/highlights`)
  return result.data || result
}

export async function addHighlight(bookId, data) {
  const result = await apiRequest(`/api/books/${bookId}/highlights`, {
    method: 'POST',
    body: JSON.stringify(data),
  })
  return result.data || result
}

export async function deleteHighlight(bookId, highlightId) {
  return apiRequest(`/api/books/${bookId}/highlights/${highlightId}`, { method: 'DELETE' })
}

export async function createReadingSession(bookId, data) {
  return apiRequest(`/api/books/${bookId}/reading-sessions`, {
    method: 'POST',
    body: JSON.stringify(data),
  })
}

export async function saveBook(bookId, formData, onProgress) {
  if (bookId) {
    formData.set('_method', 'PATCH')
  }

  const result = await apiUpload(
    '/api/books' + (bookId ? `/${bookId}` : ''),
    formData,
    onProgress,
  )

  return result.data
}

export async function createCategory(name, kind) {
  return apiRequest('/api/categories', {
    method: 'POST',
    body: JSON.stringify({ name, kind }),
  })
}

export async function deleteBook(bookId) {
  return apiRequest(`/api/books/${bookId}`, { method: 'DELETE' })
}

export async function deleteBookFile(bookId, fileId) {
  return apiRequest(`/api/books/${bookId}/files/${fileId}`, { method: 'DELETE' })
}
