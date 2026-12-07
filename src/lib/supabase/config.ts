export function readSupabaseConfig(url: string | undefined, key: string | undefined) {
  if (!url || !key || !/^sb_publishable_[\w-]{16,}$/.test(key)) return null

  try {
    const endpoint = new URL(url)
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(endpoint.hostname)
    const secureProtocol = endpoint.protocol === 'https:' || (local && endpoint.protocol === 'http:')
    if (!secureProtocol || endpoint.username || endpoint.password || endpoint.pathname !== '/' ||
      endpoint.search || endpoint.hash) return null

    return { url: endpoint.origin, key }
  } catch {
    return null
  }
}
