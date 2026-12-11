import Dexie, { type Table } from 'dexie'

// Core data objects from the spec. Fields are the minimum for v1 and will grow per feature.
export type SetType = 'work' | 'warmup' | 'drop' | 'failure'
export type Goal = 'Build muscle' | 'Lose fat' | 'Maintain' | 'Strength'
export interface Profile {
  id: 1
  age?: number; heightCm?: number; weightKg?: number
  sex: 'male' | 'female'
  activity: 'Sedentary' | 'Light' | 'Moderate' | 'Very active'
  experience: 'Beginner' | 'Intermediate' | 'Advanced'
  goal: Goal
  autoCalories: boolean // true = calorieTarget follows the estimate; false = user override
  calorieTarget: number
  units: 'lb' | 'kg'
  hideCalories: boolean
  waterGoalMl: number
  weeklyTarget: number // training sessions per week, used for the weekly streak
  calorieAdjust?: number // kcal added to the estimate by weekly check-ins (only while autoCalories is on)
  lastCheckin?: string // ISO time of the last check-in, applied or declined
  checkins?: Checkin[] // most recent first, capped
  deloadWeeks?: string[] // Monday (YYYY-MM-DD) of weeks marked as deloads; plateau checks skip them
  waterPresets?: number[] // quick-add sizes in ml
  onboarded?: boolean
}
/** One weekly check-in: the trend as % of bodyweight per week, and what you chose. */
export interface Checkin { date: string; ratePct: number; delta: number; applied: boolean }
export interface Program { id?: number; name: string; archived: boolean; days: ProgramDay[] }
/** A muscle slot in a program day. exerciseId is unset until a movement is chosen. */
export interface Slot { exerciseId?: number; muscle?: string; sets: number; repLo: number; repHi: number; restSec: number; warmup?: boolean } // warmup: no longer used, kept so older saved programs still load
export interface ProgramDay { name: string; exercises: Slot[] }
export interface Exercise {
  id?: number; name: string; muscle: string; equipment: string; compound: boolean; custom: boolean
  secondary?: string[] // muscles that get half credit toward weekly hard sets
  defaults?: { sets: number; repLo: number; repHi: number; restSec: number } // used when added to a program or workout
  unilateral?: boolean // one side at a time: sets log left and right reps. Unset = guessed from the name
}
export interface WorkoutLog { id?: number; date: string; programId?: number; dayName?: string }
export interface SetLog { id?: number; workoutId: number; exerciseId: number; weightKg: number; reps: number; type: SetType; rpe?: number; rir?: number; note?: string
  repsL?: number; repsR?: number // one-side-at-a-time sets; reps is then the weaker side, so progression waits for both
}
/** Per-serving values. micros are percent of daily value (mg, fe, ca, k, b12, d). */
export interface Food {
  id?: number; name: string; serving?: string
  kcal: number; p: number; c: number; f: number; fiber?: number; sugar?: number
  micros?: Record<string, number>; favorite?: boolean; custom?: boolean
  recipe?: { items: { name: string; servings: number }[]; servings: number } // set when built from ingredients
  source?: string // e.g. Open Food Facts
}
/** Per-serving values plus a servings multiplier, so the amount can be adjusted after logging. */
export interface MealEntry {
  id?: number; date: string; meal: 'b' | 'l' | 'd' | 's'; foodId?: number; name: string; serving?: string; servings: number
  kcal: number; p: number; c: number; f: number; fiber?: number; sugar?: number; micros?: Record<string, number>
}
export interface WaterLog { id?: number; date: string; ml: number }
/** One entry per wake-up day (date = the morning). quality, soreness and energy are 1-5 and optional. */
export interface SleepLog { id?: number; date: string; bed: string; wake: string; quality?: number; soreness?: number; energy?: number }

/** One weigh-in per day (date = local day). Weight is always stored in kg. */
export interface WeightLog { id?: number; date: string; kg: number }

/** Body measurements in cm. Every field is optional so you can log just one. */
export interface Measurement { id?: number; date: string; waist?: number; chest?: number; arms?: number; thighs?: number; hips?: number }

class FitnessDB extends Dexie {
  profile!: Table<Profile, number>
  programs!: Table<Program, number>
  exercises!: Table<Exercise, number>
  workouts!: Table<WorkoutLog, number>
  sets!: Table<SetLog, number>
  foods!: Table<Food, number>
  meals!: Table<MealEntry, number>
  water!: Table<WaterLog, number>
  sleep!: Table<SleepLog, number>
  weights!: Table<WeightLog, number>
  measurements!: Table<Measurement, number>
  constructor() {
    super('fitness')
    this.version(1).stores({
      profile: 'id',
      programs: '++id, archived',
      exercises: '++id, muscle, custom',
      workouts: '++id, date',
      sets: '++id, workoutId, exerciseId',
      foods: '++id, name',
      meals: '++id, date',
      water: '++id, date',
      sleep: '++id, date',
    })
    // v2 adds bodyweight. Existing data is untouched.
    this.version(2).stores({ weights: '++id, date' })
    // v3 adds body measurements.
    this.version(3).stores({ measurements: '++id, date' })
  }
}
export const db = new FitnessDB()
