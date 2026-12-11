import { db, type Exercise } from '../db/db'
import { counts, e1rm, isPlateau } from './progress'
import { isDeload } from './deload'
import { SECONDARY_CREDIT, secondaryOf } from './muscles'

export interface Session { workoutId: number; date: string; e1rm: number; top: number; volume: number }
export interface Lift {
  exercise: Exercise
  sessions: Session[] // oldest first
  heaviest: { w: number; r: number }
  bestE1rm: number
  mostReps: { r: number; w: number }
  plateau: boolean
}
export interface Stats { lifts: Lift[]; weekly: Map<string, number>; weekStart: Date }

/** Monday 00:00 of the current week, local time. */
export function weekStart(now = new Date()) {
  const d = new Date(now); d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return d
}

/** Everything the Progress screen needs. Warm-up and drop sets are excluded throughout. */
export async function loadStats(): Promise<Stats> {
  const [exs, sets, workouts, profile] = await Promise.all([db.exercises.toArray(), db.sets.toArray(), db.workouts.toArray(), db.profile.get(1)])
  const deloads = profile?.deloadWeeks
  const exById = new Map(exs.map(e => [e.id!, e]))
  const dateOf = new Map(workouts.map(w => [w.id!, w.date]))
  const start = weekStart()
  const weekly = new Map<string, number>()
  const by = new Map<number, Map<number, typeof sets>>() // exercise -> workout -> sets

  for (const s of sets) {
    if (!counts(s.type)) continue
    const ex = exById.get(s.exerciseId), date = dateOf.get(s.workoutId)
    if (!ex || !date) continue
    if (new Date(date) >= start) {
      weekly.set(ex.muscle, (weekly.get(ex.muscle) ?? 0) + 1)
      for (const m of secondaryOf(ex)) weekly.set(m, (weekly.get(m) ?? 0) + SECONDARY_CREDIT)
    }
    const w = by.get(s.exerciseId) ?? new Map(); by.set(s.exerciseId, w)
    w.set(s.workoutId, [...(w.get(s.workoutId) ?? []), s])
  }

  const lifts: Lift[] = []
  for (const [exId, sessMap] of by) {
    const sessions: Session[] = [...sessMap.entries()].sort((a, b) => (dateOf.get(a[0]) ?? '').localeCompare(dateOf.get(b[0]) ?? '') || a[0] - b[0]).map(([workoutId, ss]) => ({
      workoutId, date: dateOf.get(workoutId)!,
      e1rm: Math.max(...ss.map(s => e1rm(s.weightKg, s.reps))),
      top: Math.max(...ss.map(s => s.weightKg)),
      volume: ss.reduce((a, s) => a + s.weightKg * s.reps, 0),
    }))
    const all = [...sessMap.values()].flat()
    const heaviest = all.reduce((a, s) => (s.weightKg > a.weightKg || (s.weightKg === a.weightKg && s.reps > a.reps) ? s : a))
    const most = all.reduce((a, s) => (s.reps > a.reps || (s.reps === a.reps && s.weightKg > a.weightKg) ? s : a))
    lifts.push({
      exercise: exById.get(exId)!, sessions,
      heaviest: { w: heaviest.weightKg, r: heaviest.reps },
      bestE1rm: Math.max(...sessions.map(s => s.e1rm)),
      mostReps: { r: most.reps, w: most.weightKg },
      plateau: isPlateau(sessions.filter(s => !isDeload(s.date, deloads)).map(s => s.e1rm)),
    })
  }
  lifts.sort((a, b) => b.sessions[b.sessions.length - 1].date.localeCompare(a.sessions[a.sessions.length - 1].date))
  return { lifts, weekly, weekStart: start }
}
