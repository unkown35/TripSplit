export type Coordinates = { latitude: number; longitude: number }
export type Place = Coordinates & { label: string }

const configuredKey = (import.meta.env.VITE_GEOAPIFY_API_KEY as string | undefined)?.trim()
export const geoapifyKey = configuredKey && /^[a-z\d_-]{16,128}$/i.test(configuredKey) && !configuredKey.startsWith('your-')
  ? configuredKey : undefined
const cache = new Map<string, Place[]>()

export function validCoordinates(latitude: unknown, longitude: unknown) {
  return typeof latitude === 'number' && typeof longitude === 'number'
    && Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180
}

export async function lookupPlaces(text: string, key: string, signal: AbortSignal): Promise<Place[]> {
  const lookup = text.trim().replace(/\s+/g, ' ')
  const cacheKey = key+'\n'+lookup.toLowerCase()
  const cached = cache.get(cacheKey)
  if (cached) return cached
  const params = new URLSearchParams({ text: lookup, format: 'json', limit: '5', apiKey: key })
  const response = await fetch('https://api.geoapify.com/v1/geocode/autocomplete?' + params, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]), credentials: 'omit',
  })
  if (!response.ok) throw new Error('Place suggestions are unavailable.')
  const { results } = await response.json() as { results?: { formatted?: unknown; lat?: unknown; lon?: unknown }[] }
  const places = new Map<string, Place>()
  for (const item of results ?? []) {
    if (typeof item.formatted !== 'string' || !item.formatted.trim() || item.formatted.length > 180
      || /\p{Cc}/u.test(item.formatted) || !validCoordinates(item.lat, item.lon)) continue
    const place = { label: item.formatted, latitude: item.lat as number, longitude: item.lon as number }
    places.set(JSON.stringify(place), place)
  }
  const matches = [...places.values()].slice(0,5)
  if (cache.size >= 32) cache.delete(cache.keys().next().value!)
  cache.set(cacheKey, matches)
  return matches
}
