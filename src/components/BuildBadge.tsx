import { motion } from 'framer-motion'
import { useStore, VERSION_PREFIX } from '../lib/store'

/** Corner build stamp; bumps (and flashes) every time something is logged. */
export function BuildBadge() {
  const { build } = useStore()
  return (
    <div className="pointer-events-none fixed bottom-3 right-4 z-30 hidden md:block">
      <div className="label flex items-center gap-2 !text-[9.5px] !text-muted/70">
        <span>BUILD</span>
        <motion.span
          key={build}
          initial={{ opacity: 0.2, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 400, damping: 26 }}
          className="text-text/80"
        >
          {VERSION_PREFIX}
          {build}
        </motion.span>
        <span className="hidden sm:inline">· main</span>
      </div>
    </div>
  )
}
