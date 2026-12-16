import { useId, useState } from 'react'
import { Icon, place } from './exploration'

export const mapPoints: Record<number, [number, number]> = { 1: [33,55], 2: [49,47], 3: [62,48], 4: [83,30], 5: [41,69], 6: [69,57] }
const atlasLabels = [
  ['HIGH GROUNDS',19,17],['VASANTH NAGAR',44,12],['SHIVAJINAGAR',70,19],['ULSOOR',87,41],
  ['KUMARA PARK',14,34],['CUBBON',26,63],['PARK',26,65],['ASHOK NAGAR',68,74],['RICHMOND TOWN',56,89],
  ['GANDHI NAGAR',13,73],['SAMPANGI RAMA NAGAR',30,81],['LANGFORD TOWN',74,95],
]
const streetLabels = [
  ['Palace Rd',131,183,-22],['Queen’s Rd',379,288,-57],['Infantry Rd',438,329,-5],['Church Street',332,443,-12],
  ['Mahatma Gandhi Rd',490,405,6],['Kasturba Rd',261,581,48],['Richmond Rd',370,655,-7],['Lavelle Rd',316,550,-35],
  ['Ulsoor Lake',498,191,0],['Residency Rd',448,550,3],['Sankey Rd',83,82,-34],['St Mark’s Rd',450,473,74],
]
const major = [
  'M-25 286 78 252 155 248 251 215 343 221 436 181 620 151',
  'M-30 624 88 590 159 601 254 586 312 549 374 461 415 382 480 291 620 256',
  'M130 -25 142 94 188 170 197 266 252 353 270 435 280 531 330 630 359 823',
  'M-25 411 113 395 236 417 328 401 444 405 620 448',
  'M-24 690 122 697 237 663 359 665 464 626 618 654',
  'M29 -30 89 100 105 189 77 276 105 379 119 476 167 573 141 665 165 833',
  'M338 -30 346 100 373 164 367 225 330 296 297 374 322 431 338 507 400 571 435 830',
  'M552 -24 513 106 521 184 547 284 532 365 553 506 520 619 558 831',
]
const parkA = 'M84 402 128 390 154 406 206 397 238 419 251 449 246 476 277 507 261 535 242 562 190 579 161 564 103 582 87 550 67 513 82 481 65 453Z'
const parkB = 'M410 144 436 128 479 143 499 174 520 198 525 236 501 261 468 256 445 242 425 222 406 195Z'
const water = 'M435 169 455 153 477 162 489 183 509 200 513 231 490 244 464 232 450 239 433 214 438 196 425 179Z'
const rowRoads = Array.from({length: 30}, (_,i) => {
  const y = i*28-31
  const j = i*7 % 23
  return `M-20 ${y+23} 57 ${y+5} 98 ${y+8} 157 ${y-13+j} 202 ${y-4} 274 ${y-19+j} 337 ${y+8} 397 ${y+13-j} 454 ${y+5} 509 ${y+19-j} 621 ${y+8}`
})
const colRoads = Array.from({length: 23}, (_,i) => {
  const x = i*29-65
  const j = i*11 % 34
  return `M${x+10} -20 ${x+j} 89 ${x-12+j} 133 ${x+20} 213 ${x+17-j} 290 ${x-11} 377 ${x+4} 450 ${x+23-j} 512 ${x+22} 615 ${x+48-j} 700 ${x+56} 830`
})

