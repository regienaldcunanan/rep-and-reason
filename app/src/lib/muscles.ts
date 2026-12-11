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
  'Face pulls': ['Rear delts', 'Rotator cuff'], 'Skull crushers': [], 'Reverse pec deck': ['Traps'],
  'Hammer curls': ['Brachialis', 'Forearms'],
  'Incline barbell press': ['Front delts', 'Triceps'], 'Push-up': ['Triceps', 'Front delts', 'Serratus'], 'Chest dip': ['Triceps', 'Front delts'],
  'Barbell row': ['Lats', 'Biceps', 'Rear delts'], 'T-bar row': ['Lats', 'Biceps', 'Rear delts'], 'Chin-up': ['Biceps', 'Mid-back'],
  'Deadlift': ['Glutes', 'Hamstrings', 'Traps', 'Forearms'], 'Back extension': ['Glutes', 'Hamstrings'], 'Good morning': ['Hamstrings', 'Glutes'],
  'Dumbbell shoulder press': ['Triceps', 'Side delts'], 'Cuban press': ['Rear delts'],
  'Cross-body hammer curl': ['Biceps', 'Forearms'], 'Rope hammer curl': ['Biceps', 'Forearms'], 'Reverse EZ-bar curl': ['Forearms', 'Biceps'],
  'Close-grip bench press': ['Chest', 'Front delts'], 'Triceps dip': ['Chest', 'Front delts'],
  'Ab wheel rollout': ['Lats'], 'Pallof press': ['Abs'], 'Cable woodchop': ['Abs'], 'Hanging knee raise': ['Abs'], 'Hanging leg raise': ['Hip flexors'],
  'Front squat': ['Glutes'], 'Bulgarian split squat': ['Glutes', 'Adductors'], 'Nordic curl': [], 'Leg press calf raise': [],
}
export const secondaryOf = (e: Pick<Exercise, 'name' | 'secondary'>) => e.secondary ?? SECONDARY[e.name] ?? []
