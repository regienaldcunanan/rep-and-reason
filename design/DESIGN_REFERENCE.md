# Design Reference (source of truth: `design/prototype.html`)

The real app must match the prototype's look, navigation and UI. When in doubt, open the prototype. Do not restyle.

## Shell and navigation
- Mobile-first single column: `#app` max-width 440px, centered, padding 22px 16px 110px. Safe-area insets respected.
- Fixed bottom nav, 3 tabs: **Home, Training, Health**. Active tab = accent icon and label.
- Profile is not a tab: a 36px sage-tint avatar circle sits top right of every page. Tapping it pushes the current page left and slides the Profile panel in from the right (full screen, covers the nav); its back chevron slides it out. Reduced-motion users get no animation.
- Training has a segmented control: **Workout / Programs / Progress**. Health has: **Nutrition / Water / Sleep**.
- Floating rest-timer bar (dark pill above nav, 90 s countdown, Skip) shows only on Training > Workout after a set is checked, unless turned off in Profile > Preferences > Rest timer.
- Nothing sits in the top-right corner of a page (the profile avatar lives there): header button rows are left-aligned.
- Toast: dark pill above nav, 1.8 s.

## Visual language (prototype palette, Apple-style minimalism; supersedes the earlier navy/cyan restyle)
- PALETTE RULE: only the colors of design/prototype.html. No other hue, no gradients, no glows, no drop shadows (the only shadow is the thumb of switches and the selected segment).
- Themes: light, dark and auto (follows the device). Profile > Preferences > Theme switches it and the choice is saved (`fitness.theme`).
- Light: bg #E9E6DF, surface #F5F3EE, line #D9D4C9, ink #2B3330, muted #69716B, inset #E0DBCF, accent sage #66806F (text on accent #fff), sage #8DA392 (light #DCE5DE, text #43604D), clay #B39583 (light #EEE4DC, text #7F5B47), blue #8499A6 (light #DDE5EA, text #4A6475).
- Dark: bg #1B201E, surface #252B28, line #363E3A, ink #E6E3DB, muted #9BA49D, inset #181C1B, accent #8FA895 (on #18201B), sage #7F9885 (light #303B34, text #B4C9BA), clay #B39583 (light #3B322C, text #D8B9A5), blue #8EA5B3 (light #2E3940, text #A8BECB).
- Meaning: sage = progress and Ready to increase; blue = water and Hold; clay = attention (Plateau, low nutrient, insights). Attention is a warm tint, never red.
- Font: Figtree (bundled), 16px base. h1 34px/700 with tight tracking (large title); h2 is a small uppercase muted section label; small 13px muted.
- Minimal rules: generous 20px page padding, 20px card radius, flat borderless cards, hairline (.5px) list separators, one primary action per screen, pill-shaped buttons (solid accent for primary, tinted sand for secondary), chips and segmented control with soft fills, iOS-style 51x31 switch, 6px solid bars, rings with 8px round-cap stroke.
- Navigation: frosted-glass bottom bar (blur plus translucent surface, hairline top), 3 tabs with line icons above 10.5px labels. Active tab = accent color, no underline or glow. No logo on Home.
- Insight card: clay tint fill, no border.

