import { AnimatePresence, motion } from 'framer-motion'
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react'

export type ToastAction = { label: string; run: () => void }
type Toast = { id: number; message: string; detail?: string; action?: ToastAction }
type Push = (message: string, detail?: string, action?: ToastAction) => void

const Ctx = createContext<Push>(() => {})
const MAX = 4
const TTL = 3800

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const seq = useRef(0)

  const dismiss = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), [])
  const push = useCallback<Push>((message, detail, action) => {
    const id = ++seq.current
    setToasts((t) => [...t.slice(-(MAX - 1)), { id, message, detail, action }])
    // toasts with an action (undo) stay a little longer
    setTimeout(() => dismiss(id), action ? TTL + 2400 : TTL)
  }, [dismiss])

  return (
    <Ctx.Provider value={push}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+116px)] z-[70] flex flex-col items-end gap-2 sm:left-auto sm:right-4 md:bottom-10"
      >
        <AnimatePresence initial={false}>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              layout
              initial={{ opacity: 0, y: 12, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, x: 24, transition: { duration: 0.2 } }}
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              // solid-ish fill, no backdrop blur: keeps blurred layers to a minimum
              className="pointer-events-auto relative w-full overflow-hidden rounded-2xl border border-white/[0.09] bg-[rgba(14,14,16,0.92)] py-2.5 pl-4 pr-5 shadow-[0_12px_32px_-8px_rgba(0,0,0,0.8),inset_0_1px_0_rgba(255,255,255,0.07)] sm:w-auto sm:min-w-[280px]"
            >
              <span className="absolute inset-y-2 left-0 w-[2px] rounded-full bg-accent shadow-[0_0_8px_rgb(var(--accent-rgb)/0.8)]" />
              <div className="flex items-start gap-4">
                <div className="min-w-0 flex-1">
                  <p className="font-mono text-[12.5px] text-text">{t.message}</p>
                  {t.detail && <p className="mt-0.5 truncate font-mono text-[10.5px] uppercase tracking-[0.12em] text-muted">{t.detail}</p>}
                </div>
                {t.action && (
                  <button
                    type="button"
                    onClick={() => {
                      t.action!.run()
                      dismiss(t.id)
                    }}
                    className="shrink-0 rounded-lg border border-accent/30 bg-accent/10 px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.1em] text-accent transition-colors hover:bg-accent/20"
                  >
                    {t.action.label}
                  </button>
                )}
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </Ctx.Provider>
  )
}

export const useToast = () => useContext(Ctx)
