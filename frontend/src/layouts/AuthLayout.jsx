export function AuthLayout({ children }) {
  return (
    <main className="grid min-h-screen place-items-center bg-cream px-5 py-10">
      <section
        aria-label="Sign in"
        className="w-full max-w-[420px] rounded-2xl border border-[#ebe6dc] bg-paper px-7 py-9 shadow-[0_16px_48px_rgba(63,52,40,0.10)] sm:px-10 sm:py-10"
      >
        {children}
      </section>
    </main>
  )
}
