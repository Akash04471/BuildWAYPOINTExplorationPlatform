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

export const places = [
  { id: 1, name: 'Cubbon Park', category: 'Nature', area: 'Central Bengaluru', km: 1.2, cost: 0, duration: 35, rating: '4.7', reviews: '2,480', hours: '6:00 AM – 6:00 PM', point: [174, 245], desc: 'A green escape in the heart of the city, with shaded avenues, sprawling lawns and quiet corners beneath old rain trees.', activity: 'Take the shaded loop and photograph the tree canopy.', access: 'Main paved paths are generally step-free; some garden paths are uneven.' },
  { id: 2, name: 'Third Wave Coffee', category: 'Food', area: 'Church Street', km: 1.8, cost: 250, duration: 30, rating: '4.5', reviews: '860', hours: '8:00 AM – 11:00 PM', point: [311, 227], desc: 'A relaxed Church Street café to pause for a pour-over, browse your photos or watch the city pass by.', activity: 'Try a single-origin coffee and choose a window seat.', access: 'Ask staff about step-free entry and seating before visiting.' },
  { id: 3, name: 'Church Street Art Walk', category: 'Art & Culture', area: 'Church Street', km: 2.1, cost: 0, duration: 35, rating: '4.6', reviews: '620', hours: 'Outdoor area · daylight recommended', point: [359, 198], desc: 'An open-air collection of murals, typography and painted shopfronts along one of Bengaluru’s busiest cultural streets.', activity: 'Pick a colour and see how many murals feature it.', access: 'Public pavement has occasional kerbs and narrow sections.' },
  { id: 4, name: 'Ulsoor Lake', category: 'Photography', area: 'Ulsoor', km: 3.1, cost: 0, duration: 40, rating: '4.4', reviews: '730', hours: '6:00 AM – 7:00 PM', point: [495, 118], desc: 'A lakeside pause with reflective water, flowering trees and changing views of the city skyline.', activity: 'Find a reflection and frame a lakeside photograph.', access: 'Some paths may be uneven; seating is available along parts of the route.' },
  { id: 5, name: 'Government Museum', category: 'Art & Culture', area: 'Kasturba Road', km: 1.5, cost: 80, duration: 45, rating: '4.4', reviews: '540', hours: '10:00 AM – 5:00 PM', point: [236, 276], desc: 'A striking red heritage building whose galleries bring local art and archaeology together.', activity: 'Look for an architectural detail that repeats across the façade.', access: 'Some galleries may involve stairs; confirm access at the entrance.' },
  { id: 6, name: 'Blossom Book House', category: 'Hidden Gems', area: 'Church Street', km: 2.3, cost: 0, duration: 30, rating: '4.8', reviews: '1,120', hours: '10:30 AM – 8:30 PM', point: [391, 251], desc: 'A much-loved independent bookshop with floor-to-ceiling shelves for leisurely, unexpected finds.', activity: 'Judge a book by its cover and read its first page.', access: 'Aisles can be narrow and upper floors require stairs.' },
]
export type Place = (typeof places)[number]
export const place = (id: number) => places.find(p => p.id === id) || places[0]
export const categories = [
  { name: 'Food', icon: 'coffee', tone: 'bg-[#fff1e5] text-[#9b4821]' }, { name: 'Art & Culture', icon: 'palette', tone: 'bg-[#f2eafe] text-[#6940a2]' },
  { name: 'Nature', icon: 'leaf', tone: 'bg-[#e5f3e9] text-[#236844]' }, { name: 'Photography', icon: 'camera', tone: 'bg-[#e8f0fe] text-[#174ea6]' },
  { name: 'Hidden Gems', icon: 'discover', tone: 'bg-[#fff4d9] text-[#8b590d]' }, { name: 'Shopping', icon: 'bag', tone: 'bg-[#fcecf4] text-[#924169]' }, { name: 'Adventure', icon: 'mountain', tone: 'bg-[#e5f3f4] text-[#25616c]' },
]
export const moods = [{ name: 'Slow & calm', icon: 'leaf', cat: 'Nature' }, { name: 'A little adventure', icon: 'mountain', cat: 'Adventure' }, { name: 'Creative', icon: 'palette', cat: 'Art & Culture' }, { name: 'Foodie', icon: 'coffee', cat: 'Food' }, { name: 'Surprise me', icon: 'shuffle', cat: 'Hidden Gems' }]
export const matchesCategory = (p: Place, cat: string) => p.category === cat || (cat === 'Shopping' && p.id === 6) || (cat === 'Adventure' && [3, 4].includes(p.id))
export const money = (cost: number) => cost ? `₹${cost.toLocaleString('en-IN')}` : 'Free'
export const time = (mins: number) => mins >= 60 ? `${Math.floor(mins / 60)}h${mins % 60 ? ` ${mins % 60}m` : ''}` : `${mins} min`
export const presets = [{ name: 'The Green & Bean Loop', ids: [1, 2, 3], label: 'A little green, a good brew, and art in the city.' }, { name: 'The Creative Quarter', ids: [5, 3, 6], label: 'Heritage façades, street art and stacked bookshelves.' }, { name: 'A Slow Bengaluru Morning', ids: [1, 4], label: 'Leafy paths and a quiet moment by the water.' }]

