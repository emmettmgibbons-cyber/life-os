import { useState } from 'react'
import { levelsOf, type Book, type Level } from '../lib/book'
import { useBook } from '../lib/store'

const key = (id: string) => `life-os:level:${id}`

/** The level of a framework you were last on, or its simplest one. */
export function levelFor(book: Book, frameworkId: string): Level {
  const saved = Number(localStorage.getItem(key(frameworkId)))
  return (saved >= 1 && saved <= 4 ? saved : (levelsOf(book, frameworkId)[0]?.value ?? 1)) as Level
}
export const rememberLevel = (frameworkId: string, l: Level) => localStorage.setItem(key(frameworkId), String(l))

export function useLevel(frameworkId: string | undefined) {
  const { book } = useBook()
  const [, redraw] = useState(0)
  const setLevel = (l: Level) => {
    if (!frameworkId) return
    rememberLevel(frameworkId, l)
    redraw((n) => n + 1)
  }
  return { level: frameworkId ? levelFor(book, frameworkId) : 1, setLevel, written: frameworkId ? levelsOf(book, frameworkId) : [] }
}
