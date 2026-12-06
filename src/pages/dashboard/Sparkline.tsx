import { smooth } from './HeroChart'

/** A tiny 30-day line for a holdings row, green or red by direction. */
export function Sparkline({ values, width = 84, height = 26 }: { values: number[]; width?: number; height?: number }) {
  if (values.length < 2) return <span aria-hidden className="block" style={{ width, height }} />
  const lo = Math.min(...values)
  const hi = Math.max(...values)
  const span = hi - lo || 1
  const xy = values.map((v, i): [number, number] => [(i / (values.length - 1)) * width, 2 + (1 - (v - lo) / span) * (height - 4)])
  const up = values[values.length - 1] >= values[0]
  return (
    <svg aria-hidden width={width} height={height} className="block overflow-visible">
      <path d={smooth(xy)} fill="none" stroke={up ? 'var(--color-pos)' : 'var(--color-neg)'} strokeOpacity={0.85} strokeWidth={1.25} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
