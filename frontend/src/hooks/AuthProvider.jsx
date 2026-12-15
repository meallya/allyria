import { useEffect, useMemo, useState } from 'react'
import { getCurrentUser } from '../services/authService.js'
import { AuthContext } from './AuthContext.js'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [status, setStatus] = useState('loading')
  const [authError, setAuthError] = useState(null)

  useEffect(() => {
    let active = true
    const handleUnauthorized = () => {
      setUser(null)
      setAuthError(null)
      setStatus('unauthenticated')
    }

    window.addEventListener('allyria:unauthorized', handleUnauthorized)

    getCurrentUser()
      .then((currentUser) => {
        if (active) {
          setUser(currentUser)
          setStatus('authenticated')
        }
      })
      .catch((error) => {
        if (!active) return

        if (error.status === 401) {
          setStatus('unauthenticated')
          return
        }

        setAuthError(error.message)
        setStatus('error')
      })

    return () => {
      active = false
      window.removeEventListener('allyria:unauthorized', handleUnauthorized)
    }
  }, [])

  const value = useMemo(
    () => ({
      user,
      status,
      authError,
      setAuthenticatedUser: (authenticatedUser) => {
        setUser(authenticatedUser)
        setAuthError(null)
        setStatus('authenticated')
      },
      setUnauthenticated: () => {
        setUser(null)
        setStatus('unauthenticated')
      },
    }),
    [user, status, authError],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
