import { useState } from 'react'

const paths: Record<string, string> = {
  compass: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Zm4-14-2.5 5.5L8 16l2.5-5.5L16 8Z',
  discover: 'm12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5L12 3Z',
  sparkle: 'M9.5 3 12 9l6 2.5-6 2.5-2.5 6L7 14l-6-2.5L7 9l2.5-6ZM19 2v6m-3-3h6m-2 11v5m-2.5-2.5h5',
  pin: 'M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z M12 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
  route: 'M6 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm12 12a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM6 9v5a4 4 0 0 0 4 4h5m3-7V7a4 4 0 0 0-4-4h-2',
  map: 'm3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3V6Zm6-3v15m6-12v15',
  book: 'M4 19V5a2 2 0 0 1 2-2h14v18H6a2 2 0 1 1 0-4h14M8 7h8m-8 4h6',
  user: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m8-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z',
  chevron: 'm9 18 6-6-6-6', down: 'm6 9 6 6 6-6', arrow: 'M3 12h17m-6-6 6 6-6 6', back:'M21 12H4m6-6-6 6 6 6',
  bookmark: 'M6 4h12v17l-6-4-6 4V4Z', star: 'm12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9L12 3Z',
  leaf: 'M20 4c-13-1-17 5-15 11s14 6 15-11ZM4 21l10-10',
  coffee: 'M4 8h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V8Zm13 1h2a2 2 0 0 1 0 4h-2M3 21h18M8 3v2m5-2v2',
  camera: 'M3 7h4l2-3h6l2 3h4v13H3V7Zm9 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
  palette: 'M12 3a9 9 0 1 0 0 18h1a2 2 0 0 0 1.5-3.3 1.7 1.7 0 0 1 1.3-2.7H18a3 3 0 0 0 3-3 9 9 0 0 0-9-9ZM7 12h.01M9 7h.01m5 0h.01m3 4h.01',
  mountain: 'm2 19 7-12 4 6 3-4 6 10H2Z', flame:'M12 22c-5 0-8-3-8-7 0-3 2-5 4-7 0 3 1 4 2 4 2-3 2-6 1-10 5 3 9 8 9 13 0 4-3 7-8 7Z',
  bag: 'M5 8h14l2 13H3L5 8Zm4 2V6a3 3 0 0 1 6 0v4', sort:'M4 7h16M7 12h10m-7 5h4',
  clock: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Zm0-15v5l3 2',
  navigation: 'm3 11 18-8-8 18-2-8-8-2Z', plus:'M12 5v14M5 12h14', minus:'M5 12h14',
  target:'M12 19a7 7 0 1 0 0-14 7 7 0 0 0 0 14Zm0-17v3m0 14v3M2 12h3m14 0h3m-7 0h.01',
  expand:'M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6',
  check:'m5 12 4 4L19 6', x:'m6 6 12 12M18 6 6 18', shuffle:'M3 6h3c5 0 7 12 12 12h3m-4-4 4 4-4 4M3 18h3c2 0 3-2 4-4m3-4c2-3 3-4 5-4h3m-4-4 4 4-4 4',
  share:'M12 16V3m-4 4 4-4 4 4M5 11v10h14V11', dots:'M5 12h.01m7 0h.01m7 0h.01', list:'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
  pause:'M9 5H6v14h3zm9 0h-3v14h3z', play:'m8 5 12 7-12 7V5Z',
  trophy:'M7 3h10v6a5 5 0 0 1-10 0V3Zm0 2H3v3a4 4 0 0 0 4 4m10-7h4v3a4 4 0 0 1-4 4m-5 2v6m-4 1h8',
}

export function Icon({ name, size = 19, filled = false }: { name: string; size?: number; filled?: boolean }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><path d={paths[name] || paths.discover} /></svg>
}

export type Place = {
  id: number;
  name: string;
  category: string;
  area: string;
  km: number;
  cost: number | null;
  duration: number;
  rating: string;
  reviews: string;
  hours: string;
  point: [number, number];
  desc: string;
  activity: string;
  access: string;
  lat: number;
  lon: number;
  website?: string;
  phone?: string;
  imageUrl?: string;
  sourceUrl: string;
}

export let places: Place[] = [];

export function setLivePlaces(next: Place[]) {
  places.splice(0, places.length, ...next);
}

export const place = (id: number): Place => {
  const found = places.find((item) => item.id === id);
  if (!found) throw new Error(`Place ${id} is not in the current live-place result.`);
  return found;
};

