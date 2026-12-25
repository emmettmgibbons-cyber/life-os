import { createContext, useContext, useMemo, type ReactNode } from 'react'
import { useOutbox } from './account'
import { useAuth } from './auth'
import { linesBy, type Line, type Sales } from './cards'

export type Result = 'no_answer' | 'owner_no' | 'interested'

/** Calls and what is known about each line. Saved on this device first and in the account after, so a call is never lost to a bad connection. */
function useStore(uid: string) {
  const { box, version } = useOutbox(`life-os:log:v1:${uid}`, 'sales_log')

  const data = useMemo(() => {
    const of = <T,>(type: string) => [...box.rows.values()].filter((r) => r.type === type).sort((a, b) => a.at.localeCompare(b.at)).map((r) => ({ ...r.data, at: r.at }) as T)
    const set = Object.assign({ price: '', clients: 0 }, ...of<Partial<Sales>>('sales')) as Sales
    const signed = of<{ kind: string; result: string; signed?: boolean; sampleWasSent?: boolean }>('call').filter((c) => c.kind === 'closing' && c.result === 'closed' && c.signed && c.sampleWasSent !== false).length
    return { lines: linesBy(of<Line>('line')), sales: { price: set.price, clients: Math.max(set.clients, signed) } }
  }, [box, version])

  /** Saves a call. Gives back a way to undo it. */
  const saveCall = (result: Result) => {
    const id = crypto.randomUUID()
    box.put({ id, type: 'call', at: new Date().toISOString(), data: { kind: 'cold', result } })
    return () => box.del(id)
  }
  return { ...data, saveCall, onlyHere: box.home === 'device' }
}

const Ctx = createContext<ReturnType<typeof useStore> | null>(null)
export function LogProvider({ children }: { children: ReactNode }) {
  return <Ctx.Provider value={useStore(useAuth().session!.user.id)}>{children}</Ctx.Provider>
}
export function useLog() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useLog outside LogProvider')
  return v
}
