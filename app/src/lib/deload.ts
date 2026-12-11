import { getProfile, saveProfile } from '../db/profile'
import { dayKey } from './dates'
import { weekStart } from './stats'

/** Monday of the week a date falls in, as YYYY-MM-DD. */
export const weekKeyOf = (d: Date | string) => dayKey(weekStart(new Date(d)))

export const isDeload = (date: string, weeks: string[] | undefined) => !!weeks?.includes(weekKeyOf(date))

/** Marks or unmarks the current week as a deload. Returns the new list. */
export async function setDeloadThisWeek(on: boolean): Promise<string[]> {
  const p = await getProfile(), key = weekKeyOf(new Date())
  const rest = (p.deloadWeeks ?? []).filter(w => w !== key)
  const next = on ? [...rest, key].slice(-26) : rest
  await saveProfile({ ...p, deloadWeeks: next })
  return next
}
