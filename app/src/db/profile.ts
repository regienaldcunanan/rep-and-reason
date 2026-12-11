import { db, type Profile } from './db'

export const CALORIE_FLOOR = 1500
const ACTIVITY = { Sedentary: 1.2, Light: 1.375, Moderate: 1.55, 'Very active': 1.725 } as const
const GOAL_ADJ = { 'Build muscle': 1.1, 'Lose fat': 0.8, Maintain: 1, Strength: 1.05 } as const

/** Starting values so the app has targets on day one. All editable in Profile. */
export const DEFAULT_PROFILE: Profile = {
  id: 1, age: 30, heightCm: 175, weightKg: 80, sex: 'male', activity: 'Moderate',
  experience: 'Intermediate', goal: 'Build muscle', autoCalories: true, calorieTarget: 2700, units: 'lb', hideCalories: false, waterGoalMl: 2500, weeklyTarget: 3,
}

/** Mifflin-St Jeor BMR x activity, adjusted for goal and weekly check-ins, never below the floor. Rounded to 50. */
export function estimateCalories(p: Profile): number {
  const w = p.weightKg ?? 80, h = p.heightCm ?? 175, a = p.age ?? 30
  const bmr = 10 * w + 6.25 * h - 5 * a + (p.sex === 'male' ? 5 : -161)
  const kcal = bmr * ACTIVITY[p.activity] * GOAL_ADJ[p.goal] + (p.calorieAdjust ?? 0)
  return Math.max(CALORIE_FLOOR, Math.round(kcal / 50) * 50)
}

/** Protein by bodyweight (higher when cutting), fat 25% of calories, carbs the remainder. */
export function macroTargets(p: Profile) {
  const w = p.weightKg ?? 80
  const protein = Math.round(w * (p.goal === 'Lose fat' ? 2.2 : 1.8))
  const fat = Math.round((p.calorieTarget * 0.25) / 9)
  const carbs = Math.max(0, Math.round((p.calorieTarget - protein * 4 - fat * 9) / 4))
  return { protein, carbs, fat }
}

export async function getProfile(): Promise<Profile> {
  let p = { ...DEFAULT_PROFILE, ...(await db.profile.get(1)) }
  if (p.autoCalories) p = { ...p, calorieTarget: estimateCalories(p) }
  localStorage.setItem('fitness.unit', p.units)
  return p
}

export async function saveProfile(p: Profile) {
  await db.profile.put(p)
  localStorage.setItem('fitness.unit', p.units) // Gym reads units synchronously
}
