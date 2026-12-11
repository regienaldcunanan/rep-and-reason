import type { Program } from '../db/db'

export const ACTIVE_KEY = 'fitness.activeProgram'
export const DAY_KEY = 'fitness.dayIdx'

/** The chosen active program if it still exists and isn't archived, else the first live program. */
export function resolveActive(programs: Program[]): Program | null {
  const live = programs.filter(p => !p.archived)
  const id = Number(localStorage.getItem(ACTIVE_KEY))
  return live.find(p => p.id === id) ?? live[0] ?? null
}

export function setActiveProgram(id: number) {
  localStorage.setItem(ACTIVE_KEY, String(id))
  localStorage.setItem(DAY_KEY, '0') // start the new program from its first day
}
