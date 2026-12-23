import { motion, useReducedMotion } from 'framer-motion'
import { useId } from 'react'

/** Outer, middle and inner colour of each stage, from cold ash to gold. */
const COLOR = [
  ['#3f3f46', '#52525b', '#71717a'],
  ['#ea580c', '#fb923c', '#fed7aa'],
  ['#ea580c', '#fb923c', '#fde68a'],
  ['#dc2626', '#f97316', '#fde047'],
  ['#dc2626', '#f97316', '#fde047'],
  ['#1d4ed8', '#3b82f6', '#bae6fd'],
  ['#7e22ce', '#c026d3', '#fbcfe8'],
  ['#d97706', '#fbbf24', '#fffbeb'],
]
const SIZE = [0.5, 0.52, 0.64, 0.76, 0.86, 0.92, 0.96, 1]
const OUTER = 'M60 8 C66 34 100 50 100 90 C100 116 82 134 60 134 C38 134 20 116 20 90 C20 72 30 62 36 48 C40 58 44 62 50 62 C56 48 50 26 60 8 Z'
const MIDDLE = 'M61 40 C65 58 89 66 89 96 C89 116 77 130 60 130 C43 130 31 116 31 98 C31 84 40 76 44 68 C48 74 52 76 55 74 C60 66 57 52 61 40 Z'
const INNER = 'M60 72 C65 84 79 88 79 106 C79 120 71 128 60 128 C49 128 41 120 41 106 C41 92 55 86 60 72 Z'
const LEFT = 'M28 62 C30 78 16 82 16 102 C16 118 28 128 40 128 C28 112 34 86 28 62 Z'
const RIGHT = 'M92 62 C90 78 104 82 104 102 C104 118 92 128 80 128 C92 112 86 86 92 62 Z'
const SPARKS = [
  [22, 44, 0],
  [98, 38, 0.7],
  [34, 22, 1.3],
  [86, 14, 1.9],
]

/** The streak's character. It grows with the stage, and sleeps until today is done. */
export function Flame({ stage, awake, size = 96, className }: { stage: number; awake: boolean; size?: number; className?: string }) {
  const still = useReducedMotion() || size < 32
  const id = useId()
  const [a, b, c] = COLOR[stage]
  const sway = (d: number, amount: number) =>
    still ? {} : { animate: { scaleY: [1, 1 + amount, 1 - amount / 2, 1], skewX: [0, amount * 40, -amount * 30, 0] }, transition: { duration: d, repeat: Infinity, ease: 'easeInOut' as const }, style: { transformBox: 'fill-box' as const, originX: 0.5, originY: 1 } }
  return (
    <svg aria-hidden viewBox="0 0 120 140" width={(size * 120) / 140} height={size} className={className} style={{ overflow: 'visible' }}>
      <defs>
        <radialGradient id={id}>
          <stop offset="0" stopColor={b} stopOpacity="0.4" />
          <stop offset="1" stopColor={b} stopOpacity="0" />
        </radialGradient>
      </defs>
      {awake && stage > 0 && size >= 32 && <circle cx="60" cy="86" r="84" fill={`url(#${id})`} />}
      <motion.g initial={false} animate={{ scale: size < 32 ? 1 : SIZE[stage] }} transition={{ type: 'spring', stiffness: 160, damping: 12 }} style={{ originX: '60px', originY: '134px', transformBox: 'view-box' }} opacity={awake || !stage ? 1 : 0.72}>
        {stage >= 4 && (
          <motion.g fill={a} {...sway(2.1, 0.06)}>
            <path d={LEFT} />
            <path d={RIGHT} />
          </motion.g>
        )}
        <motion.path d={OUTER} fill={a} {...sway(awake ? 1.7 : 3.4, awake ? 0.035 : 0.015)} />
        <motion.path d={MIDDLE} fill={b} {...sway(awake ? 1.3 : 3.4, awake ? 0.05 : 0.015)} />
        <path d={INNER} fill={c} />
        {size >= 32 &&
          (awake && stage ? (
            <g fill="#1c1917">
              <motion.g {...(still ? {} : { animate: { scaleY: [1, 1, 0.1, 1] }, transition: { duration: 4, times: [0, 0.94, 0.97, 1], repeat: Infinity }, style: { transformBox: 'fill-box' as const, originX: 0.5, originY: 0.5 } })}>
                <ellipse cx="51" cy="101" rx="4" ry="5.4" />
                <ellipse cx="69" cy="101" rx="4" ry="5.4" />
                <circle cx="52.4" cy="99" r="1.4" fill="#fff" />
                <circle cx="70.4" cy="99" r="1.4" fill="#fff" />
              </motion.g>
              {stage >= 3 ? <path d="M52 110 H68 C68 118 64 121 60 121 C56 121 52 118 52 110 Z" /> : <path d="M54 111 Q60 117 66 111" fill="none" stroke="#1c1917" strokeWidth="2.6" strokeLinecap="round" />}
            </g>
          ) : (
            <g fill="none" stroke="#1c1917" strokeWidth="2.6" strokeLinecap="round">
              <path d="M46 101 Q51 105 56 101" />
              <path d="M64 101 Q69 105 74 101" />
              <path d="M57 113 H63" />
            </g>
          ))}
        {stage >= 7 && <path d="M42 20 L45 -4 L53 8 L60 -8 L67 8 L75 -4 L78 20 Z" fill="#fde047" stroke="#b45309" strokeWidth="2" strokeLinejoin="round" />}
      </motion.g>
      {awake &&
        stage >= 3 &&
        !still &&
        SPARKS.slice(0, stage - 2).map(([x, y, delay]) => <motion.circle key={x} cx={x} cy={y} r="2.6" fill={b} animate={{ y: [24, -14], opacity: [0, 1, 0] }} transition={{ duration: 2.2, delay, repeat: Infinity, ease: 'easeOut' }} />)}
    </svg>
  )
}
