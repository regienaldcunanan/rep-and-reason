import type { MealEntry } from '../db/db'

export const MEALS: [MealEntry['meal'], string][] = [['b', 'Breakfast'], ['l', 'Lunch'], ['d', 'Dinner'], ['s', 'Snacks']]
export const MICROS: [string, string][] = [['mg', 'Magnesium'], ['fe', 'Iron'], ['ca', 'Calcium'], ['k', 'Potassium'], ['b12', 'Vitamin B12'], ['d', 'Vitamin D']]
export const SUGGEST: Record<string, string> = {
  mg: 'Pumpkin seeds or spinach', fe: 'Lean beef or spinach', ca: 'Greek yogurt or milk',
  k: 'A banana or a baked potato', b12: 'Salmon or eggs', d: 'Salmon or fortified milk',
}

export const yesterdayKey = () => { const d = new Date(); d.setDate(d.getDate() - 1); return d }

/** Day totals. An entry's stored values are per serving, so each is scaled by its servings. */
export function totals(entries: MealEntry[]) {
  const t = { kcal: 0, p: 0, c: 0, f: 0, fiber: 0, sugar: 0, micros: {} as Record<string, number> }
  for (const e of entries) {
    const n = e.servings
    t.kcal += e.kcal * n; t.p += e.p * n; t.c += e.c * n; t.f += e.f * n
    t.fiber += (e.fiber ?? 0) * n; t.sugar += (e.sugar ?? 0) * n
    for (const [k, v] of Object.entries(e.micros ?? {})) t.micros[k] = (t.micros[k] ?? 0) + v * n
  }
  return t
}