export const presets: Array<{ name: string; ids: number[]; label: string }> = [];

export const categories = [
  { name: 'Food', icon: 'coffee', tone: 'bg-[#fff1e5] text-[#9b4821]' }, { name: 'Art & Culture', icon: 'palette', tone: 'bg-[#f2eafe] text-[#6940a2]' },
  { name: 'Nature', icon: 'leaf', tone: 'bg-[#e5f3e9] text-[#236844]' }, { name: 'Photography', icon: 'camera', tone: 'bg-[#e8f0fe] text-[#174ea6]' },
  { name: 'Hidden Gems', icon: 'discover', tone: 'bg-[#fff4d9] text-[#8b590d]' }, { name: 'Shopping', icon: 'bag', tone: 'bg-[#fcecf4] text-[#924169]' }, { name: 'Adventure', icon: 'mountain', tone: 'bg-[#e5f3f4] text-[#25616c]' },
]
export const moods = [{ name: 'Slow & calm', icon: 'leaf', cat: 'Nature' }, { name: 'A little adventure', icon: 'mountain', cat: 'Adventure' }, { name: 'Creative', icon: 'palette', cat: 'Art & Culture' }, { name: 'Foodie', icon: 'coffee', cat: 'Food' }, { name: 'Surprise me', icon: 'shuffle', cat: 'Hidden Gems' }]
export const matchesCategory = (p: Place, cat: string) => p.category === cat
export const money = (cost: number | null) => cost === null ? 'Price not listed' : cost === 0 ? 'Free (listed)' : `₹${cost.toLocaleString('en-IN')}`
export const time = (mins: number) => mins >= 60 ? `${Math.floor(mins / 60)}h${mins % 60 ? ` ${mins % 60}m` : ''}` : `${mins} min`
export const presets = [{ name: 'The Green & Bean Loop', ids: [1, 2, 3], label: 'A little green, a good brew, and art in the city.' }, { name: 'The Creative Quarter', ids: [5, 3, 6], label: 'Heritage façades, street art and stacked bookshelves.' }, { name: 'A Slow Bengaluru Morning', ids: [1, 4], label: 'Leafy paths and a quiet moment by the water.' }]

export function Photo({ id, className = '', alt = '' }: { id?: number; className?: string; alt?: string }) {
  const [failed, fail] = useState(false)
  const imageUrl = id ? places.find((item) => item.id === id)?.imageUrl : undefined
  if (!imageUrl || failed) {
    return <div role={alt ? 'img' : undefined} aria-label={alt || undefined} className={`${className} grid place-items-center bg-[#e8eee9] text-brand`}><Icon name="pin" size={31} /></div>
  }
  return <img className={`${className} object-cover`} onError={() => fail(true)} alt={alt} src={imageUrl} />
}

type MapPoint = { lat: number; lon: number };
const DEFAULT_MAP_CENTER = { lat: 12.976, lon: 77.606 };
const tileX = (lon: number, zoom: number) => ((lon + 180) / 360) * 2 ** zoom;
const tileY = (lat: number, zoom: number) => {
  const rad = (lat * Math.PI) / 180;
  return ((1 - Math.asinh(Math.tan(rad)) / Math.PI) / 2) * 2 ** zoom;
};
const worldPoint = (lat: number, lon: number, zoom: number): [number, number] => [
  tileX(lon, zoom) * 256,
  tileY(lat, zoom) * 256,
];

