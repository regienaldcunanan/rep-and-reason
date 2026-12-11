import { db, type Measurement } from '../db/db'
import { dayKey } from './dates'

export const MEASURES: [keyof Omit<Measurement, 'id' | 'date'>, string][] = [
  ['waist', 'Waist'], ['chest', 'Chest'], ['arms', 'Arms'], ['thighs', 'Thighs'], ['hips', 'Hips'],
]
export const allMeasurements = async () => (await db.measurements.toArray()).sort((a, b) => a.date.localeCompare(b.date))

/** One row per day: logging again the same day updates the fields you fill in and keeps the rest. */
export async function saveMeasurements(values: Partial<Omit<Measurement, 'id' | 'date'>>, date = dayKey()) {
  const clean = Object.fromEntries(Object.entries(values).filter(([, v]) => typeof v === 'number' && v > 0 && v < 400))
  if (!Object.keys(clean).length) return false
  const today = (await db.measurements.where('date').equals(date).first())
  if (today) await db.measurements.update(today.id!, clean); else await db.measurements.add({ date, ...clean })
  return true
}
