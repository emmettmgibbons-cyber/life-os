const KEY = 'life-os:lesson'
/** Today asks you to open this week's lesson once a day, until it is done. */
export const lessonSeen = (id: string, today: string) => localStorage.getItem(KEY) === `${today} ${id}`
export function rememberLesson(id: string, today: string) {
  try {
    localStorage.setItem(KEY, `${today} ${id}`)
  } catch {
    /* no room: it asks again, nothing is lost */
  }
}