## Screens
- **Home:** "Today" large title with the date under it; workout card (exercise count, progress bar, Start/Continue); calorie ring + P/C/F bars; Water and Last night tiles side by side; one insight card (dismissible, with "Why:" line); weekly consistency dots.
- **Training > Workout:** per-exercise card with goal rep range and a "Last time" line (sets already start at last time's weight and reps, so there is no "Same as last" button). Set rows: set-type dropdown pill (Work/Drop/Failure; no warm-ups, native select with a small chevron), weight stepper, reps stepper, round check button. One-side exercises (L / R pill at the top right of the card, remembered per exercise, guessed from names like "single-arm") show two stacked reps steppers, L and R; the weaker side drives the cue. The card shows the program's note and last session's note under "Last time". Under the sets, a "− 3 sets +" stepper adds or removes the last set, and an "Add note" pill opens a note field for this session (saved with the workout, shown in history and as "Last note" next time) (no Swap button in the live workout). After a working set is checked, one effort row on a single line under it: RIR 0-4+ or RPE 6-10 in half steps (Profile > Preferences > Effort per set: RIR / RPE / Off). Start screen has a "Trained without your phone?" card: date (default today) + Log button opens the same logger with sets prefilled from last time and already checked, no rest timer, "Save workout". After all sets done, a cue pill: Ready to increase (sage) / Hold (blue) / Plateau (clay) plus an explanation. "Add or swap an exercise" ghost button at the bottom.
- **Training > Programs:** the list shows only the Exercise library row, your programs and one solid "New program" button (archived below, collapsed; each archived program has Restore and Delete, and Delete asks to confirm inline). Exercise library: "‹ Programs" alone on the top row, then the title with a compact solid "New exercise" button to its right. "New program" opens its own page (‹ Programs back): template cards (PPL, Upper/Lower, Full body, Bro, Arnold), selected has accent border; day chips; preview of muscle > movement with sets/reps/rest; "Start from scratch" (ghost) and "Use <template>" (primary), both open the editor. In the editor: a reorderable list (six-dot grip on the left: drag from the grip, or press and hold the row; other rows slide aside; the lifted row gets a 1.5px accent outline, no shadow; arrow keys on the grip for keyboard). Each row shows muscle > movement, the sets/reps/rest line and a one-line note preview, with a right chevron that turns down when the row is open (no Swap, Edit, Move up or Move down buttons). Open row: movement chips, steppers, a Note field, Remove; "Add a muscle group" adds the muscle with no movement ("No movement chosen" + Choose), and the workout skips it until one is picked.
- **Training > Progress:** e1RM line chart, personal records list (best set + e1RM), hard sets per muscle with a shaded 10-20 target band (clay bar when under 10).
- **Health > Nutrition:** ring + macros; "Day complete" switch (insights wait for it); meal cards (Breakfast/Lunch/Dinner/Snacks) with kcal, per-item Remove, Add reveals Recents chips and Quick add; micronutrient bars as % of target (clay when under 60%).
- **Health > Water:** big blue ring, Cup 250 ml / Bottle 500 ml buttons, Undo last cup.
- **Health > Sleep:** bedtime/wake time inputs, computed total, 1-5 quality dots, 7-day column chart with average.
- **Profile (panel from the avatar):** a menu list (pattern from `design/menu-sample.png`, in the prototype palette): each row has a 48px tinted icon tile (sage/clay/blue/sand), title, one-line muted summary and a chevron; tapping drills into a page with an accent back chevron and a large title. Sections: Body stats, Goal and targets, Weekly check-in, Preferences, Your data. Contents: body stats list, goal chips (Build muscle/Lose fat/Maintain/Strength), calorie stepper (floor 1,500) with disclaimer, units lb/kg, theme light/auto/dark, "Hide calorie numbers" switch.

## Behaviors to preserve
- Weight steps 5 lb or about 2.5 kg (5.5116 lb internally, displayed rounded to 0.5 kg). Unit toggle converts display only.
- Cue rule: all sets done and every set >= top of range = Ready to increase; stall >= 3 sessions = Plateau; otherwise Hold (double progression).
- Insight priority: short sleep + pull day, then low protein (only if day marked complete), then low magnesium. Max one insight card, dismissible, always explains why.
- Hide-calories mode swaps numbers for "On track" and hides kcal everywhere.
- Muscle table includes legs, mid-back and glutes/hamstrings/calves (the original doc lacked them), plus serratus, rotator cuff, brachialis, forearms, obliques, hip flexors, adductors, abductors, tibialis and neck. Muscles are grouped by region (Chest, Back, Shoulders, Arms, Core, Legs, Other) in every picker: dropdowns use optgroups, chip lists show small region labels.
- Exercise library filters are three dropdown pills in one row (muscle, equipment, type) with a "Clear filters" link when any is set, not chip rows.
- Copy tone: plain, calm, no exclamation marks, explains "Why".

## Prototype is a mock, not the spec for data
Hardcoded sample data (Pull day, foods, PRs, volumes, "3 of 5 sessions") is placeholder. Real data comes from the data model; the look and flow come from this file.
