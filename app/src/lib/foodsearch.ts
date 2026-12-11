import type { Food } from '../db/db'

/**
 * Optional online lookup in Open Food Facts. Only the words you typed are sent. Everything returned is per 100 g.
 * It's a community database, so values vary in quality; the result is saved as a normal food you can use offline.
 */
export async function searchOnline(query: string, signal?: AbortSignal): Promise<Food[]> {
  if (!navigator.onLine) throw new Error("You're offline. Online search needs a connection.")
  const url = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(query)}&search_simple=1&action=process&json=1&page_size=12&fields=product_name,brands,nutriments`
  const res = await fetch(url, { signal })
  if (!res.ok) throw new Error('The food database did not answer. Try again in a moment.')
  const json = await res.json() as { products?: { product_name?: string; brands?: string; nutriments?: Record<string, number | string> }[] }
  const n = (o: Record<string, number | string>, k: string) => Math.round((Number(o[k]) || 0) * 10) / 10
  return (json.products ?? []).flatMap(p => {
    const o = p.nutriments, name = p.product_name?.trim()
    if (!o || !name) return []
    const kcal = Math.round(Number(o['energy-kcal_100g']) || 0)
    if (kcal <= 0) return []
    const brand = p.brands?.split(',')[0]?.trim()
    return [{
      name: brand ? `${name} (${brand})` : name, serving: '100 g', kcal,
      p: n(o, 'proteins_100g'), c: n(o, 'carbohydrates_100g'), f: n(o, 'fat_100g'),
      fiber: n(o, 'fiber_100g'), sugar: n(o, 'sugars_100g'), custom: true, source: 'Open Food Facts',
    } satisfies Food]
  })
}
