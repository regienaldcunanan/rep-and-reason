import { db, type Exercise, type Program } from './db'
import { STARTER_FOODS } from './foods'
import { EXTRA_FOODS } from './foods2'

// [name, muscle, equipment, compound]
const EX: [string, string, string, boolean][] = [
  ['Incline dumbbell press', 'Chest', 'Dumbbell', true], ['Flat bench press', 'Chest', 'Barbell', true], ['Cable fly', 'Chest', 'Cable', false],
  ['Lat pulldown', 'Lats', 'Cable', true], ['Pull-up', 'Lats', 'Bodyweight', true], ['Straight-arm pulldown', 'Lats', 'Cable', false],
  ['Seated cable row', 'Mid-back', 'Cable', true], ['Chest-supported row', 'Mid-back', 'Machine', true], ['One-arm dumbbell row', 'Mid-back', 'Dumbbell', true],
  ['Shrugs', 'Traps', 'Dumbbell', false], ['Face pulls', 'Traps', 'Cable', false],
  ['Hammer curls', 'Biceps', 'Dumbbell', false], ['Incline curls', 'Biceps', 'Dumbbell', false], ['Cable curls', 'Biceps', 'Cable', false],
  ['Rope pushdowns', 'Triceps', 'Cable', false], ['Skull crushers', 'Triceps', 'Barbell', false], ['Overhead extension', 'Triceps', 'Cable', false],
  ['Lateral raises', 'Side delts', 'Dumbbell', false], ['Cable lateral raise', 'Side delts', 'Cable', false],
  ['Reverse pec deck', 'Rear delts', 'Machine', false], ['Rear-delt fly', 'Rear delts', 'Dumbbell', false],
  ['Overhead press', 'Front delts', 'Barbell', true], ['Machine shoulder press', 'Front delts', 'Machine', true],
  ['Back squat', 'Quads', 'Barbell', true], ['Leg press', 'Quads', 'Machine', true], ['Hack squat', 'Quads', 'Machine', true],
  ['Romanian deadlift', 'Hamstrings', 'Barbell', true], ['Lying leg curl', 'Hamstrings', 'Machine', false],
  ['Hip thrust', 'Glutes', 'Barbell', true], ['Walking lunges', 'Glutes', 'Dumbbell', true],
  ['Standing calf raise', 'Calves', 'Machine', false], ['Seated calf raise', 'Calves', 'Machine', false],
  ['Cable crunches', 'Abs', 'Cable', false], ['Hanging leg raise', 'Abs', 'Bodyweight', false],
]

// Added later: muscles the first list lacked, plus common staples. [name, muscle, equipment, compound, one side at a time]
const EX2: [string, string, string, boolean, boolean?][] = [
  // chest and serratus
  ['Incline barbell press', 'Chest', 'Barbell', true], ['Pec deck', 'Chest', 'Machine', false], ['Push-up', 'Chest', 'Bodyweight', true], ['Chest dip', 'Chest', 'Bodyweight', true],
  ['Cable serratus punch', 'Serratus', 'Cable', false, true], ['Scap push-up', 'Serratus', 'Bodyweight', false],
  // back
  ['Barbell row', 'Mid-back', 'Barbell', true], ['T-bar row', 'Mid-back', 'Machine', true], ['Chin-up', 'Lats', 'Bodyweight', true], ['Single-arm cable pulldown', 'Lats', 'Cable', false, true],
  ['Barbell shrug', 'Traps', 'Barbell', false], ['Deadlift', 'Lower back', 'Barbell', true], ['Back extension', 'Lower back', 'Bodyweight', false], ['Good morning', 'Lower back', 'Barbell', true],
  // shoulders and rotator cuff
  ['Front raise', 'Front delts', 'Dumbbell', false], ['Dumbbell shoulder press', 'Front delts', 'Dumbbell', true], ['Machine lateral raise', 'Side delts', 'Machine', false],
  ['Cable rear-delt fly', 'Rear delts', 'Cable', false],
  ['Cable external rotation', 'Rotator cuff', 'Cable', false, true], ['Side-lying external rotation', 'Rotator cuff', 'Dumbbell', false, true],
  ['Cable internal rotation', 'Rotator cuff', 'Cable', false, true], ['Cuban press', 'Rotator cuff', 'Dumbbell', false],
  // arms
  ['Barbell curl', 'Biceps', 'Barbell', false], ['Preacher curl', 'Biceps', 'EZ bar', false], ['Concentration curl', 'Biceps', 'Dumbbell', false, true],
  ['Cross-body hammer curl', 'Brachialis', 'Dumbbell', false], ['Rope hammer curl', 'Brachialis', 'Cable', false], ['Reverse EZ-bar curl', 'Brachialis', 'EZ bar', false],
  ['Close-grip bench press', 'Triceps', 'Barbell', true], ['Triceps dip', 'Triceps', 'Bodyweight', true], ['Single-arm cable pushdown', 'Triceps', 'Cable', false, true],
  ['Wrist curl', 'Forearms', 'Dumbbell', false], ['Reverse wrist curl', 'Forearms', 'Dumbbell', false], ['Behind-the-back wrist curl', 'Forearms', 'Barbell', false],
  // core
  ['Ab wheel rollout', 'Abs', 'Other', false], ['Decline sit-up', 'Abs', 'Bodyweight', false],
  ['Pallof press', 'Obliques', 'Cable', false, true], ['Cable woodchop', 'Obliques', 'Cable', false, true], ['Dumbbell side bend', 'Obliques', 'Dumbbell', false, true],
  ['Hanging knee raise', 'Hip flexors', 'Bodyweight', false], ['Cable hip flexion', 'Hip flexors', 'Cable', false, true],
  // legs
  ['Front squat', 'Quads', 'Barbell', true], ['Leg extension', 'Quads', 'Machine', false], ['Bulgarian split squat', 'Quads', 'Dumbbell', true, true],
  ['Seated leg curl', 'Hamstrings', 'Machine', false], ['Nordic curl', 'Hamstrings', 'Bodyweight', false],
  ['Cable glute kickback', 'Glutes', 'Cable', false, true], ['Hip adduction machine', 'Adductors', 'Machine', false], ['Cable hip adduction', 'Adductors', 'Cable', false, true],
  ['Hip abduction machine', 'Abductors', 'Machine', false], ['Cable hip abduction', 'Abductors', 'Cable', false, true],
  ['Leg press calf raise', 'Calves', 'Machine', false], ['Tibialis raise', 'Tibialis', 'Bodyweight', false],
  // neck
  ['Plate neck flexion', 'Neck', 'Other', false], ['Plate neck extension', 'Neck', 'Other', false],
]
const EX2_KEY = 'fitness.exercisesV2'

