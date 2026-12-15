import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { AppShell } from '../components/AppShell.jsx'
import { Button } from '../components/Button.jsx'
import { useAuth } from '../hooks/useAuth.js'

export function ProtectedLayout() {
  const { status, authError } = useAuth()
  const location = useLocation()

  if (status === 'loading') {
    return (
      <div className="grid min-h-screen place-items-center bg-cream text-sm text-muted">
        Opening your little world...
      </div>
    )
  }

  if (status === 'error') {
    return (
      <div className="grid min-h-screen place-items-center bg-cream px-6 text-center">
        <div className="max-w-md">
          <h1 className="font-display text-3xl">We couldn’t reach your library</h1>
          <p className="mt-3 text-sm text-muted">{authError}</p>
          <p className="mt-2 text-xs text-muted">Check that the Laravel API is running, then refresh.</p>
          <Button className="mt-5" onClick={() => window.location.reload()}>Try again</Button>
        </div>
      </div>
    )
  }

  if (status !== 'authenticated') {
    return <Navigate to="/login" replace state={{ from: location }} />
  }

  return (
    <AppShell>
      <Outlet />
    </AppShell>
  )
}
