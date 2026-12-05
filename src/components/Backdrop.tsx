/** Fixed, slow-drifting blurred blobs so the glass blur has something to refract. */
export function Backdrop() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-bg">
      <div
        className="blob blob-a left-[-10vw] top-[-10vh] size-[55vw] max-w-[720px] max-h-[720px] opacity-[0.22]"
        style={{ background: 'radial-gradient(circle, #22d3ee 0%, transparent 65%)' }}
      />
      <div
        className="blob blob-b right-[-15vw] bottom-[-20vh] size-[60vw] max-w-[820px] max-h-[820px] opacity-[0.55]"
        style={{ background: 'radial-gradient(circle, #2a2a30 0%, transparent 65%)' }}
      />
      <div
        className="blob blob-c left-[35vw] top-[40vh] size-[38vw] max-w-[520px] max-h-[520px] opacity-[0.12]"
        style={{ background: 'radial-gradient(circle, #22d3ee 0%, transparent 60%)' }}
      />
      {/* fine grain to avoid banding */}
      <div
        className="absolute inset-0 opacity-[0.035] mix-blend-overlay"
        style={{
          backgroundImage:
            "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence baseFrequency='0.9' numOctaves='2'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")",
        }}
      />
    </div>
  )
}
