
export const EMPTY_COPY = 'No commits yet. Get to work.'

export function EmptyState({ children = EMPTY_COPY }: { children?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-10 text-center">
      <span className="font-mono text-xs text-muted/60">$ git log</span>
      <p className="font-mono text-sm text-muted">{children}</p>
    </div>
  )
}
