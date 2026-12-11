/** Local calendar day as YYYY-MM-DD. All daily logs (water, meals, sleep) key off this. */
export const dayKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** Move a YYYY-MM-DD key by whole days (noon avoids daylight-saving edge cases). */
export const shiftDay = (key: string, n: number) => { const d = new Date(`${key}T12:00:00`); d.setDate(d.getDate() + n); return dayKey(d) }
export const dayLabel = (key: string) => {
  const today = dayKey()
  if (key === today) return 'Today'
  if (key === shiftDay(today, -1)) return 'Yesterday'
  return new Date(`${key}T12:00:00`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
}
