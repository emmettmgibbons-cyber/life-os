import { useEffect, useRef, useState } from 'react'
import { useLog, type Result } from '../lib/log'

const RESULTS: [Result, string][] = [
  ['no_answer', 'No answer'],
  ['owner_no', 'They said no'],
  ['interested', 'They said yes'],
]
const BOX = 'flex flex-1 min-h-24 items-center justify-center rounded-[24px] border text-[26px] font-medium tracking-[-0.02em]'

/** One tap is one call. */
export function Calls() {
  const { saveCall, onlyHere } = useLog()
  const [saved, setSaved] = useState<{ result: Result; undo: () => void } | null>(null)
  const at = useRef(0)
  useEffect(() => {
    if (!saved) return
    const t = window.setTimeout(() => setSaved(null), 5000)
    return () => window.clearTimeout(t)
  }, [saved])
  /** A double tap is one tap. */
  const once = (run: () => void) => {
    if (Date.now() - at.current < 700) return
    at.current = Date.now()
    run()
  }

  return (
    <>
      <h1 className="sr-only">Calls</h1>
      <p role="status" className="sr-only">
        {saved ? 'Saved' : ''}
      </p>
      {RESULTS.map(([result, label]) =>
        saved?.result === result ? (
          <button key={result} type="button" autoFocus onClick={() => once(() => (saved.undo(), setSaved(null)))} className={`${BOX} gap-4 border-transparent bg-paper text-ink`}>
            Saved <span className="text-[17px] font-normal underline underline-offset-4">Undo</span>
          </button>
        ) : (
          <button key={result} type="button" onClick={() => once(() => setSaved({ result, undo: saveCall(result) }))} className={`${BOX} border-line-2 active:bg-white/10`}>
            {label}
          </button>
        ),
      )}
      {onlyHere && <p className="text-center text-[14px] text-text-2">These are saved on this device only.</p>}
    </>
  )
}
