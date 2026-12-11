import { dayKey } from './dates'
import { MICROS, SUGGEST } from './nutrition'

/** A short suggestion that always says why. */
export interface Insight { id: string; title: string; text: string; why: string }

const KEY = () => `fitness.dismissed.${dayKey()}`
export const dismissedToday = (): string[] => { try { return JSON.parse(localStorage.getItem(KEY()) ?? '[]') } catch { return [] } }
export const dismissToday = (id: string) => localStorage.setItem(KEY(), JSON.stringify([...dismissedToday(), id]))
/** The first insight (list is in priority order) that hasn't been dismissed today. One at a time keeps it from becoming noise. */
export const firstVisible = (list: (Insight | null)[]) => {
  const gone = dismissedToday()
  return list.find((i): i is Insight => !!i && !gone.includes(i.id)) ?? null
}

/** Nutrition insights only fire once the day is marked complete, so a half-logged day never nags. */
export function nutritionInsights(
  t: { p: number; micros: Record<string, number> }, proteinTarget: number, complete: boolean, hasEntries: boolean, untracked: boolean,
): Insight[] {
  if (!complete || !hasEntries) return []
  const out: Insight[] = []
  if (t.p < proteinTarget * 0.85)
    out.push({ id: 'protein', title: 'Protein is a bit under target', text: 'A shake or Greek yogurt would close the gap.',
      why: `Why: ${Math.round(t.p)} g of ${proteinTarget} g logged on a completed day.` })
  // Foods without micronutrient data would make the bars read falsely low, so skip this one then.
  const low = MICROS.map(([k, l]) => [k, l, t.micros[k] ?? 0] as const).filter(x => x[2] < 60).sort((a, b) => a[2] - b[2])[0]
  if (low && !untracked)
    out.push({ id: `micro-${low[0]}`, title: `${low[1]} is a little low`, text: `${SUGGEST[low[0]]} can help fill the gap.`,
      why: `Why: ${Math.round(low[2])}% of the daily target on a completed day.` })
  return out
}

/** Short sleep before a demanding session. "Heavy" = 3+ compound lifts or 16+ sets planned. */
export function recoveryInsight(sleepH: number | null, day: { name: string; compounds: number; sets: number } | null, trainedToday: boolean): Insight | null {
  if (sleepH === null || sleepH >= 7 || !day || trainedToday) return null
  if (day.compounds < 3 && day.sets < 16) return null
  const h = `${Math.floor(sleepH)} h ${String(Math.round((sleepH % 1) * 60)).padStart(2, '0')} min`
  return { id: 'recovery', title: 'Recovery check',
    text: 'Staying at the lower end of each rep range, or trimming a set or two, is a fair option today.',
    why: `Why: ${h} of sleep and a ${day.name} day with ${day.compounds} compound lifts.` }
}

/** A stalled lift checked against what you ate and slept. Needs enough data on both sides to say anything. */
export function stalledInsight(lift: string | undefined, calPct: number | null, sleepAvg: number | null): Insight | null {
  if (!lift) return null
  if (calPct !== null && calPct < 0.9)
    return { id: `stall-cal-${lift}`, title: `${lift} has stalled`, text: 'Eating closer to your target may help before changing the program.',
      why: `Why: calories averaged ${Math.round(calPct * 100)}% of target on days you marked complete.` }
  if (sleepAvg !== null && sleepAvg < 7)
    return { id: `stall-sleep-${lift}`, title: `${lift} has stalled`, text: 'More sleep may help more than a program change.',
      why: `Why: sleep averaged ${Math.floor(sleepAvg)} h ${String(Math.round((sleepAvg % 1) * 60)).padStart(2, '0')} min over the last week.` }
  return null
}

export function trainingDayCalories(trainedToday: boolean, complete: boolean, kcal: number, target: number): Insight | null {
  if (!trainedToday || !complete || kcal >= target * 0.85) return null
  return { id: 'train-cal', title: 'Calories are low for a training day', text: 'A larger meal around training would help recovery.',
    why: `Why: ${Math.round(kcal).toLocaleString()} of ${target.toLocaleString()} kcal on a day you trained.` }
}

/**
 * From Thursday on, a muscle in your program that is clearly behind on weekly hard sets (under 6 of the 10-20 target).
 * Skipped in a deload week, and nothing is said early in the week when low counts are normal.
 */
export function undertrainedInsight(weekly: Map<string, number>, planned: string[], now: Date, deload: boolean): Insight | null {
  if (deload || (now.getDay() + 6) % 7 < 3 || !planned.length) return null
  const worst = planned.map(m => [m, weekly.get(m) ?? 0] as const).filter(([, n]) => n < 6).sort((a, b) => a[1] - b[1])[0]
  if (!worst) return null
  const n = Math.round(worst[1] * 10) / 10
  return { id: `under-${worst[0]}`, title: `${worst[0]} is behind this week`,
    text: 'One more session, or a couple of extra sets on your next one, would bring it into range.',
    why: `Why: ${n} hard ${n === 1 ? 'set' : 'sets'} so far against a 10–20 weekly target, and it's in your program.` }
}
