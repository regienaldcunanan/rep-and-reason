/** Workout preferences, read synchronously by the logger. Saved on the device and included in backups. */
export type Effort = 'rir' | 'rpe' | 'off'
const REST_KEY = 'fitness.restTimer'
const EFFORT_KEY = 'fitness.effort'

export const getRestTimer = () => localStorage.getItem(REST_KEY) !== 'off'
export const setRestTimer = (on: boolean) => localStorage.setItem(REST_KEY, on ? 'on' : 'off')
export const getEffort = (): Effort => { const v = localStorage.getItem(EFFORT_KEY); return v === 'rpe' || v === 'off' ? v : 'rir' }
export const setEffort = (e: Effort) => localStorage.setItem(EFFORT_KEY, e)

export const RIR_OPTIONS = [0, 1, 2, 3, 4] // 4 means 4 or more
export const RPE_OPTIONS = [6, 7, 7.5, 8, 8.5, 9, 9.5, 10]

/** Short label for a logged set's effort, e.g. "RPE 8" or "2 RIR". */
export const effortLabel = (s: { rir?: number; rpe?: number }) =>
  s.rpe !== undefined ? `RPE ${s.rpe}` : s.rir !== undefined ? `${s.rir === 4 ? '4+' : s.rir} RIR` : ''
