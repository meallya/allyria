function readCookie(name) {
  const cookie = document.cookie
    .split('; ')
    .find((entry) => entry.startsWith(`${name}=`))

  return cookie ? decodeURIComponent(cookie.slice(name.length + 1)) : null
}

function makeApiError(payload, status) {
  const error = new Error(
    payload?.message || `Request failed with status ${status}`,
  )
  error.status = status
  error.errors = payload?.errors || {}
  return error
}

function handleUnauthorized(path, status) {
  if (status === 401 && path !== '/login') {
    window.dispatchEvent(new Event('allyria:unauthorized'))
  }
}

export async function apiRequest(path, options = {}) {
  const headers = new Headers(options.headers)
  headers.set('Accept', 'application/json')

  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData
  if (options.body && !isFormData) {
    headers.set('Content-Type', 'application/json')
  }

  const csrfToken = readCookie('XSRF-TOKEN')
  if (csrfToken && options.method && options.method.toUpperCase() !== 'GET') {
    headers.set('X-XSRF-TOKEN', csrfToken)
  }

  const response = await fetch(path, {
    ...options,
    headers,
    credentials: 'include',
  })

  if (response.status === 204) {
    return null
  }

  const contentType = response.headers.get('content-type') || ''
  const payload = contentType.includes('application/json')
    ? await response.json()
    : null

  handleUnauthorized(path, response.status)

  if (!response.ok) {
    throw makeApiError(payload, response.status)
  }

  return payload
}

export function apiUpload(path, body, onProgress) {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest()
    request.open('POST', path)
    request.withCredentials = true
    request.setRequestHeader('Accept', 'application/json')

    const csrfToken = readCookie('XSRF-TOKEN')
    if (csrfToken) {
      request.setRequestHeader('X-XSRF-TOKEN', csrfToken)
    }

    request.upload.addEventListener('progress', (event) => {
      if (event.lengthComputable && onProgress) {
        onProgress(Math.round((event.loaded / event.total) * 100))
      }
    })

    request.addEventListener('load', () => {
      const contentType = request.getResponseHeader('content-type') || ''
      let payload = null

      if (contentType.includes('application/json') && request.responseText) {
        try {
          payload = JSON.parse(request.responseText)
        } catch {
          reject(new Error('The server returned an invalid JSON response.'))
          return
        }
      }

      handleUnauthorized(path, request.status)

      if (request.status === 204) {
        resolve(null)
      } else if (request.status < 200 || request.status >= 300) {
        reject(makeApiError(payload, request.status))
      } else {
        onProgress?.(100)
        resolve(payload)
      }
    })

    request.addEventListener('error', () => {
      reject(new Error('The upload failed because of a network error.'))
    })
    request.addEventListener('abort', () => {
      reject(new Error('The upload was cancelled.'))
    })
    request.send(body)
  })
}
