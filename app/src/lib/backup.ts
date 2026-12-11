import { db } from '../db/db'
import { dayKey } from './dates'
import { sleepHours } from './sleep'

export const TABLE_LIST = ['profile', 'programs', 'exercises', 'workouts', 'sets', 'foods', 'meals', 'water', 'sleep', 'weights', 'measurements'] as const
const TABLES = ['profile', 'programs', 'exercises', 'workouts', 'sets', 'foods', 'meals', 'water', 'sleep', 'weights', 'measurements'] as const
const SETTING_KEYS = ['fitness.unit', 'fitness.dayIdx', 'fitness.activeProgram', 'fitness.foodsV2', 'fitness.exercisesV2', 'fitness.review.dismissed', 'fitness.theme', 'fitness.restTimer', 'fitness.effort']
const SETTING_PREFIXES = ['fitness.complete.']
export const LAST_BACKUP_KEY = 'fitness.lastBackup'
const LB = 0.45359237

export interface Backup {
  app: 'fitness-tracker'; version: 1; exportedAt: string
  data: Record<(typeof TABLES)[number], Record<string, unknown>[]>
  settings: Record<string, string>
}

const isSetting = (k: string) => SETTING_KEYS.includes(k) || SETTING_PREFIXES.some(p => k.startsWith(p))
const stamp = () => new Date().toISOString().slice(0, 10)

/** Triggers a browser download. Nothing leaves the device. */
export function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const a = Object.assign(document.createElement('a'), { href: url, download: name })
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export async function buildBackup(): Promise<Backup> {
  const data = {} as Backup['data']
  for (const t of TABLES) data[t] = (await db.table(t).toArray()) as Record<string, unknown>[]
  const settings: Record<string, string> = {}
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i)!
    if (isSetting(k)) settings[k] = localStorage.getItem(k)!
  }
  return { app: 'fitness-tracker', version: 1, exportedAt: new Date().toISOString(), data, settings }
}

export async function exportBackup() {
  download(`fitness-backup-${stamp()}.json`, JSON.stringify(await buildBackup()), 'application/json')
  localStorage.setItem(LAST_BACKUP_KEY, new Date().toISOString())
}

/** Returns a parsed backup, or an error message. Checks structure only, not meaning. */
export function parseBackup(text: string): { backup: Backup } | { error: string } {
  let o: unknown
  try { o = JSON.parse(text) } catch { return { error: "That file isn't valid JSON." } }
  const b = o as Partial<Backup>
  if (!b || b.app !== 'fitness-tracker') return { error: "That doesn't look like a backup from this app." }
  if (b.version !== 1) return { error: `Backup version ${String(b.version)} isn't supported by this version of the app.` }
  if (!b.data || typeof b.data !== 'object') return { error: 'The backup has no data section.' }
  // Backups made before bodyweight tracking existed have no weights table; treat it as empty.
  if (b.data.weights === undefined) b.data.weights = []
  if (b.data.measurements === undefined) b.data.measurements = []
  for (const t of TABLES) {
    const rows = b.data[t]
    if (!Array.isArray(rows) || rows.some(r => !r || typeof r !== 'object' || Array.isArray(r))) return { error: `The "${t}" data is missing or damaged.` }
    if (t !== 'profile' && rows.some(r => typeof r.id !== 'number')) return { error: `Some "${t}" entries have no id, so the backup can't be restored.` }
  }
  return { backup: b as Backup }
}

export const summarize = (b: Backup) => ({
  workouts: b.data.workouts.length, sets: b.data.sets.length, meals: b.data.meals.length, programs: b.data.programs.length,
  exported: b.exportedAt,
})

/** Replaces everything on this device with the backup. Runs in one transaction, so a failure leaves your data untouched. */
export async function restoreBackup(b: Backup) {
  await db.transaction('rw', TABLES.map(t => db.table(t)), async () => {
    for (const t of TABLES) { await db.table(t).clear(); await db.table(t).bulkAdd(b.data[t]) }
  })
  const old: string[] = []
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; if (isSetting(k) || k === 'fitness.draft') old.push(k) }
  old.forEach(k => localStorage.removeItem(k))
  for (const [k, v] of Object.entries(b.settings ?? {})) if (isSetting(k) && typeof v === 'string') localStorage.setItem(k, v)
}

/* ---------------- CSV ---------------- */

/** Quotes fields, and neutralizes values a spreadsheet would run as a formula (= + - @). */
const cell = (v: unknown) => {
  let s = v === undefined || v === null ? '' : String(v)
  if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = "'" + s
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}
const csv = (head: string[], rows: unknown[][]) => '\uFEFF' + [head, ...rows].map(r => r.map(cell).join(',')).join('\r\n') + '\r\n'
const r2 = (x: number) => Math.round(x * 100) / 100
const day = (iso: string) => { const d = new Date(iso); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }

