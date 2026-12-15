import { BookOpen } from 'lucide-react'

export function EmptyState({ action, description, title }) {
  return (
    <section className="flex min-h-64 flex-col items-center justify-center rounded-2xl border border-dashed border-[#d6cec1] bg-paper/60 px-6 py-10 text-center">
      <span className="grid h-12 w-12 place-items-center rounded-full bg-[#eee9df] text-brown">
        <BookOpen size={19} strokeWidth={1.6} />
      </span>
      <h2 className="mt-4 font-display text-2xl">{title}</h2>
      <p className="mt-2 max-w-sm text-sm leading-6 text-muted">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </section>
  )
}
