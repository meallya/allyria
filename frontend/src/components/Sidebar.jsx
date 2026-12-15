import { BookOpen, ChevronRight, Home } from 'lucide-react'
import { NavLink } from 'react-router-dom'

const navigation = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/library', label: 'List Book', icon: BookOpen },
  { to: '/look-book', label: 'Look Book', icon: ChevronRight },
]

export function Sidebar() {
  return (
    <aside className="fixed inset-y-0 left-0 z-20 flex w-[76px] flex-col items-center border-r border-line bg-paper py-6 max-md:bottom-0 max-md:top-auto max-md:h-[76px] max-md:w-full max-md:flex-row max-md:justify-start max-md:border-r-0 max-md:border-t max-md:px-1 max-md:py-1">
      <NavLink
        to="/"
        aria-label="Allyria home"
        className="mb-12 flex h-11 w-11 items-center justify-center rounded-full bg-ink font-display text-xl italic text-paper max-md:hidden"
      >
        a
      </NavLink>
      <nav
        aria-label="Main navigation"
        className="flex flex-col gap-3 max-md:flex-1 max-md:flex-row max-md:justify-around max-md:gap-0"
        id="main-navigation"
      >
        {navigation.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            aria-label={label}
            title={label}
            className={({ isActive }) => {
              const selected = isActive || (to === '/look-book' && window.location.pathname.startsWith('/books/'))
              return `flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-colors max-md:h-16 max-md:w-[33.333%] max-md:flex-col max-md:gap-1 max-md:rounded-xl ${
                selected
                  ? 'bg-rose text-white shadow-[0_6px_18px_rgba(166,79,85,0.2)]'
                  : 'text-muted hover:bg-cream hover:text-ink'
              }`
            }}
          >
            <Icon size={19} strokeWidth={1.7} />
            <span className="sr-only max-md:not-sr-only max-md:whitespace-nowrap max-md:text-[10px] max-md:font-medium max-md:leading-3">{label}</span>
          </NavLink>
        ))}
      </nav>
      <span className="mt-auto mb-2 h-1.5 w-1.5 rounded-full bg-[#d9cdbb] max-md:hidden" />
    </aside>
  )
}