export type CsvKind = 'workouts' | 'nutrition' | 'water' | 'sleep' | 'weight' | 'measurements'
export async function buildCsv(kind: CsvKind): Promise<string> {
  if (kind === 'workouts') {
    const [sets, workouts, exs] = await Promise.all([db.sets.toArray(), db.workouts.toArray(), db.exercises.toArray()])
    const w = new Map(workouts.map(x => [x.id!, x])), e = new Map(exs.map(x => [x.id!, x]))
    return csv(['date', 'workout_day', 'exercise', 'muscle', 'set_type', 'weight_kg', 'weight_lb', 'reps', 'rpe', 'rir', 'note'],
      sets.sort((a, b) => a.workoutId - b.workoutId || a.id! - b.id!).map(s => [
        w.get(s.workoutId) ? day(w.get(s.workoutId)!.date) : '', w.get(s.workoutId)?.dayName ?? '', e.get(s.exerciseId)?.name ?? '',
        e.get(s.exerciseId)?.muscle ?? '', s.type, r2(s.weightKg), r2(s.weightKg / LB), s.reps, s.rpe, s.rir, s.note]))
  }
  if (kind === 'nutrition') {
    const m = (await db.meals.toArray()).sort((a, b) => a.date.localeCompare(b.date) || a.id! - b.id!)
    const meal = { b: 'Breakfast', l: 'Lunch', d: 'Dinner', s: 'Snacks' }
    return csv(['date', 'meal', 'food', 'servings', 'calories', 'protein_g', 'carbs_g', 'fat_g', 'fiber_g', 'sugar_g'],
      m.map(e => [e.date, meal[e.meal], e.name, e.servings, r2(e.kcal * e.servings), r2(e.p * e.servings), r2(e.c * e.servings),
        r2(e.f * e.servings), r2((e.fiber ?? 0) * e.servings), r2((e.sugar ?? 0) * e.servings)]))
  }
  if (kind === 'weight') return csv(['date', 'weight_kg', 'weight_lb'], (await db.weights.toArray()).sort((a, b) => a.date.localeCompare(b.date)).map(w => [w.date, r2(w.kg), r2(w.kg / LB)]))
  if (kind === 'measurements') return csv(['date', 'waist_cm', 'chest_cm', 'arms_cm', 'thighs_cm', 'hips_cm'], (await db.measurements.toArray()).sort((a, b) => a.date.localeCompare(b.date)).map(m => [m.date, m.waist, m.chest, m.arms, m.thighs, m.hips]))
  if (kind === 'water') return csv(['date', 'ml'], (await db.water.toArray()).sort((a, b) => a.date.localeCompare(b.date)).map(x => [x.date, x.ml]))
  return csv(['date', 'bedtime', 'wake', 'hours', 'quality', 'soreness', 'energy'],
    (await db.sleep.toArray()).sort((a, b) => a.date.localeCompare(b.date)).map(s => [s.date, s.bed, s.wake, r2(sleepHours(s.bed, s.wake)), s.quality, s.soreness, s.energy]))
}

export async function exportCsv(kind: CsvKind) {
  download(`fitness-${kind}-${stamp()}.csv`, await buildCsv(kind), 'text/csv;charset=utf-8')
}

/* ---------------- Reminder ---------------- */

const SNOOZE_KEY = 'fitness.backupSnooze'
const REMIND_AFTER_DAYS = 14 // between backups
const MIN_ACTIVE_DAYS = 3 // don't nag someone who has barely started

/**
 * Returns the reason to show a backup reminder, or null. It only speaks up when there is data at risk:
 * 3+ days of logs and either no backup yet, or 14+ days since one with 3+ days logged after it.
 */
export async function backupReminder(): Promise<string | null> {
  const snooze = localStorage.getItem(SNOOZE_KEY)
  if (snooze && new Date(snooze) > new Date()) return null
  const [workouts, meals, water, sleep] = await Promise.all([db.workouts.toArray(), db.meals.toArray(), db.water.toArray(), db.sleep.toArray()])
  const days = new Set<string>([...workouts.map(w => dayKey(new Date(w.date))), ...meals.map(m => m.date), ...water.map(w => w.date), ...sleep.map(s => s.date)])
  const last = localStorage.getItem(LAST_BACKUP_KEY)
  if (!last) return days.size >= MIN_ACTIVE_DAYS ? `Why: ${days.size} days of logs and no backup yet.` : null
  const ago = Math.floor((Date.now() - new Date(last).getTime()) / 864e5)
  const since = [...days].filter(d => d > dayKey(new Date(last))).length
  return ago >= REMIND_AFTER_DAYS && since >= MIN_ACTIVE_DAYS ? `Why: ${ago} days since your last backup, with ${since} days logged since.` : null
}
/** "Later": hide the reminder for a week. */
export const snoozeBackupReminder = () => localStorage.setItem(SNOOZE_KEY, new Date(Date.now() + 7 * 864e5).toISOString())
