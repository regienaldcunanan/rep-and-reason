export type Theme = 'light' | 'auto' | 'dark'
const KEY = 'fitness.theme'

export const getTheme = (): Theme => {
  const t = localStorage.getItem(KEY)
  return t === 'light' || t === 'dark' ? t : 'auto'
}

/** 'auto' follows the device; light and dark force the prototype's matching palette. */
export function applyTheme(t: Theme) {
  if (t === 'auto') { delete document.documentElement.dataset.theme; localStorage.removeItem(KEY) }
  else { document.documentElement.dataset.theme = t; localStorage.setItem(KEY, t) }
}