export function TrailMap({
  ids,
  selected,
  onSelect,
  roomy = false,
  scenic = false,
  live = false,
  startPoint,
  center = DEFAULT_MAP_CENTER,
  routeCoordinates = [],
}: {
  ids: number[];
  selected?: number;
  onSelect: (n: number) => void;
  roomy?: boolean;
  scenic?: boolean;
  live?: boolean;
  startPoint?: number[];
  center?: MapPoint;
  routeCoordinates?: Array<[number, number]>;
}) {
  const [zoom, setZoom] = useState(14);
  const [tileErrors, setTileErrors] = useState(0);
  const [baseX, baseY] = worldPoint(center.lat, center.lon, zoom);
  const centerTileX = Math.floor(baseX / 256);
  const centerTileY = Math.floor(baseY / 256);
  const tiles = [];
  for (let x = centerTileX - 1; x <= centerTileX + 1; x += 1) {
    for (let y = centerTileY - 1; y <= centerTileY + 1; y += 1) {
      if (y < 0 || y >= 2 ** zoom) continue;
      const wrappedX = ((x % 2 ** zoom) + 2 ** zoom) % 2 ** zoom;
      tiles.push({
        key: `${zoom}-${wrappedX}-${y}`,
        x: (x * 256 - baseX),
        y: (y * 256 - baseY),
        url: `https://tile.openstreetmap.org/${zoom}/${wrappedX}/${y}.png`,
      });
    }
  }
  const project = (lat: number, lon: number): [number, number] => {
    const [x, y] = worldPoint(lat, lon, zoom);
    return [x - baseX, y - baseY];
  };
  const pathPoints = routeCoordinates.map(([lon, lat]) => project(lat, lon));
  const routePath = pathPoints.map(([x, y], index) => `${index ? 'L' : 'M'} ${x + 300} ${y + 205}`).join(' ');

  return <div className={`relative isolate overflow-hidden bg-[#e9eee9] ${roomy ? 'h-[390px] sm:h-[485px]' : 'h-[277px]'}`} aria-label="OpenStreetMap view with live place locations">
    <div className="absolute inset-0 overflow-hidden">
      {tiles.map((tile) => <img
        key={tile.key}
        src={tile.url}
        alt=""
        draggable={false}
        onError={() => setTileErrors((count) => count + 1)}
        className="pointer-events-none absolute max-w-none"
        style={{ width: 256, height: 256, left: `calc(50% + ${tile.x}px)`, top: `calc(50% + ${tile.y}px)` }}
      />)}
      {routePath && <svg aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 h-[410px] w-[600px] -translate-x-1/2 -translate-y-1/2 overflow-visible" viewBox="0 0 600 410">
        <path d={routePath} fill="none" stroke="white" strokeWidth="10" strokeLinejoin="round" strokeLinecap="round" />
        <path d={routePath} fill="none" stroke={scenic ? '#236844' : '#3673d5'} strokeWidth="5" strokeLinejoin="round" strokeLinecap="round" />
      </svg>}
      <span title={live ? "Last known location" : "Selected starting point"} className="absolute left-1/2 top-1/2 z-10 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white bg-[#3673d5] ring-[5px] ring-[#8bb4ec]/65" />
      {ids.map((id, index) => {
        const p = places.find((item) => item.id === id);
        if (!p) return null;
        const [x, y] = project(p.lat, p.lon);
        return <button
          key={id}
          type="button"
          aria-label={`Stop ${index + 1}: ${p.name}`}
          aria-pressed={selected === id}
          onClick={() => onSelect(id)}
          style={{ left: `calc(50% + ${x}px)`, top: `calc(50% + ${y}px)` }}
          className="absolute z-20 grid size-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full"
        ><span className={`grid size-7 place-items-center rounded-full border-2 border-white text-sm font-bold text-white shadow ${selected === id ? 'bg-[#172b51] ring-3 ring-blue-200' : 'bg-brand'}`}>{index + 1}</span></button>
      })}
      {tileErrors > 0 && <div className="absolute left-2 top-2 rounded-lg bg-white/95 px-2 py-1 text-xs text-muted">Some map tiles could not load.</div>}
    </div>
    <div className="absolute right-3 top-3 z-30 flex flex-col overflow-hidden rounded-xl border border-line bg-white shadow-sm">
      <button aria-label="Zoom in" className="grid size-11 place-items-center hover:bg-wash disabled:text-muted" disabled={zoom >= 18} onClick={() => { setZoom((value) => Math.min(18, value + 1)); setTileErrors(0) }}><Icon name="plus" size={17}/></button>
      <button aria-label="Zoom out" className="grid size-11 place-items-center border-t border-line hover:bg-wash disabled:text-muted" disabled={zoom <= 12} onClick={() => { setZoom((value) => Math.max(12, value - 1)); setTileErrors(0) }}><Icon name="minus" size={17}/></button>
      <button aria-label="Reset map zoom" className="grid size-11 place-items-center border-t border-line hover:bg-wash" onClick={() => { setZoom(14); setTileErrors(0) }}><Icon name="target" size={17}/></button>
    </div>
    <div className="absolute bottom-2 left-2 z-30 rounded bg-white/95 px-2 py-1 text-xs font-medium text-muted">
      © <a className="underline" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a>
      {' · '}<a className="underline" href="https://www.openstreetmap.org/fixthemap" target="_blank" rel="noreferrer">Fix map</a>
    </div>
  </div>
}
