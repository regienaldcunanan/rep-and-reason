import type { Food } from './db'

// Starter library. Values are approximate per-serving figures (USDA-style) and can be refined or replaced.
// [name, serving, kcal, protein, carbs, fat, fiber, sugar, Mg%, Fe%, Ca%, K%, B12%, D%] (% = share of daily value)
const F: [string, string, number, number, number, number, number, number, number, number, number, number, number, number][] = [
  ['Egg', '1 large', 72, 6.3, 0.4, 4.8, 0, 0.2, 1, 5, 3, 2, 21, 5],
  ['Oats, dry', '1/2 cup (40 g)', 150, 5, 27, 3, 4, 1, 14, 8, 2, 4, 0, 0],
  ['Banana', '1 medium', 105, 1.3, 27, 0.4, 3.1, 14, 8, 2, 1, 9, 0, 0],
  ['Chicken breast, cooked', '150 g', 248, 46, 0, 5.4, 0, 0, 10, 6, 1, 11, 17, 1],
  ['White rice, cooked', '1 cup', 205, 4.3, 45, 0.4, 0.6, 0, 5, 10, 1, 1, 0, 0],
  ['Salmon, cooked', '150 g', 310, 33, 0, 19, 0, 0, 10, 5, 2, 16, 200, 70],
  ['Potato, baked', '1 medium', 161, 4.3, 37, 0.2, 3.8, 1.5, 12, 10, 2, 26, 0, 0],
  ['Sweet potato, baked', '1 medium', 103, 2.3, 24, 0.2, 3.8, 7, 7, 4, 4, 11, 0, 0],
  ['Greek yogurt, plain nonfat', '170 g', 100, 17, 6, 0.7, 0, 6, 4, 0, 15, 7, 20, 0],
  ['Cottage cheese, low-fat', '1 cup', 183, 24, 10, 5, 0, 8, 3, 1, 15, 4, 30, 0],
  ['Whey protein shake', '1 scoop (30 g)', 120, 24, 3, 1.5, 0, 2, 3, 2, 10, 5, 0, 0],
  ['Whole milk', '1 cup', 149, 8, 12, 8, 0, 12, 6, 0, 21, 7, 46, 15],
  ['Almonds', '28 g', 164, 6, 6, 14, 3.5, 1.2, 18, 6, 6, 4, 0, 0],
  ['Pumpkin seeds', '28 g', 158, 8.6, 3, 14, 1.7, 0.4, 37, 14, 1, 6, 0, 0],
  ['Peanut butter', '2 tbsp', 190, 7, 7, 16, 2, 3, 12, 3, 1, 4, 0, 0],
  ['Spinach, raw', '100 g', 23, 2.9, 3.6, 0.4, 2.2, 0.4, 19, 15, 8, 12, 0, 0],
  ['Broccoli, cooked', '1 cup', 55, 3.7, 11, 0.6, 5, 2, 8, 6, 5, 10, 0, 0],
  ['Avocado', '1/2 fruit', 160, 2, 9, 15, 6.7, 0.7, 7, 3, 1, 10, 0, 0],
  ['Apple', '1 medium', 95, 0.5, 25, 0.3, 4.4, 19, 2, 1, 1, 4, 0, 0],
  ['Blueberries', '1/2 cup', 42, 0.5, 11, 0.2, 1.8, 7, 2, 1, 0, 2, 0, 0],
  ['Black beans, cooked', '1/2 cup', 114, 7.6, 20, 0.5, 7.5, 0.3, 14, 10, 2, 6, 0, 0],
  ['Pasta, cooked', '1 cup', 220, 8, 43, 1.3, 2.5, 0.8, 6, 10, 1, 2, 0, 0],
  ['Whole wheat bread', '1 slice', 70, 3.5, 12, 1, 1.9, 1.5, 6, 5, 3, 2, 0, 0],
  ['Lean ground beef, cooked', '150 g', 300, 39, 0, 15, 0, 0, 8, 25, 2, 11, 150, 1],
  ['Tuna, canned in water', '1 can (142 g)', 150, 33, 0, 1, 0, 0, 8, 8, 1, 7, 110, 4],
  ['Cheddar cheese', '28 g', 113, 7, 0.4, 9, 0, 0.1, 2, 1, 15, 0, 4, 0],
  ['Olive oil', '1 tbsp', 119, 0, 0, 13.5, 0, 0, 0, 1, 0, 0, 0, 0],
  ['Dark chocolate', '28 g', 170, 2, 13, 12, 3, 7, 16, 19, 2, 5, 0, 0],
]

export const STARTER_FOODS: Food[] = F.map(([name, serving, kcal, p, c, f, fiber, sugar, mg, fe, ca, k, b12, d]) => ({
  name, serving, kcal, p, c, f, fiber, sugar, micros: { mg, fe, ca, k, b12, d },
}))
