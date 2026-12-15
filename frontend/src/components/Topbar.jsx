import { LogOut, Search } from 'lucide-react'
import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth.js'

export function Topbar() {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [logoutError, setLogoutError] = useState('')

  async function handleSignOut() {
    setLogoutError('')

    try {
      await signOut()
      navigate('/login', { replace: true })
    } catch (error) {
      setLogoutError(error.message)
    }
  }

  function handleSearch(event) {
    event.preventDefault()
    const query = new FormData(event.currentTarget).get('q')?.toString().trim() || ''
    navigate(query ? `/library?q=${encodeURIComponent(query)}&page=1` : '/library')
  }

  return (
    <header className="flex h-[76px] items-center justify-between gap-3 border-b border-line/80 px-9 max-sm:h-[68px] max-sm:px-4">
      <form className="flex min-w-0 w-full max-w-[410px] items-center gap-2 text-muted" onSubmit={handleSearch}>
        <Search size={17} strokeWidth={1.8} />
        <input
          aria-label="Search your library"
          className="min-w-0 w-full bg-transparent text-sm outline-none placeholder:text-[#77746e]"
          key={searchParams.get('q') || ''}
          name="q"
          placeholder="Search books..."
          type="search"
          defaultValue={searchParams.get('q') || ''}
        />
      </form>
      <div className="flex shrink-0 items-center gap-2 sm:gap-5">
        {logoutError && (
          <p aria-live="polite" className="max-w-40 text-xs text-[#994b50]">
            {logoutError}
          </p>
        )}
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#e8d9c8] font-display text-sm text-[#674f3e]">
            {user?.name?.slice(0, 1).toUpperCase() || 'A'}
          </div>
          <div className="hidden min-w-0 sm:block">
            <p className="max-w-36 truncate text-sm font-medium">{user?.name || 'Allya'}</p>
            <p className="text-[11px] text-muted">Your private library</p>
          </div>
        </div>
        <button
          aria-label="Sign out"
          className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-muted transition hover:bg-cream hover:text-ink active:scale-[0.96]"
          onClick={handleSignOut}
          title="Sign out"
          type="button"
        >
          <LogOut size={17} strokeWidth={1.7} />
        </button>
      </div>
    </header>
  )
}
