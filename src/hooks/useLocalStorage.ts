import { useCallback, useEffect, useState } from 'react'

const PREFIX = 'life-os:'

/** State that persists to localStorage under `life-os:<key>` and syncs across tabs. */
export function useLocalStorage<T>(key: string, initial: T) {
  const storageKey = PREFIX + key

  const read = useCallback((): T => {
    try {
      const raw = localStorage.getItem(storageKey)
      return raw === null ? initial : (JSON.parse(raw) as T)
    } catch {
      return initial
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storageKey])

  const [value, setValue] = useState<T>(read)

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(value))
    } catch {
      /* quota or private mode — keep in memory */
    }
  }, [storageKey, value])

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === storageKey) setValue(read())
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [storageKey, read])

  return [value, setValue] as const
}
