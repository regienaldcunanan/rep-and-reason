import type { Exercise } from '../db/db'

/** Secondary muscles worked by each built-in exercise. They earn half a set toward weekly hard sets. */
export const SECONDARY_CREDIT = 0.5
const SECONDARY: Record<string, string[]> = {
  'Incline dumbbell press': ['Front delts', 'Triceps'], 'Flat bench press': ['Triceps', 'Front delts'],
  'Lat pulldown': ['Biceps', 'Mid-back'], 'Pull-up': ['Biceps', 'Mid-back'],
  'Seated cable row': ['Lats', 'Biceps', 'Rear delts'], 'Chest-supported row': ['Lats', 'Biceps', 'Rear delts'], 'One-arm dumbbell row': ['Lats', 'Biceps', 'Rear delts'],
  'Overhead press': ['Triceps', 'Side delts'], 'Machine shoulder press': ['Triceps', 'Side delts'],
  'Back squat': ['Glutes', 'Hamstrings', 'Lower back'], 'Leg press': ['Glutes'], 'Hack squat': ['Glutes'],
  'Romanian deadlift': ['Glutes', 'Lower back'], 'Hip thrust': ['Hamstrings'], 'Walking lunges': ['Quads', 'Hamstrings'],
  'Face pulls': ['Rear delts'], 'Skull crushers': [], 'Reverse pec deck': ['Traps'],
}
export const secondaryOf = (e: Pick<Exercise, 'name' | 'secondary'>) => e.secondary ?? SECONDARY[e.name] ?? []
