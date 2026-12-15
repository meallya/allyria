import { apiRequest } from './api.js'

export function getCollections(signal) {
  return apiRequest('/api/collections', { signal })
}

export function getCollection(collectionId, signal) {
  return apiRequest(`/api/collections/${collectionId}`, { signal })
}

export function saveCollection(collectionId, values) {
  return apiRequest(
    `/api/collections${collectionId ? `/${collectionId}` : ''}`,
    {
      method: collectionId ? 'PATCH' : 'POST',
      body: JSON.stringify(values),
    },
  )
}

export function deleteCollection(collectionId) {
  return apiRequest(`/api/collections/${collectionId}`, { method: 'DELETE' })
}

export function addBookToCollection(collectionId, bookId) {
  return apiRequest(`/api/collections/${collectionId}/books`, {
    method: 'POST',
    body: JSON.stringify({ book_id: bookId }),
  })
}

export function removeBookFromCollection(collectionId, bookId) {
  return apiRequest(`/api/collections/${collectionId}/books/${bookId}`, {
    method: 'DELETE',
  })
}
