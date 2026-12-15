import { useEffect, useRef } from 'react'
import { X } from 'lucide-react'

export function Modal({ children, onClose, title }) {
  const dialogRef = useRef(null)
  const onCloseRef = useRef(onClose)
  const previouslyFocusedElementRef = useRef(typeof document === 'undefined' ? null : document.activeElement)

  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    const previouslyFocusedElement = previouslyFocusedElementRef.current
    const dialog = dialogRef.current
    const focusableSelector = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    const getFocusableElements = () =>
      [...dialog.querySelectorAll(focusableSelector)].filter((element) => element.getClientRects().length > 0)

    const focusableElements = getFocusableElements()
    const initialFocus =
      focusableElements.find((element) => element.hasAttribute('autofocus') || element.autofocus) ||
      focusableElements.find((element) => element.matches('input:not([type="hidden"]), select, textarea')) ||
      focusableElements.find((element) => element.tagName === 'BUTTON') ||
      focusableElements[0] ||
      dialog
    initialFocus.focus()

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        event.preventDefault()
        onCloseRef.current()
        return
      }

      if (event.key !== 'Tab') return

      const focusableElements = getFocusableElements()
      const firstElement = focusableElements[0]
      const lastElement = focusableElements[focusableElements.length - 1]

      if (!firstElement) {
        event.preventDefault()
        dialog.focus()
      } else if (event.shiftKey && (document.activeElement === firstElement || !dialog.contains(document.activeElement))) {
        event.preventDefault()
        lastElement.focus()
      } else if (!event.shiftKey && (document.activeElement === lastElement || !dialog.contains(document.activeElement))) {
        event.preventDefault()
        firstElement.focus()
      }
    }

    window.addEventListener('keydown', handleKeyDown, true)
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true)
      if (previouslyFocusedElement instanceof HTMLElement && previouslyFocusedElement.isConnected) {
        previouslyFocusedElement.focus()
      }
    }
  }, [])

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-ink/35 p-4 max-sm:p-2 backdrop-blur-[2px]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section
        aria-labelledby="modal-title"
        aria-modal="true"
        className="my-auto max-h-[calc(100vh-2rem)] w-full max-w-xl overflow-y-auto rounded-2xl border border-line bg-paper p-6 shadow-2xl max-sm:max-h-[calc(100vh-1rem)] max-sm:p-4 sm:p-8"
        ref={dialogRef}
        role="dialog"
        tabIndex={-1}
      >
        <div className="mb-6 flex items-start justify-between gap-4">
          <h2 className="font-display text-3xl" id="modal-title">{title}</h2>
          <button
            aria-label="Close dialog"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-muted hover:bg-cream hover:text-ink active:scale-[0.96]"
            onClick={onClose}
            type="button"
          >
            <X size={18} />
          </button>
        </div>
        {children}
      </section>
    </div>
  )
}
