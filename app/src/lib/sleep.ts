import { db, type SleepLog } from '../db/db'
import { dayKey, shiftDay } from './dates'

export const toMin = (t: string) => { const [h, m] = t.split(':'); return +h * 60 + +m }
/** Hours slept, handling bedtimes before midnight and wake times after. */
export const sleepHours = (bed: string, wake: string) => ((toMin(wake) - toMin(bed) + 1440) % 1440) / 60
export const hm = (h: number) => `${Math.floor(h)} h ${String(Math.round((h % 1) * 60)).padStart(2, '0')} min`

export const daysBack = (n: number) => { const d = new Date(); d.setDate(d.getDate() - n); return d }

export const sleepFor = (date: string) => db.sleep.where('date').equals(date).first()
export const saveSleep = async (s: SleepLog) => { if (s.id) await db.sleep.put(s); else s.id = await db.sleep.add(s); return s }
export async function lastWeek(end = dayKey()): Promise<SleepLog[]> {
  return db.sleep.where('date').between(shiftDay(end, -6), end, true, true).toArray()
}

/** Spread of bedtimes in minutes (population std dev). Bedtimes before noon count as after midnight. */
export function bedtimeSpread(logs: SleepLog[]): number | null {
  if (logs.length < 3) return null
  const m = logs.map(l => { const x = toMin(l.bed); return x < 720 ? x + 1440 : x })
  const mean = m.reduce((a, b) => a + b, 0) / m.length
  return Math.sqrt(m.reduce((a, b) => a + (b - mean) ** 2, 0) / m.length)
}
