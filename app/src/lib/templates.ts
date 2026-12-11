import type { Exercise, Program, ProgramDay } from '../db/db'

/** Template library. Days list muscle groups; each muscle gets its default movement from the exercise library. */
export interface Template { name: string; days: Record<string, string[]> }
export const TEMPLATES: Template[] = [
  { name: 'Push / Pull / Legs', days: {
    Push: ['Chest', 'Front delts', 'Side delts', 'Triceps'],
    Pull: ['Lats', 'Mid-back', 'Rear delts', 'Biceps', 'Traps'],
    Legs: ['Quads', 'Hamstrings', 'Glutes', 'Calves'] } },
  { name: 'Upper / Lower', days: {
    Upper: ['Chest', 'Lats', 'Mid-back', 'Front delts', 'Biceps', 'Triceps'],
    Lower: ['Quads', 'Hamstrings', 'Glutes', 'Calves', 'Abs'] } },
  { name: 'Full body', days: {
    'Day A': ['Quads', 'Chest', 'Lats', 'Abs'],
    'Day B': ['Hamstrings', 'Front delts', 'Mid-back', 'Biceps'] } },
  { name: 'Bro split', days: {
    Chest: ['Chest', 'Triceps'], Back: ['Lats', 'Mid-back', 'Traps'],
    Shoulders: ['Front delts', 'Side delts', 'Rear delts'], Arms: ['Biceps', 'Triceps'],
    Legs: ['Quads', 'Hamstrings', 'Calves'] } },
  { name: 'Arnold split', days: {
    'Chest and back': ['Chest', 'Lats', 'Mid-back'],
    'Shoulders and arms': ['Front delts', 'Side delts', 'Biceps', 'Triceps'],
    Legs: ['Quads', 'Hamstrings', 'Calves'] } },
]

/** Defaults: compounds 3 x 8-12 with 2 min rest, isolation 3 x 10-15 with 1 min rest. */
export function defaultSlot(ex: Exercise) {
  if (ex.defaults) return { exerciseId: ex.id!, ...ex.defaults }
  return ex.compound
    ? { exerciseId: ex.id!, sets: 3, repLo: 8, repHi: 12, restSec: 120 }
    : { exerciseId: ex.id!, sets: 3, repLo: 10, repHi: 15, restSec: 60 }
}

/** The default movement for a muscle is the first library entry for it. */
export const defaultFor = (muscle: string, lib: Exercise[]) => lib.find(e => e.muscle === muscle)

export function buildFromTemplate(t: Template, lib: Exercise[]): Program {
  const days: ProgramDay[] = Object.entries(t.days).map(([name, muscles]) => ({
    name,
    exercises: muscles.flatMap(m => { const e = defaultFor(m, lib); return e ? [defaultSlot(e)] : [] }),
  }))
  return { name: t.name, archived: false, days }
}
