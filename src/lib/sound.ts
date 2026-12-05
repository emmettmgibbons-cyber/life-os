/**
 * Tiny synthesized UI sounds via WebAudio. No audio files.
 * The context is only created after a user gesture (browser autoplay rules),
 * so hovers before the first click stay silent instead of logging warnings.
 */
let ctx: AudioContext | null = null
let enabled = true

function unlock() {
  if (!ctx) {
    const AC =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AC) return
    ctx = new AC()
  }
  if (ctx.state === 'suspended') void ctx.resume()
}

function blip(freq: number, vol: number, dur: number, type: OscillatorType = 'sine', delay = 0, glide = 0.55) {
  if (!enabled || !ctx || ctx.state !== 'running') return
  const t = ctx.currentTime + delay
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, t)
  osc.frequency.exponentialRampToValueAtTime(freq * glide, t + dur)
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.004)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  osc.connect(gain).connect(ctx.destination)
  osc.start(t)
  osc.stop(t + dur + 0.02)
}

export const sound = {
  unlock,
  setEnabled(v: boolean) {
    enabled = v
  },
  /** soft tick on hover */
  hover: () => blip(2400, 0.012, 0.025),
  /** low click on press */
  press: () => blip(620, 0.03, 0.05, 'triangle'),
  /** two-note confirm when something ships */
  deploy() {
    blip(880, 0.025, 0.12)
    blip(1320, 0.022, 0.18, 'sine', 0.075)
  },

}
