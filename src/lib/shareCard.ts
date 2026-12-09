/** Draws a 1200x675 "build in public" card: one big number, a label, and the last six months as bars. */
export type CardStat = 'month' | 'allTime' | 'goal'

export type CardInput = {
  stat: CardStat
  /** Big number, already formatted ("$4,210"). */
  value: string
  /** Small caps line above the number. */
  label: string
  /** One line under the number ("+38% vs last month", "62% of $50,000"). */
  sub: string
  /** Last months, oldest first. Heights are relative. */
  bars: { month: string; total: number }[]
  /** 0..1 for the goal ring, ignored otherwise. */
  progress?: number
  handle: string
}

export const CARD_W = 1200
export const CARD_H = 675

const BG = '#09090a'
const TEXT = '#ededed'
const TEXT_2 = '#a3a3a6'
const MUTED = '#6c6c72'
const ACCENT = '#ffc799'
const SANS = "'Geist Variable', Geist, ui-sans-serif, system-ui, sans-serif"
const MONO = "'Geist Mono Variable', 'Geist Mono', ui-monospace, monospace"

function roundRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath()
  c.roundRect(x, y, w, h, r)
}

export function drawCard(canvas: HTMLCanvasElement, d: CardInput, scale = 2) {
  canvas.width = CARD_W * scale
  canvas.height = CARD_H * scale
  const c = canvas.getContext('2d')
  if (!c) return
  c.setTransform(scale, 0, 0, scale, 0, 0)

  // background: near-black with a warm glow top right, like morning light through a cafe window
  c.fillStyle = BG
  c.fillRect(0, 0, CARD_W, CARD_H)
  const glow = c.createRadialGradient(CARD_W * 0.92, -40, 20, CARD_W * 0.92, -40, 760)
  glow.addColorStop(0, 'rgba(255,199,153,0.22)')
  glow.addColorStop(0.45, 'rgba(255,199,153,0.06)')
  glow.addColorStop(1, 'rgba(255,199,153,0)')
  c.fillStyle = glow
  c.fillRect(0, 0, CARD_W, CARD_H)

  // inner frame
  c.strokeStyle = 'rgba(255,255,255,0.08)'
  c.lineWidth = 1
  roundRect(c, 32.5, 32.5, CARD_W - 65, CARD_H - 65, 28)
  c.stroke()

  // wordmark
  const x0 = 88
  c.strokeStyle = 'rgba(255,255,255,0.16)'
  roundRect(c, x0, 84, 24, 24, 7)
  c.stroke()
  c.fillStyle = ACCENT
  roundRect(c, x0 + 8, 92, 8, 8, 2.5)
  c.fill()
  c.fillStyle = TEXT
  c.font = `500 22px ${SANS}`
  c.textBaseline = 'middle'
  c.fillText('Life OS', x0 + 38, 97)

  // label, number, sub line
  c.textBaseline = 'alphabetic'
  c.fillStyle = MUTED
  c.font = `500 18px ${MONO}`
  c.fillText(d.label.toUpperCase(), x0, 250)

  c.fillStyle = TEXT
  let size = 150
  c.font = `500 ${size}px ${SANS}`
  const maxW = d.stat === 'goal' ? 620 : 640
  while (c.measureText(d.value).width > maxW && size > 60) {
    size -= 6
    c.font = `500 ${size}px ${SANS}`
  }
  c.letterSpacing = '-4px'
  c.fillText(d.value, x0 - 4, 250 + size * 0.95)
  c.letterSpacing = '0px'

  c.fillStyle = TEXT_2
  c.font = `400 26px ${SANS}`
  c.fillText(d.sub, x0, 250 + size * 0.95 + 58)

  // right side: goal ring or month bars
  if (d.stat === 'goal') {
    const cx = 930
    const cy = 340
    const r = 130
    const p = Math.max(0, Math.min(1, d.progress ?? 0))
    c.lineWidth = 14
    c.lineCap = 'round'
    c.strokeStyle = 'rgba(255,255,255,0.07)'
    c.beginPath()
    c.arc(cx, cy, r, 0, Math.PI * 2)
    c.stroke()
    if (p > 0) {
      c.strokeStyle = ACCENT
      c.beginPath()
      c.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2)
      c.stroke()
    }
    c.fillStyle = TEXT
    c.font = `500 52px ${SANS}`
    c.textAlign = 'center'
    c.fillText(`${Math.round(p * 100)}%`, cx, cy + 18)
    c.textAlign = 'left'
  } else if (d.bars.length) {
    const left = 780
    const bottom = 470
    const height = 230
    const gap = 16
    const w = (CARD_W - 88 - left - gap * (d.bars.length - 1)) / d.bars.length
    const max = Math.max(...d.bars.map((b) => b.total), 1)
    d.bars.forEach((b, i) => {
      const h = Math.max(4, (b.total / max) * height)
      const x = left + i * (w + gap)
      const last = i === d.bars.length - 1
      c.fillStyle = last ? ACCENT : 'rgba(255,255,255,0.12)'
      roundRect(c, x, bottom - h, w, h, 6)
      c.fill()
      c.fillStyle = last ? TEXT_2 : MUTED
      c.font = `400 15px ${MONO}`
      c.textAlign = 'center'
      c.fillText(monthShort(b.month), x + w / 2, bottom + 30)
      c.textAlign = 'left'
    })
  }

  // footer
  c.fillStyle = MUTED
  c.font = `400 18px ${MONO}`
  c.fillText(d.handle ? d.handle : 'built in public', x0, CARD_H - 84)
  c.textAlign = 'right'
  c.fillText(new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }), CARD_W - 88, CARD_H - 84)
  c.textAlign = 'left'
}

const monthShort = (ym: string) => new Date(`${ym}-01T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' })
