export function Button({
  children,
  className = '',
  disabled = false,
  onClick,
  type = 'button',
  variant = 'primary',
  ...props
}) {
  const variants = {
    primary: 'bg-ink text-paper hover:bg-[#454347]',
    secondary: 'border border-line bg-paper text-ink hover:border-brown',
    quiet: 'text-muted hover:bg-cream hover:text-ink',
    danger: 'bg-[#f7e9e7] text-[#994b50] hover:bg-[#f1d8d5]',
  }

  return (
    <button
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-4 text-sm font-medium transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant]} ${className}`}
      disabled={disabled}
      onClick={onClick}
      type={type}
      {...props}
    >
      {children}
    </button>
  )
}
