import { db, type WeightLog } from '../db/db'
import { estimateCalories, getProfile, saveProfile } from '../db/profile'
import { dayKey } from './dates'

const DAY = 864e5
const ts = (date: string) => new Date(`${date}T12:00:00`).getTime()
const sorted = (e: WeightLog[]) => [...e].sort((a, b) => a.date.localeCompare(b.date))

export interface Point { date: string; kg: number; avg: number }

/** Each weigh-in with its 7-day moving average (mean of entries in the 7 calendar days ending that day). */
export function trendSeries(entries: WeightLog[]): Point[] {
  const s = sorted(entries)
  return s.map(e => {
    const win = s.filter(x => ts(x.date) <= ts(e.date) && ts(x.date) >= ts(e.date) - 6 * DAY)
    return { date: e.date, kg: e.kg, avg: win.reduce((a, x) => a + x.kg, 0) / win.length }
  })
}

/**
 * Change in kg per week: a least-squares line through the last 21 days of weigh-ins.
 * Needs 4+ entries spanning a week or more, otherwise it says nothing rather than guess.
 */
export function weeklyRate(entries: WeightLog[]): number | null {
  const s = sorted(entries)
  if (!s.length) return null
  const w = s.filter(x => ts(x.date) >= ts(s[s.length - 1].date) - 21 * DAY)
  if (w.length < 4 || ts(w[w.length - 1].date) - ts(w[0].date) < 7 * DAY) return null
  const x = w.map(e => (ts(e.date) - ts(w[0].date)) / DAY), y = w.map(e => e.kg)
  const mx = x.reduce((a, b) => a + b, 0) / x.length, my = y.reduce((a, b) => a + b, 0) / y.length
  const den = x.reduce((a, v) => a + (v - mx) ** 2, 0)
  return den === 0 ? null : (x.reduce((a, v, i) => a + (v - mx) * (y[i] - my), 0) / den) * 7
}

/** Keeps Profile weight on the trend (not a single reading), so calorie targets follow real changes. */
async function syncProfileWeight() {
  const e = await db.weights.toArray()
  if (!e.length) return
  const pts = trendSeries(e)
  const p = await getProfile()
  const next = { ...p, weightKg: Math.round(pts[pts.length - 1].avg * 10) / 10 }
  if (next.autoCalories) next.calorieTarget = estimateCalories(next)
  await saveProfile(next)
}

/** One weigh-in per day: logging again today replaces the earlier value. */
export async function logWeight(kg: number) {
  const date = dayKey()
  const ex = await db.weights.where('date').equals(date).first()
  if (ex) await db.weights.put({ ...ex, kg }); else await db.weights.add({ date, kg })
  await syncProfileWeight()
}
export async function removeWeight(id: number) { await db.weights.delete(id); await syncProfileWeight() }
export const allWeights = async () => sorted(await db.weights.toArray())
