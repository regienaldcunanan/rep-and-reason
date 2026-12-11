import type { SetType } from '../db/db'

/** Sets that count toward PRs, e1RM and progression cues. Warm-up and drop sets are excluded. */
export const counts = (t: SetType) => t === 'work' || t === 'failure'
/** Epley estimated one-rep max. */
export const e1rm = (kg: number, reps: number) => (reps <= 0 ? 0 : reps === 1 ? kg : kg * (1 + reps / 30))

export interface Cue { kind: 'inc' | 'hold' | 'plat'; label: string; text: string }

/** Plateau: four or more sessions and the latest three never beat the one before them (e1RM, oldest first). */
export const isPlateau = (seq: number[]) => seq.length >= 4 && Math.max(...seq.slice(-3)) <= seq[seq.length - 4] + 1e-6

/**
 * Double progression. All counted sets at the top of the rep range means increase.
 * Plateau: four or more sessions and the latest three never beat the one before them.
 * `prev` is the e1RM of each earlier session, oldest first.
 */
export function cueFor(
  sets: { w: number; r: number; t: SetType; d: boolean }[],
  repLo: number, repHi: number, prev: number[], stepText: string,
): Cue | null {
  const work = sets.filter(s => counts(s.t))
  if (!work.length || !work.every(s => s.d)) return null
  if (work.every(s => s.r >= repHi))
    return { kind: 'inc', label: 'Ready to increase', text: `Top of the ${repLo}–${repHi} range on every set. Add ${stepText} next time.` }
  const cur = Math.max(...work.map(s => e1rm(s.w, s.r)))
  const seq = [...prev, cur]
  if (isPlateau(seq))
    return { kind: 'plat', label: 'Plateau', text: 'No gain in the last 4 sessions. Consider a deload, a new rep range, or a variation swap.' }
  return { kind: 'hold', label: 'Hold', text: `Aim for ${repHi} reps on every set before adding weight.` }
}