export function Photo({ id, className = '', alt = '' }: { id?: number; className?: string; alt?: string }) {
  const [failed, fail] = useState(false)
  return failed ? <div role={alt ? 'img' : undefined} aria-label={alt || undefined} className={`${className} grid place-items-center bg-[#d9e7e5] text-brand`}><Icon name="mountain" size={35} /></div> : <img className={`${className} object-cover`} onError={() => fail(true)} alt={alt} src={`/waypoint/${id ? `place-${id}` : 'bengaluru'}.webp`} />
}

const horizontal = Array.from({ length: 12 }, (_, i) => {
  const y = i * 34 + 15
  return `M-35 ${y+19} L64 ${y+4} Q115 ${y-12} 162 ${y+2} L262 ${y+19} Q310 ${y+26} 357 ${y+8} L492 ${y-18} L610 ${y-15}`
})
const vertical = Array.from({ length: 15 }, (_, i) => {
  const x = i * 43 + 6
  return `M${x-76} -14 L${x-31} 72 Q${x-12} 106 ${x-16} 146 L${x+2} 235 Q${x+10} 277 ${x+35} 312 L${x+62} 415`
})
const roads = [...horizontal, ...vertical]
const origin = [253, 222]
const labels = [['VASANTH NAGAR',106,77],['SHIVAJI NAGAR',365,86],['Cubbon Park',132,219],['M. G. Road',383,177],['Ulsoor Lake',489,70],['Ashok Nagar',410,308],['Richmond Town',281,355],['Sampangi Rama Nagar',107,312]]

