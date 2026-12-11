import { db, type Exercise } from '../db/db'

export const MUSCLES = ['Chest', 'Lats', 'Mid-back', 'Traps', 'Lower back', 'Biceps', 'Triceps', 'Forearms',
  'Front delts', 'Side delts', 'Rear delts', 'Quads', 'Hamstrings', 'Glutes', 'Calves', 'Abs', 'Other']
export const EQUIPMENT = ['Barbell', 'Dumbbell', 'Cable', 'Machine', 'Bodyweight', 'Kettlebell', 'Band', 'Other']

export type ExerciseInput = Pick<Exercise, 'name' | 'muscle' | 'equipment' | 'compound'> & Partial<Pick<Exercise, 'secondary' | 'defaults'>>

export async function addExercise(x: ExerciseInput): Promise<Exercise> {
  const row = { ...x, name: x.name.trim(), custom: true }
  return { ...row, id: await db.exercises.add(row) }
}
export const saveExercise = (e: Exercise) => db.exercises.put({ ...e, name: e.name.trim() })

export const nameTaken = (name: string, list: Exercise[], selfId?: number) =>
  list.some(e => e.id !== selfId && e.name.trim().toLowerCase() === name.trim().toLowerCase())

/** An exercise that's in a program or has logged sets can't be deleted without breaking history. */
export async function inUse(id: number) {
  const progs = await db.programs.toArray()
  return progs.some(p => p.days.some(d => d.exercises.some(x => x.exerciseId === id))) || (await db.sets.where('exerciseId').equals(id).count()) > 0
}
