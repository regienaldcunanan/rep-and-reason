import type { Goal, Profile, WeightLog } from '../db/db'
import { CALORIE_FLOOR, estimateCalories } from '../db/profile'
import { trendSeries, weeklyRate } from './weight'

/** Healthy rate of weight change per week, as a percent of bodyweight, for each goal. */
export const GOAL_RANGE: Record<Goal, [number, number]> = {
  'Build muscle': [0.25, 0.5], 'Lose fat': [-1, -0.5], Maintain: [-0.25, 0.25], Strength: [0, 0.25],
}
const KCAL_PER_KG = 7700 // rough energy in a kg of body weight
const CORRECTION = 0.5 // apply half the computed correction, since the trend lags behind any change
const MAX_STEP = 250, MIN_STEP = 100
const COOLDOWN_APPLIED = 14, COOLDOWN_KEPT = 7
const STALE_DAYS = 10
const DAY = 864e5

type Range = [number, number]
export type Evaluation =
  | { status: 'no-data'; why: string }
  | { status: 'on-track'; pct: number; range: Range }
  | { status: 'limit'; pct: number; range: Range }
  | { status: 'adjust'; pct: number; range: Range; from: number; to: number; delta: number }

/** Where the weight trend sits against the goal, and what small calorie change (if any) would help. */
export function evaluate(p: Profile, entries: WeightLog[], now = new Date()): Evaluation {
  const rate = weeklyRate(entries)
  if (rate === null) return { status: 'no-data', why: 'It needs at least 4 weigh-ins spread over a week or more.' }
  const series = trendSeries(entries), last = series[series.length - 1]
  const age = Math.floor((now.getTime() - new Date(`${last.date}T12:00:00`).getTime()) / DAY)
  if (age > STALE_DAYS) return { status: 'no-data', why: `Your last weigh-in was ${age} days ago. Log a recent one first.` }

  const pct = (rate / last.avg) * 100
  const range = GOAL_RANGE[p.goal]
  if (pct >= range[0] && pct <= range[1]) return { status: 'on-track', pct, range }

  const mid = (range[0] + range[1]) / 2
  const perDay = (((mid - pct) / 100) * last.avg * KCAL_PER_KG) / 7 // kcal/day that would close the gap
  const wanted = Math.max(-MAX_STEP, Math.min(MAX_STEP, Math.round((perDay * CORRECTION) / 50) * 50))
  const to = Math.max(CALORIE_FLOOR, p.calorieTarget + wanted)
  const delta = to - p.calorieTarget
  if (Math.abs(delta) < MIN_STEP) return { status: 'limit', pct, range }
  return { status: 'adjust', pct, range, from: p.calorieTarget, to, delta }
}

/** Days until the next check-in is allowed, or 0 when one is due. */
export function daysUntilDue(p: Profile, now = new Date()): number {
  if (!p.lastCheckin) return 0
  const wait = p.checkins?.[0]?.applied ? COOLDOWN_APPLIED : COOLDOWN_KEPT
  return Math.max(0, Math.ceil(wait - (now.getTime() - new Date(p.lastCheckin).getTime()) / DAY))
}

/** Records a check-in and, if applied, moves the calorie target. Returns the profile to save. */
export function applyCheckin(p: Profile, ev: Extract<Evaluation, { status: 'adjust' }>, applied: boolean, now = new Date()): Profile {
  const rec = { date: now.toISOString(), ratePct: Math.round(ev.pct * 100) / 100, delta: applied ? ev.delta : 0, applied }
  const next: Profile = { ...p, lastCheckin: rec.date, checkins: [rec, ...(p.checkins ?? [])].slice(0, 8) }
  if (applied) {
    if (p.autoCalories) { next.calorieAdjust = (p.calorieAdjust ?? 0) + (ev.to - ev.from); next.calorieTarget = estimateCalories(next) }
    else next.calorieTarget = ev.to
  }
  return next
}
