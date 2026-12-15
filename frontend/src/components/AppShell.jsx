import { Sidebar } from './Sidebar.jsx'
import { Topbar } from './Topbar.jsx'
import { useLocation } from 'react-router-dom'

export function AppShell({ children }) {
  const location = useLocation()
  return (
    <div className="min-h-screen bg-cream">
      <Sidebar />
      <div className="ml-[76px] min-h-screen max-md:ml-0 max-md:pb-[76px]">
        <Topbar />
        <main key={location.pathname} className="app-route-content mx-auto w-full max-w-[1440px] px-9 pb-16 pt-9 max-sm:px-4 max-sm:pb-10 max-sm:pt-6">
          {children}
        </main>
      </div>
    </div>
  )
}
