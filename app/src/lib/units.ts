export type Unit = 'lb' | 'kg'
export const LB = 0.45359237
export const getUnit = (): Unit => (localStorage.getItem('fitness.unit') === 'kg' ? 'kg' : 'lb')
export const toDisplay = (kg: number, u: Unit) => (u === 'lb' ? kg / LB : kg)
/** Weights are stored in kg; display rounds to the nearest 0.5 in the chosen unit. */
export const fmtWeight = (kg: number, u: Unit) => String(Math.round(toDisplay(kg, u) * 2) / 2)
export const stepKg = (u: Unit) => (u === 'lb' ? 5 * LB : 2.5)
export const stepLabel = (u: Unit) => (u === 'lb' ? '5 lb' : '2.5 kg')