export default function FieldMap({ ids, selected, select, className = '', loading = false, active = false, start }: { ids: number[]; selected?: number; select?: (id: number) => void; className?: string; loading?: boolean; active?: boolean; start?: [number, number] }) {
  const token = useId()
  const [zoom, setZoom] = useState(1)
  const pts = ids.map(id => mapPoints[id])
  const segments = pts.map(([x,y],i) => {
    const a = x*6, b = y*8
    if (!i && start) return `M${start[0]*6} ${start[1]*8} L${(start[0]*6+a)/2} ${start[1]*8-15} L${a-15} ${b+8} L${a} ${b}`
    if (!i) return `M${a-130} ${b+57} L${a-103} ${b+57} ${a-77} ${b+22} ${a-20} ${b+10} ${a} ${b}`
    const [prevX, prevY] = pts[i-1]
    return `L${(prevX*6+a)/2} ${prevY*8-15} L${a-15} ${b+8} L${a} ${b}`
  }).join(' ')
  return <div className={`relative isolate overflow-hidden bg-map-land ${className}`} aria-label="Illustrated Bengaluru sample map">
    <div className="absolute inset-0 transition-transform duration-250" style={{ transform: `scale(${zoom})` }}>
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 600 800" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <pattern id={`${token}-park`} width="11" height="11" patternUnits="userSpaceOnUse"><rect width="11" height="11" className="fill-map-park"/><path d="M2 2h.1M7 8h.1" stroke="#5d744f" strokeOpacity=".45" strokeWidth="1.5" strokeLinecap="round"/></pattern>
          <pattern id={`${token}-land`} width="56" height="48" patternUnits="userSpaceOnUse" patternTransform="rotate(-15)"><path d="M0 0h56v48H0Z" fill="none" stroke="#d8cbb3" strokeWidth="1"/><path d="M12 9h11v10H12zm14 0h18v13H26zM6 26h13v13H6zm20 1h18v12H26z" fill="#e9dfcd" opacity=".75"/></pattern>
        </defs>
        <rect width="600" height="800" fill={`url(#${token}-land)`}/>
        <g fill="none" strokeLinejoin="round" className="stroke-map-road">{[...rowRoads,...colRoads].map((d,i) => <path d={d} key={d} strokeWidth={i%4 === 0 ? 3.5 : 2.3}/>)}</g>
        <path d={parkA} fill={`url(#${token}-park)`} stroke="#afbe9d" strokeWidth="1.8"/>
        <path d={parkB} fill={`url(#${token}-park)`} stroke="#afbe9d" strokeWidth="1.8"/>
        <path d={water} className="fill-map-water" stroke="#9cbabe" strokeWidth="1.8"/>
        <path d="M469 183l7 6 7 1 3 8m-30 9 8 7 12 1m9 10 9 4M113 528l24-28 30 2 23 30 34 5M118 451l43 2 35 34 51 12" fill="none" stroke="#8ca88c" strokeWidth="1.4" strokeDasharray="3 4"/>
        <g fill="none" stroke="#d8c6a9" strokeWidth="10" strokeLinejoin="round">{major.map(d => <path d={d} key={d}/>)}</g>
        <g fill="none" className="stroke-map-road" strokeWidth="7.5" strokeLinejoin="round">{major.map(d => <path d={d} key={d}/>)}</g>
        <path d="M-30 477 107 453 234 468 318 463 404 430 495 429 630 463" stroke="#b2a289" strokeWidth="2" strokeDasharray="5 4" fill="none"/>
        {atlasLabels.map(([s,x,y]) => <text key={s} x={Number(x)*6} y={Number(y)*8} textAnchor="middle" className="fill-field-muted stroke-map-land" strokeWidth="3.5" paintOrder="stroke" fontSize="12" fontWeight="700" letterSpacing="1.5">{s}</text>)}
        {streetLabels.map(([s,x,y,r]) => <text key={s} transform={`translate(${x} ${y}) rotate(${r})`} textAnchor="middle" className="fill-field-muted stroke-map-road" strokeWidth="2.5" paintOrder="stroke" fontSize="12" fontStyle="italic">{s}</text>)}
        {ids.length > 0 && <g className={loading ? 'animate-[field-route_1.7s_ease-in-out_both]' : ''} strokeDasharray={loading ? '1' : undefined} fill="none" strokeLinejoin="round" strokeLinecap="round"><path d={segments} pathLength="1" strokeWidth="10" className="stroke-map-road"/><path d={segments} pathLength="1" strokeWidth="5" className="stroke-field-route"/></g>}
      </svg>
      {ids.map((id,i) => <button key={id} type="button" aria-label={`Stop ${i+1}: ${place(id).name}`} aria-pressed={selected === id} disabled={!select} onClick={() => select?.(id)} className={`absolute grid size-12 -translate-1/2 place-items-center rounded-full ${loading ? 'opacity-0' : ''}`} style={{left:`${mapPoints[id][0]}%`,top:`${mapPoints[id][1]}%`}}><span className={`grid size-8 place-items-center rounded-full border-2 border-field-surface text-base leading-none font-bold text-field-surface outline outline-field-route ${selected === id ? 'bg-field-action outline-field-action' : 'bg-field-route'}`}>{i+1}</span></button>)}
      {active && pts[0] && <span className="pointer-events-none absolute grid size-5 -translate-1/2 place-items-center rounded-full border-2 border-field-surface bg-field-action ring-2 ring-field-action" style={{left:`${start?.[0] ?? pts[0][0]-8}%`,top:`${start?.[1] ?? pts[0][1]+3}%`}} aria-label="Sample location"/>}
    </div>
    <div className="pointer-events-none absolute top-4 left-4 grid size-12 place-content-center rounded-full border border-field-border bg-field-surface text-center text-field-route"><span className="text-sm leading-4 font-bold">N</span><svg aria-hidden="true" width="18" height="16" viewBox="0 0 18 16"><path d="M9 1 15 14 9 11 3 14Z" fill="currentColor"/></svg></div>
    {!loading && <div className="absolute right-4 bottom-5 flex flex-col gap-2">{[{label:'Zoom in',icon:'plus', action:() => setZoom(z => Math.min(1.75,z+.25)), disabled:zoom >= 1.75},{label:'Zoom out',icon:'minus',action:() => setZoom(z => Math.max(1,z-.25)),disabled:zoom <= 1}].map(b => <button key={b.label} className="grid size-12 place-items-center rounded-lg border border-field-border bg-field-surface text-field-ink hover:bg-field-paper disabled:text-field-muted" aria-label={b.label} title={b.label} disabled={b.disabled} onClick={b.action}><Icon name={b.icon}/></button>)}</div>}
    <span className="absolute bottom-4 left-4 rounded-sm bg-field-surface px-2 py-1 text-sm leading-tight font-semibold text-field-muted">Bengaluru · sample map</span>
  </div>
}
