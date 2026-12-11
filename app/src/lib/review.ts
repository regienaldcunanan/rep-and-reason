import { db } from '../db/db'
import { dayKey } from './dates'
import { counts, e1rm } from './progress'
import { sleepHours } from './sleep'
import { weekStart } from './stats'

export const REVIEW_KEY = 'fitness.review.dismissed'
const addDays = (d: Date, n: number) => { const c = new Date(d); c.setDate(c.getDate() + n); return c }
const fmt = (d: Date) => d.toLocaleDateString('en', { month: 'short', day: 'numeric' })

/**
 * Consecutive weeks (Mon to Sun) with at least `target` sessions. The week in progress counts once it is met,
 * but an unfinished week never breaks the streak.
 */
export function streak(workoutDates: string[], target: number, now = new Date()): number {
  const per = new Map<string, number>()
  for (const iso of workoutDates) { const k = dayKey(weekStart(new Date(iso))); per.set(k, (per.get(k) ?? 0) + 1) }
  const met = (w: Date) => (per.get(dayKey(w)) ?? 0) >= target
  let w = weekStart(now)
  if (!met(w)) w = addDays(w, -7)
  let n = 0
  while (met(w) && n < 1000) { n++; w = addDays(w, -7) }
  return n
}

export interface Review {
  weekKey: string; label: string
  sessions: number; hardSets: number; prs: number
  nutrition: { days: number; kcal: number; protein: number } | null
  sleep: { nights: number; avg: number } | null
  water: { hit: number; days: number } | null
}

/** The review is offered Monday to Thursday, until dismissed. Later in the week it would just be clutter. */
export const reviewWindow = (now = new Date()) => (now.getDay() + 6) % 7 <= 3
export const lastWeekKey = (now = new Date()) => dayKey(addDays(weekStart(now), -7))

/** Summary of the last completed week (Mon to Sun), or null when there is nothing in it. */
export async function loadReview(now: Date, waterGoalMl: number): Promise<Review | null> {
  const start = addDays(weekStart(now), -7), end = weekStart(now)
  const keys = [...Array(7)].map((_, i) => dayKey(addDays(start, i)))
  const [workouts, sets, meals, water, sleep] = await Promise.all([
    db.workouts.toArray(), db.sets.toArray(), db.meals.where('date').anyOf(keys).toArray(),
    db.water.where('date').anyOf(keys).toArray(), db.sleep.where('date').anyOf(keys).toArray(),
  ])
  const inWeek = (iso: string) => { const d = new Date(iso); return d >= start && d < end }
  const mine = workouts.filter(w => inWeek(w.date))
  const mineIds = new Set(mine.map(w => w.id!))
  const dateOf = new Map(workouts.map(w => [w.id!, w.date]))
  const hardSets = sets.filter(s => mineIds.has(s.workoutId) && counts(s.type)).length

  // A PR is a session whose estimated 1RM beats everything before it (a lift's first session doesn't count).
  const best = new Map<number, Map<number, number>>()
  for (const s of sets) {
    if (!counts(s.type) || !dateOf.has(s.workoutId)) continue
    const per = best.get(s.exerciseId) ?? new Map<number, number>(); best.set(s.exerciseId, per)
    per.set(s.workoutId, Math.max(per.get(s.workoutId) ?? 0, e1rm(s.weightKg, s.reps)))
  }
  let prs = 0
  for (const per of best.values()) {
    let top = 0
    for (const [wid, v] of [...per.entries()].sort((a, b) => (dateOf.get(a[0]) ?? '').localeCompare(dateOf.get(b[0]) ?? '') || a[0] - b[0])) {
      if (top > 0 && v > top + 1e-6 && mineIds.has(wid)) prs++
      top = Math.max(top, v)
    }
  }

  const mealDays = [...new Set(meals.map(m => m.date))]
  const kcal = mealDays.map(d => meals.filter(m => m.date === d).reduce((a, m) => a + m.kcal * m.servings, 0))
  const protein = mealDays.map(d => meals.filter(m => m.date === d).reduce((a, m) => a + m.p * m.servings, 0))
  const waterDays = [...new Set(water.map(w => w.date))]
  const hit = waterDays.filter(d => water.filter(w => w.date === d).reduce((a, w) => a + w.ml, 0) >= waterGoalMl).length
  const avg = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length

  const r: Review = {
    weekKey: dayKey(start), label: `${fmt(start)} to ${fmt(addDays(end, -1))}`, sessions: mine.length, hardSets, prs,
    nutrition: mealDays.length ? { days: mealDays.length, kcal: avg(kcal), protein: avg(protein) } : null,
    sleep: sleep.length ? { nights: sleep.length, avg: avg(sleep.map(s => sleepHours(s.bed, s.wake))) } : null,
    water: waterDays.length ? { hit, days: waterDays.length } : null,
  }
  return r.sessions || r.nutrition || r.sleep || r.water ? r : null
}
