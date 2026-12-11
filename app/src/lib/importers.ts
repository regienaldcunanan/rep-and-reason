import { db, type Exercise, type SetLog } from '../db/db'
import type { Backup } from './backup'
import { TABLE_LIST } from './backup'
import { LB, type Unit } from './units'

export interface MergeResult { workouts: number; sets: number; meals: number; programs: number; other: number }

/**
 * Adds a backup's data to what's already here instead of replacing it. Exercises and foods are matched by name,
 * and anything that looks like a duplicate (same workout day, same meal entry, a date already logged) is skipped.
 * Your profile and settings are left alone.
 */
export async function mergeBackup(b: Backup): Promise<MergeResult> {
  const res: MergeResult = { workouts: 0, sets: 0, meals: 0, programs: 0, other: 0 }
  await db.transaction('rw', TABLE_LIST.map(t => db.table(t)), async () => {
    const exMap = new Map<number, number>(), foodMap = new Map<number, number>()
    const haveEx = new Map((await db.exercises.toArray()).map(e => [e.name.trim().toLowerCase(), e.id!]))
    for (const e of b.data.exercises as unknown as Exercise[]) {
      const key = e.name.trim().toLowerCase()
      let id = haveEx.get(key)
      if (id === undefined) { const { id: _i, ...rest } = e; id = await db.exercises.add(rest as Exercise); haveEx.set(key, id) }
      exMap.set(e.id!, id)
    }
    const haveFood = new Map((await db.foods.toArray()).map(f => [f.name.trim().toLowerCase(), f.id!]))
    for (const f of b.data.foods as { id: number; name: string }[]) {
      const key = f.name.trim().toLowerCase()
      let id = haveFood.get(key)
      if (id === undefined) { const { id: _i, ...rest } = f; id = await db.foods.add(rest as never); haveFood.set(key, id) }
      foodMap.set(f.id, id)
    }
    const progNames = new Set((await db.programs.toArray()).map(p => p.name.trim().toLowerCase()))
    for (const p of b.data.programs as unknown as { id: number; name: string; archived: boolean; days: { name: string; exercises: { exerciseId?: number; muscle?: string }[] }[] }[]) {
      if (progNames.has(p.name.trim().toLowerCase())) continue
      const days = p.days.map(d => ({ ...d, exercises: d.exercises
        // slots with no movement chosen yet are kept as they are
        .filter(x => x.exerciseId === undefined ? !!x.muscle : exMap.has(x.exerciseId))
        .map(x => (x.exerciseId === undefined ? x : { ...x, exerciseId: exMap.get(x.exerciseId)! })) }))
      const { id: _i, ...rest } = p
      await db.programs.add({ ...rest, days } as never); res.programs++
    }
    const haveW = new Set((await db.workouts.toArray()).map(w => `${w.date}|${w.dayName ?? ''}`))
    const setsBy = new Map<number, SetLog[]>()
    for (const s of b.data.sets as unknown as SetLog[]) setsBy.set(s.workoutId, [...(setsBy.get(s.workoutId) ?? []), s])
    for (const w of b.data.workouts as unknown as { id: number; date: string; dayName?: string }[]) {
      if (haveW.has(`${w.date}|${w.dayName ?? ''}`)) continue
      const id = await db.workouts.add({ date: w.date, dayName: w.dayName }); res.workouts++
      const rows = (setsBy.get(w.id) ?? []).filter(s => exMap.has(s.exerciseId)).map(({ id: _i, ...s }) => ({ ...s, workoutId: id, exerciseId: exMap.get(s.exerciseId)! }))
      await db.sets.bulkAdd(rows); res.sets += rows.length
    }
    const haveM = new Set((await db.meals.toArray()).map(m => `${m.date}|${m.meal}|${m.name}|${m.servings}|${m.kcal}`))
    for (const m of b.data.meals as unknown as { id: number; date: string; meal: string; name: string; servings: number; kcal: number; foodId?: number }[]) {
      if (haveM.has(`${m.date}|${m.meal}|${m.name}|${m.servings}|${m.kcal}`)) continue
      const { id: _i, ...rest } = m
      await db.meals.add({ ...rest, foodId: m.foodId === undefined ? undefined : foodMap.get(m.foodId) } as never); res.meals++
    }
    // water has no unique key, so identical entries on the same day are matched one-for-one
    const left = new Map<string, number>()
    for (const w of await db.water.toArray()) left.set(`${w.date}|${w.ml}`, (left.get(`${w.date}|${w.ml}`) ?? 0) + 1)
    for (const w of b.data.water as unknown as { date: string; ml: number }[]) {
      const k = `${w.date}|${w.ml}`, n = left.get(k) ?? 0
      if (n > 0) left.set(k, n - 1); else { await db.water.add({ date: w.date, ml: w.ml }); res.other++ }
    }
    for (const t of ['sleep', 'weights', 'measurements'] as const) {
      const have = new Set((await db.table(t).toArray()).map(r => r.date))
      for (const r of b.data[t] as { id?: number; date: string }[]) if (!have.has(r.date)) { const { id: _i, ...rest } = r; await db.table(t).add(rest); res.other++ }
    }
  })
  return res
}

/* ---------------- Strong (CSV) ---------------- */

