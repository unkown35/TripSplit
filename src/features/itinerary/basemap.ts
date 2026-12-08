import type { RasterSourceSpecification, RequestParameters } from 'maplibre-gl'

const osmHost = 'https://tile.openstreetmap.org'
const osmAttribution = '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>'

export function basemap(apiKey?: string): RasterSourceSpecification {
  return {
    type: 'raster',
    tileSize: 256,
    maxzoom: 19,
    tiles: [apiKey
      ? 'https://maps.geoapify.com/v1/tile/osm-carto/{z}/{x}/{y}.png?apiKey='+encodeURIComponent(apiKey)
      : osmHost+'/{z}/{x}/{y}.png'],
    attribution: apiKey ? '<a href="https://www.geoapify.com/">Geoapify</a> · '+osmAttribution : osmAttribution,
  }
}

export function mapRequest(url: string): RequestParameters {
  return url.startsWith(osmHost+'/') ? { url, referrerPolicy: 'origin', credentials: 'same-origin' } : { url }
}
