import type { Road, Week } from './road'

const TAPE = /\bTape \d|\b(a|new|first) tape\b/i
/** Sentences that are only about a tape go. What is left has to still make sense on its own. */
export function noTape(text: string): string {
  if (!TAPE.test(text) && !/\brecord\b|\bplay one back\b/i.test(text)) return text
  return text
    .replace(/^Make (?:a|your) \w+ tape$/i, 'Say your opener out loud')
    .replace(/,? then make Tape \d+/gi, '')
    .replace(/, new tape\b/gi, '')
    .replace(/ and name it Tape \d+/gi, '')
    .replace(/\bTape \d+ is saved, and you/g, 'You')
    .replace(/\byou play one back and\b/gi, 'You say it and')
    .replace(/\bRecord just yourself saying\b/g, 'Say')
    .replace(/\brecord (the same opener|the opener|both)\b/g, 'say $1')
    .split(/(?<=[.!?])\s+/)
    .filter((s) => !/^keep the real one\.?$/i.test(s) && !TAPE.test(s))
    .join(' ')
}

const week = (w: Week): Week => ({ ...w, title: noTape(w.title) || 'Practice out loud', learn: noTape(w.learn), drill: noTape(w.drill), use: noTape(w.use), practice: noTape(w.practice), got_it: noTape(w.got_it) })
/** The road as it is shown. What is saved stays word for word. */
export const withoutTapes = (r: Road): Road => ({
  ...r,
  weeks: r.weeks.map(week),
  parts: r.parts.map((p) => ({ ...p, title: noTape(p.title), note: noTape(p.note), pieces: p.pieces.map(noTape).filter((x) => x && !/^on video\b/i.test(x)) })),
  months: r.months.map((m) => ({ ...m, title: noTape(m.title), pieces: m.pieces.map(noTape).filter((x) => x && !/^on video\b/i.test(x)) })),
})
