import { motion } from 'framer-motion'

export function BookCover({ title, coverUrl, large = false, bookId }) {
  const layoutId = bookId ? `book-cover-${bookId}` : undefined

  return (
    <motion.div
      layout
      layoutId={layoutId}
      className={`book-cover relative flex aspect-[0.69] w-full max-w-[190px] items-center justify-center overflow-hidden border border-line bg-[#eee9df] px-4 text-center text-ink shadow-[5px_9px_18px_rgba(46,39,31,0.12)] ${large ? 'max-w-[260px] px-6' : ''}`}
      transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
    >
      {coverUrl ? (
        <img alt={`Cover of ${title}`} className="absolute inset-0 h-full w-full object-cover" loading="lazy" src={coverUrl} />
      ) : (
        <span className={`font-display leading-tight ${large ? 'text-3xl' : 'text-lg'}`}>{title}</span>
      )}
    </motion.div>
  )
}
