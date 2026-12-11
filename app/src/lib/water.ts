import { db } from '../db/db'
import { dayKey, shiftDay } from './dates'

export const CUP_ML = 250
export const BOTTLE_ML = 500
export const DEFAULT_PRESETS = [CUP_ML, BOTTLE_ML]

export async function waterFor(day = dayKey()) {
  const rows = (await db.water.where('date').equals(day).toArray()).sort((a, b) => a.id! - b.id!)
  return { total: rows.reduce((a, r) => a + r.ml, 0), count: rows.length }
}
export const waterToday = () => waterFor()
export const addWater = (ml: number, day = dayKey()) => db.water.add({ date: day, ml })
/** Removes the most recent entry of a day. */
export async function undoWater(day = dayKey()) {
  const rows = (await db.water.where('date').equals(day).toArray()).sort((a, b) => b.id! - a.id!)
  if (rows[0]) await db.water.delete(rows[0].id!)
}
/** Daily totals for the 7 days ending on `end`, oldest first. */
export async function waterWeek(end = dayKey()) {
  const days = [...Array(7)].map((_, i) => shiftDay(end, i - 6))
  const rows = await db.water.where('date').between(days[0], end, true, true).toArray()
  return days.map(d => ({ day: d, ml: rows.filter(r => r.date === d).reduce((a, r) => a + r.ml, 0) }))
}
