# Master Reference: What the App Is For

This is the purpose check for the whole build. Before and after any feature work, confirm it serves one of the five things below. If it doesn't, stop and ask the user before building it.

**Audience:** experienced lifters who already know how to train. A personal assistant that spots patterns, not a beginner coach.
**Platform:** personal fitness app, local-first, works offline, on phone or computer.
**Look and flow:** must match `design/prototype.html` (see `design/DESIGN_REFERENCE.md`): the original warm sage, clay and blue palette of the prototype (light, dark and auto themes), laid out in a minimal Apple-style: flat surfaces, large titles, hairline separators, pill buttons, frosted bottom bar.

## 1. Run your workouts
- Loads today's workout from the active split (e.g. Pull day).
- Each exercise shows last session's weight and reps. Log weight, reps and set type (working, drop, failure; warm-ups were removed at the user's request) in a few taps.
- Rest timer between sets.
- After each exercise, a cue: Ready to increase, Hold, or Plateau.

## 2. Track your progress
- PR board and estimated 1RM charts per lift.
- Weekly hard sets per muscle group, to show what's undertrained.
- Plateau detection, with suggestions such as a deload or a variation swap.

## 3. Manage your program
- Ready-made splits: PPL, Upper/Lower, Full Body, Bro, Arnold.
- Copy and edit any template, or build one from scratch.
- Swap any movement for another that hits the same muscle.

## 4. Track what you do outside the gym
- Food by meal: calories, macros, micronutrients.
- Water logging.
- Sleep and how you feel.

## 5. Connect the dots
- Calorie and macro targets set from stats and goal.
- One short insight at a time, always with the reason ("Why: ...").
- Links training, food and sleep. A stalled lift is checked against calories and sleep.

## Guardrails
- Two taps to log anything common. Defaults first, customization second.
- Rings, bars and trends over tables. Only the prototype palette (sage, clay, blue, warm neutrals; light, dark or auto), no other hues, no gradients or glows, minimal screens, one primary action each.
- Suggestions are few, dismissible and explained. No noise.
- Everything stays on the device and works offline.
- Out of scope unless the user adds it: beginner coaching, social features, accounts and cloud sync, wearables, barcode scanning (see Phase 3 in the original spec).

## Build check (run at the end of each feature)
1. Which of the five things does this serve?
2. Does it match the prototype's look and navigation?
3. Is it logged in two taps or fewer, where it's a common action?
4. Did anything get added that isn't on this list? If so, flag it to the user.

## Scope additions (built on the user's instruction to "build everything that supports the main purpose")
Each one serves one of the five things above. Flagged here so the scope stays honest.
- **Training depth (1, 2, 3):** RIR or RPE after a set (user picks the scale, or off), rest timer can be turned off, logging a workout afterwards for a past date (for training without the phone), added muscles start with no movement until one is chosen, secondary-muscle credit (half a set) in weekly hard sets, deload weeks that pause plateau checks and cues, per-exercise defaults, editable built-in exercises, a deeper muscle list (rotator cuff, brachialis, forearms, serratus, obliques, hip flexors, adductors, abductors, tibialis, neck) with matching built-in exercises, one-side-at-a-time exercises with left and right reps, notes per exercise in a program and per exercise in a logged workout, drag-to-reorder exercises in the program editor, editable workout history.
- **Outside the gym (4):** edit past days (food, water, sleep), recipes, a larger starter food list, optional online food lookup, custom water sizes, 7-day trend charts, body measurements.
- **Connect the dots (5):** an "undertrained muscle" insight from Thursday on, plus the weekly calorie check-in, backup reminder and weekly review.
- **Setup and safety:** first-run onboarding, merge restore, Strong CSV import, installable PNG icons.

**The one exception to "everything stays on the device":** Nutrition has an opt-in "Search online" button that queries Open Food Facts. It only sends the words typed, only when tapped, and the result is saved locally. Nothing else in the app uses the network.

Still out of scope: barcode scanning, progress photos, accounts or cloud sync, wearables, social features, beginner coaching.