/** Minimal CSV reader: quoted fields, doubled quotes, CRLF. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = []; let row: string[] = [], f = '', q = false
  const s = text.replace(/^\uFEFF/, '')
  for (let i = 0; i < s.length; i++) {
    const c = s[i]
    if (q) { if (c === '"') { if (s[i + 1] === '"') { f += '"'; i++ } else q = false } else f += c }
    else if (c === '"') q = true
    else if (c === ',') { row.push(f); f = '' }
    else if (c === '\n' || c === '\r') { if (c === '\r' && s[i + 1] === '\n') i++; row.push(f); f = ''; if (row.some(x => x !== '')) rows.push(row); row = [] }
    else f += c
  }
  if (f !== '' || row.length) { row.push(f); if (row.some(x => x !== '')) rows.push(row) }
  return rows
}

const GUESS: [RegExp, string][] = [
  [/wrist/i, 'Forearms'], [/hammer|reverse curl|reverse ez/i, 'Brachialis'], [/external rotation|internal rotation|rotator|cuban/i, 'Rotator cuff'],
  [/serratus|scap/i, 'Serratus'], [/oblique|woodchop|pallof|side bend/i, 'Obliques'], [/adduct/i, 'Adductors'], [/abduct/i, 'Abductors'],
  [/tibialis|tib raise/i, 'Tibialis'], [/neck/i, 'Neck'], [/back extension|hyperextension|good morning/i, 'Lower back'], [/knee raise|hip flexion/i, 'Hip flexors'],
  [/bench|chest|fly|push[- ]?up|pec/i, 'Chest'], [/pull[- ]?up|chin|pulldown|lat /i, 'Lats'], [/row/i, 'Mid-back'], [/shrug/i, 'Traps'],
  [/deadlift|romanian|rdl|hamstring|leg curl/i, 'Hamstrings'], [/squat|leg press|leg extension|lunge/i, 'Quads'], [/hip thrust|glute/i, 'Glutes'],
  [/calf/i, 'Calves'], [/curl/i, 'Biceps'], [/tricep|pushdown|skull|dip|extension/i, 'Triceps'], [/lateral|side raise/i, 'Side delts'],
  [/rear|reverse fly|face pull/i, 'Rear delts'], [/overhead|shoulder press|military/i, 'Front delts'], [/crunch|sit[- ]?up|plank|leg raise|ab /i, 'Abs'],
]
const guessMuscle = (n: string) => GUESS.find(([r]) => r.test(n))?.[1] ?? 'Other'

export interface StrongResult { workouts: number; sets: number; newExercises: number; skipped: number }

/** Imports a Strong app CSV export. Weights are read in the unit you choose; unmatched exercises are added as custom ones. */
export async function importStrong(text: string, unit: Unit): Promise<StrongResult | { error: string }> {
  const rows = parseCsv(text)
  if (rows.length < 2) return { error: 'That file has no rows.' }
  const head = rows[0].map(h => h.trim().toLowerCase())
  const col = (n: string) => head.indexOf(n)
  const [cDate, cName, cEx, cW, cR, cRpe] = ['date', 'workout name', 'exercise name', 'weight', 'reps', 'rpe'].map(col)
  if ([cDate, cEx, cW, cR].some(i => i < 0)) return { error: "This doesn't look like a Strong export (it needs Date, Exercise Name, Weight and Reps columns)." }

  const res: StrongResult = { workouts: 0, sets: 0, newExercises: 0, skipped: 0 }
  const by = new Map<string, { date: string; name: string; sets: { ex: string; w: number; r: number; rpe?: number }[] }>()
  for (const r of rows.slice(1)) {
    const when = new Date(r[cDate].replace(' ', 'T'))
    const reps = Number(r[cR]), w = Number(r[cW] || 0)
    if (Number.isNaN(when.getTime()) || !r[cEx] || !(reps > 0) || Number.isNaN(w)) { res.skipped++; continue }
    const key = `${when.toISOString()}|${cName >= 0 ? r[cName] : ''}`
    const g = by.get(key) ?? { date: when.toISOString(), name: cName >= 0 ? r[cName] : 'Workout', sets: [] }
    g.sets.push({ ex: r[cEx].trim(), w, r: reps, rpe: cRpe >= 0 && r[cRpe] ? Number(r[cRpe]) : undefined }); by.set(key, g)
  }
  await db.transaction('rw', db.workouts, db.sets, db.exercises, async () => {
    const lib = new Map((await db.exercises.toArray()).map(e => [e.name.trim().toLowerCase(), e.id!]))
    const have = new Set((await db.workouts.toArray()).map(w => `${w.date}|${w.dayName ?? ''}`))
    const resolve = async (name: string) => {
      const keys = [name, name.replace(/\s*\(.*?\)\s*/g, ' ').trim()].map(x => x.toLowerCase())
      for (const k of keys) if (lib.has(k)) return lib.get(k)!
      const clean = name.replace(/\s*\(.*?\)\s*/g, ' ').trim() || name
      const id = await db.exercises.add({ name: clean, muscle: guessMuscle(name), equipment: /barbell/i.test(name) ? 'Barbell' : /dumbbell/i.test(name) ? 'Dumbbell' : /cable/i.test(name) ? 'Cable' : /machine/i.test(name) ? 'Machine' : 'Other', compound: /bench|squat|deadlift|row|press|pull[- ]?up/i.test(name), custom: true })
      lib.set(clean.toLowerCase(), id); lib.set(name.toLowerCase(), id); res.newExercises++
      return id
    }
    for (const g of [...by.values()].sort((a, b) => a.date.localeCompare(b.date))) {
      if (have.has(`${g.date}|${g.name}`)) { res.skipped += g.sets.length; continue }
      const workoutId = await db.workouts.add({ date: g.date, dayName: g.name })
      const sets: Omit<SetLog, 'id'>[] = []
      for (const s of g.sets) sets.push({ workoutId, exerciseId: await resolve(s.ex), weightKg: unit === 'lb' ? s.w * LB : s.w, reps: s.r, type: 'work', ...(s.rpe ? { rpe: s.rpe } : {}) })
      await db.sets.bulkAdd(sets as SetLog[]); res.workouts++; res.sets += sets.length
    }
  })
  return res
}
