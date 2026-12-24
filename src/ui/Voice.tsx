import { Mic, Square } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'
import { cn } from '../lib/cn'
import { isListening, stopNow, toggleVoice, useVoice, type TextBox } from '../lib/voice'

const mac = /Mac/i.test(navigator.userAgent) && !/iPhone|iPad/i.test(navigator.userAgent)

/**
 * A microphone for the one text field inside it. Alt+V (Option+V) works from the field.
 * `line` is for names and titles, `list` for one thing per line: neither gets full stops added. `small` is an icon beside the field. `paper` sits on a cream card.
 */
export function Voice({ label, kind = 'text', small, paper, className, bar, children }: { label: string; kind?: 'text' | 'list' | 'line'; small?: boolean; paper?: boolean; className?: string; bar?: string; children: ReactNode }) {
  const wrap = useRef<HTMLDivElement>(null)
  const v = useVoice()
  const field = () => wrap.current?.querySelector<TextBox>('textarea, input') ?? null
  const mine = v.el !== null && v.el === field()
  const on = mine && v.status !== 'off'
  const toggle = () => {
    const el = field()
    if (el) toggleVoice(el, { lines: kind !== 'line', sentences: kind === 'text' })
  }
  // leaving the page or closing the box lets go of the microphone
  useEffect(() => {
    const el = field()
    return () => {
      if (el && isListening(el)) stopNow()
    }
  }, [])

  const said = !mine ? '' : v.problem || (v.status === 'starting' ? 'Getting ready…' : v.status === 'stopping' ? 'Finishing…' : v.hearing ? (kind === 'line' ? 'Listening. Say “scratch that” to take something back.' : kind === 'list' ? 'Listening. Say “new line” between parts.' : 'Listening. You can say “comma”, “new line” or “scratch that”.') : 'Listening. Start talking.')
  const button = (
    <button
      type="button"
      aria-pressed={on}
      aria-label={on ? `Stop voice typing: ${label}` : `Speak: ${label}`}
      title={on ? 'Stop (Esc)' : `Speak (${mac ? 'Option' : 'Alt'}+V)`}
      // keeps the cursor in the field, so the words land where it was
      onMouseDown={(e) => e.preventDefault()}
      onClick={toggle}
      className={cn(
        'relative flex shrink-0 items-center justify-center gap-2 rounded-full border text-[14px] transition-colors',
        small ? 'size-10 pointer-coarse:size-11' : 'h-11 px-5',
        on ? 'border-text bg-text font-medium text-bg' : 'border-line-2 bg-surface-3 text-text hover:border-white/30',
      )}
    >
      {on && v.status === 'on' && <span aria-hidden className="voice-ring absolute inset-0 rounded-full border-2 border-current" />}
      {on ? <Square aria-hidden size={13} fill="currentColor" /> : <Mic aria-hidden size={17} strokeWidth={1.7} />}
      {!small && (on ? 'Stop' : 'Speak')}
    </button>
  )
  const status = (
    <p role="status" className={cn('min-w-0 text-[13px] leading-snug', paper ? 'text-ink' : mine && v.problem ? 'text-neg' : 'text-text-2')}>
      {said}
    </p>
  )
  return (
    <div
      ref={wrap}
      className={cn('flex min-w-0 flex-col', small ? 'gap-1.5' : 'gap-2.5', className)}
      onKeyDown={(e) => {
        if (e.altKey && !e.ctrlKey && !e.metaKey && e.code === 'KeyV') {
          e.preventDefault()
          toggle()
        }
      }}
    >
      {small ? (
        <>
          <div className="flex items-end gap-2">
            <div className="min-w-0 flex-1">{children}</div>
            {button}
          </div>
          {status}
        </>
      ) : (
        <>
          {children}
          <div className={cn('flex min-h-11 items-center gap-3', bar)}>
            {button}
            {status}
          </div>
        </>
      )}
    </div>
  )
}