export function TrailMap({ ids, selected, onSelect, roomy = false, scenic = false, live = false, startPoint = origin }: { ids: number[]; selected?: number; onSelect: (n: number) => void; roomy?: boolean; scenic?: boolean; live?: boolean; startPoint?: number[] }) {
  const [zoom, setZoom] = useState(1)
  const points = [startPoint, ...ids.map(id => place(id).point)]
  const center = selected ? place(selected).point : [300, 205]
  const line = points.map(([x,y],i) => i ? `L${(points[i-1][0]+x)/2} ${points[i-1][1]+(scenic ? 21 : -5)} Q${x-13} ${y+13} ${x} ${y}` : `M${x} ${y}`).join(' ')
  return <div className={`relative isolate overflow-hidden bg-[#edf0eb] ${roomy ? 'h-[390px] sm:h-[485px]' : 'h-[277px]'} `} aria-label="Interactive Bengaluru demo map">
    <div className="absolute inset-0 transition-transform duration-300" style={{ transform: `scale(${zoom})`, transformOrigin: `${center[0]/6}% ${center[1]/4.1}%` }}>
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 600 410" preserveAspectRatio="none" aria-hidden="true">
        <rect width="600" height="410" fill="#ebeee9" />
        <path d="M0 34 82 25 106 77 75 104 0 104ZM72 187l59-25 73 17 44 37-22 63-77 15-61-35ZM460 32l79 12 22 52-25 47-70-20-19-48ZM510 288l90-21v59l-78 27-35-30ZM16 282l69 1 28 74-5 53H0V338Z" fill="#d1e7ce"/>
        <path d="m475 53 47 2 18 16 2 28-19 19-19-7-11-22-24-7-2-19Z" fill="#b5dbe9" stroke="#a5cfdf" strokeWidth="2" />
        <g fill="none" stroke="#dfe3df" strokeWidth="6">{roads.map((d,i) => <path key={i} d={d} />)}</g>
        <g fill="none" stroke="#fafbf9" strokeWidth="4">{roads.map((d,i) => <path key={i} d={d} />)}</g>
        <path d="M-15 168Q115 120 222 164T451 159L619 119M99-14l37 115 72 79 35 111 60 138M-15 307l119-17 134 24 121-29 250-60M400-15l-28 132 34 89 25 79 88 129" stroke="#d5dcdc" strokeWidth="11" fill="none"/>
        <path d="M-15 168Q115 120 222 164T451 159L619 119M99-14l37 115 72 79 35 111 60 138M-15 307l119-17 134 24 121-29 250-60M400-15l-28 132 34 89 25 79 88 129" stroke="#fff" strokeWidth="8" fill="none"/>
        {labels.map(([label,x,y]) => <text key={label} x={x} y={y} fill="#526566" textAnchor="middle" fontSize="13" fontWeight="650" paintOrder="stroke" stroke="#f6f8f4" strokeWidth="2">{label}</text>)}
        {ids.length > 0 && <><path d={line} fill="none" stroke="white" strokeWidth="9" strokeLinejoin="round"/><path d={line} fill="none" stroke={scenic ? '#236844' : '#3673d5'} strokeWidth="5" strokeLinejoin="round" strokeLinecap="round" /></>}
      </svg>
      <span title={live ? 'Simulated current location' : 'Demo starting point'} style={{ left: `${startPoint[0]/6}%`, top: `${startPoint[1]/4.1}%` }} className="absolute h-4 w-4 -translate-1/2 rounded-full border-[3px] border-white bg-[#3673d5] ring-[5px] ring-[#8bb4ec]/65" />
      {ids.map((id, i) => { const p = place(id); return <button key={id} type="button" aria-label={`Stop ${i+1}: ${p.name}`} aria-pressed={selected === id} onClick={() => onSelect(id)} style={{ left: `${p.point[0]/6}%`, top: `${p.point[1]/4.1}%` }} className="absolute z-10 grid size-11 -translate-1/2 place-items-center rounded-full"><span className={`grid size-7 place-items-center rounded-full border-2 border-white text-sm font-bold text-white shadow ${selected === id ? 'bg-[#172b51] ring-3 ring-blue-200' : 'bg-brand'}`}>{i+1}</span></button> })}
    </div>
    <div className="absolute right-3 top-3 z-20 flex flex-col overflow-hidden rounded-xl border border-line bg-white shadow-sm">
      <button aria-label="Zoom in" className="grid size-11 place-items-center hover:bg-wash disabled:text-muted" disabled={zoom >= 1.8} onClick={() => setZoom(z => Math.min(1.8, z+.2))}><Icon name="plus" size={17}/></button>
      <button aria-label="Zoom out" className="grid size-11 place-items-center border-t border-line hover:bg-wash disabled:text-muted" disabled={zoom <= 1} onClick={() => setZoom(z => Math.max(1,z-.2))}><Icon name="minus" size={17}/></button>
      <button aria-label="Reset map zoom" className="grid size-11 place-items-center border-t border-line hover:bg-wash" onClick={() => setZoom(1)}><Icon name="target" size={17}/></button>
    </div>
    <span className="absolute bottom-2 left-2 rounded bg-white px-2 py-1 text-xs font-medium text-muted">Bengaluru · Demo map</span>
  </div>
}
