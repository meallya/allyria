import { lazy, Suspense } from 'react'
import { AnimatePresence, LayoutGroup, motion } from 'framer-motion'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { ProtectedLayout } from './layouts/ProtectedLayout.jsx'
import { LoginPage } from './pages/LoginPage.jsx'
import { DashboardPage } from './pages/DashboardPage.jsx'
import { LibraryPage } from './pages/LibraryPage.jsx'
import { CollectionsPage } from './pages/CollectionsPage.jsx'
import { LibrarySectionPage } from './pages/LibrarySectionPage.jsx'
import { ReadingGoalsPage } from './pages/ReadingGoalsPage.jsx'
import { BookDetailPage } from './pages/BookDetailPage.jsx'
import { LookBookRedirect } from './pages/LookBookRedirect.jsx'
import { PageState } from './pages/DashboardPage.jsx'

const ReaderPage = lazy(() => import('./pages/ReaderPage.jsx').then((module) => ({ default: module.ReaderPage })))

export default function App() {
  const location = useLocation()

  return (
    <LayoutGroup id="allyria-reader">
      <AnimatePresence mode="sync" initial={false}>
        <motion.div
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          initial={{ opacity: 1 }}
          key={location.pathname}
          style={{ minHeight: '100%' }}
          transition={{ duration: 0.16, ease: 'easeOut' }}
        >
          <Routes location={location}>
            <Route path="/login" element={<LoginPage />} />
            <Route element={<ProtectedLayout />}>
              <Route path="/" element={<DashboardPage />} />
              <Route path="/library" element={<LibraryPage />} />
              <Route path="/books/:bookId" element={<BookDetailPage />} />
              <Route path="/look-book" element={<LookBookRedirect />} />
              <Route path="/collections" element={<CollectionsPage />} />
              <Route path="/history" element={<LibrarySectionPage section="history" />} />
              <Route path="/bookmarks" element={<LibrarySectionPage section="bookmarks" />} />
              <Route path="/notes" element={<LibrarySectionPage section="notes" />} />
              <Route path="/goals" element={<ReadingGoalsPage />} />
              <Route path="/settings" element={<LibrarySectionPage section="settings" />} />
            </Route>
            <Route path="/read/:bookId" element={<Suspense fallback={<PageState message="Opening reader…" />}><ReaderPage /></Suspense>} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </motion.div>
      </AnimatePresence>
    </LayoutGroup>
  )
}
