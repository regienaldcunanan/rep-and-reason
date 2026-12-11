import { db, type Exercise } from '../db/db'

/** Muscles grouped by body region. Order here is the order every picker shows. */
export const MUSCLE_GROUPS: [string, string[]][] = [
  ['Chest', ['Chest', 'Serratus']],
  ['Back', ['Lats', 'Mid-back', 'Traps', 'Lower back']],
  ['Shoulders', ['Front delts', 'Side delts', 'Rear delts', 'Rotator cuff']],
  ['Arms', ['Biceps', 'Brachialis', 'Triceps', 'Forearms']],
  ['Core', ['Abs', 'Obliques', 'Hip flexors']],
  ['Legs', ['Quads', 'Hamstrings', 'Glutes', 'Adductors', 'Abductors', 'Calves', 'Tibialis']],
  ['Other', ['Neck', 'Other']],
]
export const MUSCLES = MUSCLE_GROUPS.flatMap(([, m]) => m)
/** Group any list of muscles by region; names not in the table (e.g. from an import) go under Other. */
export function groupMuscles(list: string[]): [string, string[]][] {
  const have = new Set(list)
  const extra = list.filter(m => !MUSCLES.includes(m))
  return MUSCLE_GROUPS
    .map(([g, ms]): [string, string[]] => [g, [...ms.filter(m => have.has(m)), ...(g === 'Other' ? extra : [])]])
    .filter(([, ms]) => ms.length > 0)
}
export const EQUIPMENT = ['Barbell', 'EZ bar', 'Dumbbell', 'Cable', 'Machine', 'Smith machine', 'Bodyweight', 'Kettlebell', 'Band', 'Other']

export type ExerciseInput = Pick<Exercise, 'name' | 'muscle' | 'equipment' | 'compound'> & Partial<Pick<Exercise, 'secondary' | 'defaults' | 'unilateral'>>

/** Names that usually mean one side at a time. Only a guess: the exercise's own setting wins. */
const ONE_SIDE = /single|one[- ]?(arm|leg|hand)|unilateral|bulgarian|concentration/i
export const looksUnilateral = (name: string) => ONE_SIDE.test(name)
export const isUnilateral = (e: Pick<Exercise, 'name' | 'unilateral'>) => e.unilateral ?? looksUnilateral(e.name)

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
