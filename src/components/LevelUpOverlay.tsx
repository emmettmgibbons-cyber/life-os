import { AnimatePresence, animate, motion, useMotionValue, useReducedMotion, useTransform } from 'framer-motion'
import { Volume2, VolumeX } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useLocalStorage } from '../hooks/useLocalStorage'
import { useActions } from '../lib/actions'
import { rankFor } from '../lib/progress'
import { sound } from '../lib/sound'
import { useStore, VERSION_PREFIX } from '../lib/store'
import { Button } from './Button'

type Event = { id: number; from: number; to: number }

/**
 * Watches the player level. When it goes up (logging, a quest bonus, a rule change),
 * shows a full-screen glass overlay: cyan light sweep, level counting up, new title, sound.
 * The last level seen is stored so reloads never replay it.
 */
export function LevelUpOverlay() {
  const { player } = useStore()
  const [seen, setSeen] = useLocalStorage<number | null>('seenLevel', null)
  const [event, setEvent] = useState<Event | null>(null)

  useEffect(() => {
    if (seen === null || player.level < seen) return setSeen(player.level)
    if (player.level > seen) {
      setEvent({ id: Date.now(), from: seen, to: player.level })
      setSeen(player.level)
    }
  }, [player.level, seen, setSeen])

  return <AnimatePresence>{event && <Overlay key={event.id} {...event} onClose={() => setEvent(null)} />}</AnimatePresence>
}

function Overlay({ from, to, onClose }: Event & { onClose: () => void }) {
  const reduce = useReducedMotion()
  const { settings, build, player } = useStore()
  const actions = useActions()
  const rank = rankFor(to)
  const promoted = rank.title !== rankFor(from).title
  const n = useMotionValue(from)
  const text = useTransform(n, (v) => String(Math.round(v)))
  const closeBtn = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    sound.levelUp()
    closeBtn.current?.focus()
    const c = animate(n, to, { duration: reduce ? 0 : Math.min(1.4, 0.6 + (to - from) * 0.15), delay: reduce ? 0 : 0.35, ease: [0.22, 1, 0.36, 1] })
    const t = setTimeout(onClose, 6500)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => {
      c.stop()
      clearTimeout(t)
      window.removeEventListener('keydown', onKey)
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={`Level up: level ${to}, ${rank.title}`}
      className="fixed inset-0 z-[120] grid place-items-center overflow-hidden p-6"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.35 } }}
      onClick={onClose}
    >
      {/* glass scrim: the only blurred layer, and only while the overlay is up */}
      <div className="absolute inset-0 bg-black/60 backdrop-blur-[14px]" />
      <div className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(60% 50% at 50% 50%, rgb(var(--accent-rgb) / 0.16), transparent 70%)' }} />

      {/* cyan light sweep */}
      {!reduce && (
        <>
          <motion.div
            aria-hidden
            className="pointer-events-none absolute inset-y-[-20%] left-0 w-[38vw] -skew-x-[18deg]"
            style={{ background: 'linear-gradient(90deg, transparent, rgb(var(--accent-rgb) / 0.10) 30%, rgb(var(--accent-rgb) / 0.45) 50%, rgb(var(--accent-rgb) / 0.10) 70%, transparent)' }}
            initial={{ x: '-50vw' }}
            animate={{ x: '150vw' }}
            transition={{ duration: 1.15, delay: 0.1, ease: [0.45, 0, 0.2, 1] }}
          />
          <motion.div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-1/2 h-px"
            style={{ background: 'linear-gradient(90deg, transparent, rgb(var(--accent-rgb) / 0.9), transparent)' }}
            initial={{ scaleX: 0, opacity: 1 }}
            animate={{ scaleX: 1, opacity: 0 }}
            transition={{ duration: 1.1, delay: 0.25, ease: 'easeOut' }}
          />
        </>
      )}

      <motion.div
        className="glass relative w-full max-w-[420px] px-8 pb-8 pt-7 text-center shadow-[0_0_0_1px_rgb(var(--accent-rgb)/0.25),0_30px_120px_-20px_rgb(var(--accent-rgb)/0.45)]"
        initial={{ scale: reduce ? 1 : 0.86, y: reduce ? 0 : 16, opacity: 0 }}
        animate={{ scale: 1, y: 0, opacity: 1 }}
        exit={{ scale: 0.96, opacity: 0 }}
        transition={{ type: 'spring', stiffness: 260, damping: 22, delay: 0.08 }}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          aria-label={settings.sound ? 'Mute sounds' : 'Unmute sounds'}
          onClick={actions.toggleSound}
          className="absolute right-3 top-3 grid size-8 place-items-center rounded-lg text-muted transition-colors hover:bg-white/[0.06] hover:text-text"
        >
          {settings.sound ? <Volume2 className="size-4" /> : <VolumeX className="size-4" />}
        </button>

        <p className="label">
          // LEVEL UP <span className="text-white/20">·</span> BUILD {VERSION_PREFIX}
          {build}
        </p>

        <div className="relative mx-auto mt-6 grid size-44 place-items-center">
          {!reduce &&
            [0, 1, 2].map((i) => (
              <motion.span
                key={i}
                aria-hidden
                className="absolute inset-0 rounded-full border border-accent/50"
                initial={{ scale: 0.6, opacity: 0.8 }}
                animate={{ scale: 1.6, opacity: 0 }}
                transition={{ duration: 1.6, delay: 0.35 + i * 0.35, ease: 'easeOut' }}
              />
            ))}
          <span aria-hidden className="absolute inset-3 rounded-full border border-white/[0.08] bg-black/30" />
          <motion.span
            aria-hidden
            className="absolute inset-3 rounded-full"
            style={{ boxShadow: 'inset 0 0 40px rgb(var(--accent-rgb) / 0.25), 0 0 60px rgb(var(--accent-rgb) / 0.25)' }}
            animate={reduce ? undefined : { opacity: [0.4, 1, 0.6] }}
            transition={{ duration: 1.6, delay: 0.4 }}
          />
          <span className="relative flex flex-col items-center">
            <span className="label !text-[9.5px]">level</span>
            <motion.span className="text-glow font-mono text-[76px] font-semibold leading-none tracking-tight text-accent tabular-nums">{text}</motion.span>
          </span>
        </div>

        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: reduce ? 0 : 0.9 }}>
          {promoted && <p className="mt-6 font-mono text-[11px] uppercase tracking-[0.2em] text-accent">Promoted</p>}
          <h2 className={promoted ? 'mt-1 text-[2rem] font-semibold tracking-[-0.03em]' : 'mt-6 text-[2rem] font-semibold tracking-[-0.03em]'}>{rank.title}</h2>
          <p className="mt-1.5 text-[13px] text-muted">
            {rank.next ? (
              <>
                {player.need.toLocaleString('en-US')} xp to level {to + 1} · {rank.next.title} at lvl {rank.next.from}
              </>
            ) : (
              <>{player.need.toLocaleString('en-US')} xp to level {to + 1} · top rank</>
            )}
          </p>
          <Button ref={closeBtn} variant="primary" className="mt-6 w-full" onClick={onClose}>
            Back to work
          </Button>
        </motion.div>
      </motion.div>
    </motion.div>
  )
}