// day name -> [exercise name, sets, repLo, repHi, restSec]
const PPL: Record<string, [string, number, number, number, number][]> = {
  Push: [['Incline dumbbell press', 3, 8, 12, 120], ['Overhead press', 3, 8, 12, 120], ['Lateral raises', 3, 12, 15, 60], ['Rope pushdowns', 3, 10, 15, 60]],
  Pull: [['Lat pulldown', 3, 8, 12, 90], ['Seated cable row', 3, 8, 12, 90], ['Reverse pec deck', 3, 12, 15, 60], ['Hammer curls', 3, 8, 12, 60]],
  Legs: [['Back squat', 3, 6, 10, 150], ['Romanian deadlift', 3, 8, 12, 120], ['Leg press', 3, 10, 15, 90], ['Standing calf raise', 3, 10, 15, 60]],
}

/** First run: fill the exercise library and a default Push / Pull / Legs program. */
export async function ensureSeed() {
  if ((await db.exercises.count()) === 0) {
    await db.exercises.bulkAdd(EX.map(([name, muscle, equipment, compound]): Exercise => ({ name, muscle, equipment, compound, custom: false })))
  }
  // one-time top-up of the larger exercise list for installs created before it existed (never duplicates a name)
  if (!localStorage.getItem(EX2_KEY)) {
    const have = new Set((await db.exercises.toArray()).map(e => e.name.trim().toLowerCase()))
    await db.exercises.bulkAdd(EX2.filter(([n]) => !have.has(n.toLowerCase()))
      .map(([name, muscle, equipment, compound, uni]): Exercise => ({ name, muscle, equipment, compound, custom: false, ...(uni ? { unilateral: true } : {}) })))
    localStorage.setItem(EX2_KEY, '1')
  }
  if ((await db.foods.count()) === 0) await db.foods.bulkAdd(STARTER_FOODS)
  // one-time top-up of the larger food list for installs created before it existed (never duplicates a name)
  if (!localStorage.getItem('fitness.foodsV2')) {
    const have = new Set((await db.foods.toArray()).map(f => f.name.toLowerCase()))
    await db.foods.bulkAdd(EXTRA_FOODS.filter(f => !have.has(f.name.toLowerCase())))
    localStorage.setItem('fitness.foodsV2', '1')
  }
  if ((await db.programs.count()) === 0) {
    const byName = new Map((await db.exercises.toArray()).map(e => [e.name, e.id!]))
    const prog: Program = {
      name: 'Push / Pull / Legs', archived: false,
      days: Object.entries(PPL).map(([name, list]) => ({
        name,
        exercises: list.map(([n, sets, repLo, repHi, restSec]) => ({ exerciseId: byName.get(n)!, sets, repLo, repHi, restSec })),
      })),
    }
    await db.programs.add(prog)
  }
}
