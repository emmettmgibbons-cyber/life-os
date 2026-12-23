import { useState } from 'react'
import { levelsOf, type Level } from '../lib/book'
import { useBook } from '../lib/store'

const key = (id: string) => `life-os:level:${id}`

/** The level of a framework you were last on, or its simplest one. */
export function useLevel(frameworkId: string | undefined) {
  const { book } = useBook()
  const [, redraw] = useState(0)
  const saved = frameworkId ? Number(localStorage.getItem(key(frameworkId))) : 0
  const written = frameworkId ? levelsOf(book, frameworkId) : []
  const level = (saved >= 1 && saved <= 3 ? saved : (written[0]?.value ?? 1)) as Level
  const setLevel = (l: Level) => {
    if (!frameworkId) return
    localStorage.setItem(key(frameworkId), String(l))
    redraw((n) => n + 1)
  }
  return { level, setLevel, written }
}
