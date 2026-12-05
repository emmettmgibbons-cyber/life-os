/**
 * Dark room lit by monitors: soft radial "screen glow" pools that drift slowly.
 * Pools are plain radial gradients (no blur filter) and move with transforms only,
 * so they stay cheap on low-end GPUs.
 */
export function Backdrop() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-bg">
      <div className="absolute inset-0 transition-opacity duration-700" style={{ opacity: 'var(--pool-opacity)' }}>
        {/* main monitor: cool accent glow, upper left */}
        <div
          className="pool pool-a left-[-12vw] top-[-18vh] h-[85vh] w-[70vw]"
          style={{ background: 'radial-gradient(closest-side, rgb(var(--accent-rgb) / 0.13), rgb(var(--accent-rgb) / 0.04) 55%, transparent)' }}
        />
        {/* second screen: neutral white spill, right */}
        <div
          className="pool pool-b right-[-18vw] top-[18vh] h-[80vh] w-[60vw]"
          style={{ background: 'radial-gradient(closest-side, rgba(255,255,255,0.06), rgba(255,255,255,0.015) 60%, transparent)' }}
        />
        {/* laptop glow from below */}
        <div
          className="pool pool-c bottom-[-30vh] left-[25vw] h-[60vh] w-[55vw]"
          style={{ background: 'radial-gradient(closest-side, rgb(var(--accent-rgb) / 0.07), transparent)' }}
        />
      </div>
      {/* vignette: the rest of the room stays dark */}
      <div className="absolute inset-0" style={{ background: 'radial-gradient(ellipse at 50% 40%, transparent 35%, rgba(0,0,0,0.65) 100%)' }} />
    </div>
  )
}

const GRAIN =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 1 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")"

/** Foreground atmosphere: periodic scan line + static film grain (3%). */
export function Atmosphere() {
  return (
    <>
      <div aria-hidden className="pointer-events-none fixed inset-0 z-[60] overflow-hidden">
        <div
          className="scanline absolute inset-x-0 top-0 h-[22vh]"
          style={{
            background:
              'linear-gradient(to bottom, transparent, rgb(var(--accent-rgb) / 0.012) 70%, rgb(var(--accent-rgb) / 0.05) 98%, rgba(255,255,255,0.09) 100%)',
          }}
        />
      </div>
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 z-[100] opacity-[0.03]"
        style={{ backgroundImage: GRAIN }}
      />
    </>
  )
}
