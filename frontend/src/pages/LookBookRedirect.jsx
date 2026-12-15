import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { getBook } from '../services/bookService.js'
import { PageState } from './DashboardPage.jsx'

export function LookBookRedirect() {
  const selected = window.localStorage.getItem('allyria:selected-book')
  const [destination, setDestination] = useState(selected ? null : '/library')

  useEffect(() => {
    if (!selected) return
    const controller = new AbortController()
    getBook(selected, controller.signal)
      .then(() => setDestination(`/books/${selected}`))
      .catch(() => {
        if (!controller.signal.aborted) {
          window.localStorage.removeItem('allyria:selected-book')
          setDestination('/library')
        }
      })
    return () => controller.abort()
  }, [selected])

  if (!destination) return <PageState message="Looking for your last selected book…" />
  return <Navigate replace to={destination} />
}
