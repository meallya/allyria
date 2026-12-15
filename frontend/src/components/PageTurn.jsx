import { useEffect, useRef } from 'react'
import {
  AnimatePresence,
  animate,
  motion,
  useAnimationControls,
  useDragControls,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from 'framer-motion'

const leafVariants = {
  front: () => ({ opacity: 1, rotateY: 0 }),
  turn: ({ direction, reducedMotion }) => reducedMotion
    ? { opacity: 0, transition: { duration: 0.18, ease: 'easeInOut' } }
    : {
        opacity: 1,
        rotateY: direction > 0 ? -180 : 180,
        transition: { duration: 0.62, ease: [0.42, 0, 0.2, 1] },
      },
  dismiss: { opacity: 0, transition: { duration: 0.1 } },
}

const shadowVariants = {
  rest: { opacity: 0.1, scaleX: 0.72 },
  turn: {
    opacity: 0.88,
    scaleX: 1,
    transition: { duration: 0.62, ease: [0.42, 0, 0.2, 1] },
  },
}

export function PageTurn({
  children,
  transition,
  onComplete,
  onMidpoint,
  onError,
  onSwipe,
  swipeDisabled = false,
  navigationDisabled = swipeDisabled,
  allowEdgeClicks = true,
}) {
  const reducedMotion = useReducedMotion() ?? false
  const dragControls = useDragControls()
  const dragX = useMotionValue(0)
  const dragRotation = useTransform(dragX, [-420, 0, 420], [-62, 0, 62])
  const epubControls = useAnimationControls()
  const pointerType = useRef('')
  const capturedPointer = useRef(null)
  const callbacks = useRef({ onComplete, onMidpoint, onError, onSwipe })

  useEffect(() => {
    callbacks.current = { onComplete, onMidpoint, onError, onSwipe }
  }, [onComplete, onError, onMidpoint, onSwipe])

  useEffect(() => {
    if (transition?.type !== 'epub' || transition.phase !== 'out') return undefined

    let cancelled = false
    async function animateEpubTurn() {
      const direction = transition.direction
      const duration = reducedMotion ? 0.16 : 0.24
      try {
        await epubControls.start(reducedMotion
          ? { opacity: 0, transition: { duration, ease: 'easeInOut' } }
          : {
              opacity: 0.25,
              rotateY: direction > 0 ? -42 : 42,
              x: direction > 0 ? -18 : 18,
              transition: { duration, ease: 'easeInOut' },
            })
        if (cancelled) return

        await callbacks.current.onMidpoint?.(transition.id)
        if (cancelled) return

        epubControls.set(reducedMotion
          ? { opacity: 0 }
          : {
              opacity: 0.25,
              rotateY: direction > 0 ? 24 : -24,
              x: direction > 0 ? 12 : -12,
            })
        await epubControls.start({
          opacity: 1,
          rotateY: 0,
          x: 0,
          transition: { duration, ease: 'easeInOut' },
        })
        if (!cancelled) callbacks.current.onComplete?.(transition.id)
      } catch (error) {
        if (!cancelled) {
          await epubControls.start({
            opacity: 1,
            rotateY: 0,
            x: 0,
            transition: { duration: 0.12, ease: 'easeOut' },
          })
          callbacks.current.onError?.(error)
          callbacks.current.onComplete?.(transition.id)
        }
      }
    }

    animateEpubTurn()
    return () => { cancelled = true }
  }, [epubControls, reducedMotion, transition?.direction, transition?.id, transition?.phase, transition?.type])

  function startPointerDrag(event) {
    const type = event.pointerType
    if (
      swipeDisabled
      || transition
      || (type !== 'touch' && type !== 'pen' && type !== 'mouse')
      || (type === 'mouse' && event.button !== 0)
      || event.target.closest('button, input, select, textarea, a, [role="toolbar"]')
      || window.getSelection()?.toString()
    ) return

    if (type === 'mouse') {
      const bounds = event.currentTarget.getBoundingClientRect()
      const x = event.clientX - bounds.left
      const edgeSize = Math.min(48, bounds.width * 0.12)
      if (x > edgeSize && x < bounds.width - edgeSize) return
      if (event.target.closest('iframe, #epub-view')) return
    }

    pointerType.current = type
    capturedPointer.current = event.pointerId
    try {
      event.currentTarget.setPointerCapture?.(event.pointerId)
    } catch {
      // Some synthetic or older pointer implementations cannot capture.
    }
    dragControls.start(event)
  }

  function springBack() {
    pointerType.current = ''
    animate(dragX, 0, { type: 'spring', stiffness: 340, damping: 32 })
  }

  function cancelPointerDrag(event) {
    if (capturedPointer.current !== null && event.currentTarget.hasPointerCapture?.(capturedPointer.current)) {
      event.currentTarget.releasePointerCapture(capturedPointer.current)
    }
    capturedPointer.current = null
    springBack()
  }

  function finishPointerDrag(event, info) {
    const gestureType = pointerType.current
    const wasSupportedGesture = gestureType === 'touch' || gestureType === 'pen' || gestureType === 'mouse'
    pointerType.current = ''
    if (capturedPointer.current !== null) {
      try {
        if (event.currentTarget.hasPointerCapture?.(capturedPointer.current)) {
          event.currentTarget.releasePointerCapture(capturedPointer.current)
        }
      } catch {
        // Capture can already be released by the browser.
      }
      capturedPointer.current = null
    }
    const width = event.currentTarget.getBoundingClientRect().width
    const distanceThreshold = gestureType === 'mouse' ? width * 0.22 : width * 0.35
    const velocityThreshold = gestureType === 'mouse' ? 500 : 650
    const crossedDistance = Math.abs(info.offset.x) >= distanceThreshold
    const crossedVelocity = Math.abs(info.velocity.x) >= velocityThreshold
    const selectedText = window.getSelection()?.toString()

    if (!swipeDisabled && wasSupportedGesture && !transition && !selectedText && (crossedDistance || crossedVelocity)) {
      const result = callbacks.current.onSwipe?.(info.offset.x < 0 ? 1 : -1)
      const resetDrag = () => animate(dragX, 0, { type: 'spring', stiffness: 340, damping: 32 })
      Promise.resolve(result).then(resetDrag, resetDrag)
    } else {
      animate(dragX, 0, { type: 'spring', stiffness: 340, damping: 32 })
    }
  }

  function turnFromEdge(direction) {
    if (!navigationDisabled && !transition && !window.getSelection()?.toString()) {
      callbacks.current.onSwipe?.(direction)
    }
  }

  const epubTurn = transition?.type === 'epub'
  const overlayVisible = transition && transition.type !== 'epub'
  const direction = transition?.direction || 1
  const incomingPage = transition?.incoming
  const outgoingPage = transition?.outgoing

  return (
    <div className="page-turn-viewport">
        <motion.div
          animate={epubTurn ? epubControls : undefined}
          className="page-turn-live touch-pan-y"
          drag="x"
          dragControls={dragControls}
          dragElastic={0.12}
          dragListener={false}
          dragMomentum={false}
          onDragEnd={finishPointerDrag}
          onLostPointerCapture={cancelPointerDrag}
          onPointerCancel={cancelPointerDrag}
          onPointerDown={startPointerDrag}
          style={{ x: dragX, rotateY: epubTurn ? undefined : dragRotation }}
        >
          {children}
        </motion.div>

        {overlayVisible && (
          <div aria-hidden="true" className="page-turn-stage">
            <motion.div
              animate={{ scale: transition.phase === 'out' && !reducedMotion ? 1.015 : 1 }}
              className="page-turn-underlay"
              transition={{ duration: 0.62, ease: [0.42, 0, 0.2, 1] }}
            >
              {incomingPage}
            </motion.div>
            <AnimatePresence initial={false} custom={{ direction, reducedMotion }}>
              {transition.phase === 'out' && (
                <motion.div
                  animate="turn"
                  className="page-turn-leaf"
                  custom={{ direction, reducedMotion }}
                  exit="dismiss"
                  initial="front"
                  key={transition.id}
                  onAnimationComplete={() => callbacks.current.onComplete?.(transition.id)}
                  style={{
                    transformOrigin: direction > 0 ? 'left center' : 'right center',
                  }}
                  variants={leafVariants}
                >
                  <div className="page-turn-leaf-content">
                    <div className="page-turn-leaf-face page-turn-leaf-front">
                      {outgoingPage}
                      {!reducedMotion && (
                        <motion.div
                          animate="turn"
                          className={`page-turn-shadow ${direction > 0 ? 'page-turn-shadow-forward' : 'page-turn-shadow-backward'}`}
                          initial="rest"
                          style={{ transformOrigin: direction > 0 ? 'left center' : 'right center' }}
                          variants={shadowVariants}
                        />
                      )}
                    </div>
                    <div className="page-turn-leaf-face page-turn-leaf-back">
                      {incomingPage}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}

        {allowEdgeClicks && (
          <>
            <button
              aria-label="Previous page"
              className="page-turn-edge page-turn-edge-left"
              disabled={navigationDisabled || Boolean(transition)}
              onClick={() => turnFromEdge(-1)}
              type="button"
            />
            <button
              aria-label="Next page"
              className="page-turn-edge page-turn-edge-right"
              disabled={navigationDisabled || Boolean(transition)}
              onClick={() => turnFromEdge(1)}
              type="button"
            />
          </>
        )}
    </div>
  )
}
