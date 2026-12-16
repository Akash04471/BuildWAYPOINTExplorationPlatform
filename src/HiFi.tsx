import { useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { Icon, Photo, categories, matchesCategory, money, place, places, time, type Place } from './exploration'
import FieldMap, { mapPoints } from './FieldMap'

type Screen = 'discover' | 'plan' | 'build' | 'trail' | 'place' | 'live' | 'complete' | 'journal' | 'guide'
type Plan = { duration: number; budget: number; interests: string[]; mode: string }
type Walk = { name: string; ids: number[]; mode: string }
type Journal = { date: string; walk: Walk; visited: number[]; mins: number; total: number }
type JournalOperation = { date: string; action: 'save' | 'undo'; status: 'pending' | 'failed' }
const journalKey = 'waypoint-field-journal'
const featured: Walk = { name: 'The Green & Bean Loop', ids: [1,2,3], mode: 'Walking' }
const initialPlan: Plan = { duration: 120, budget: 500, interests: [], mode: 'Walking' }
const headings = ['How much time do you have?', 'What’s your budget?', 'What would you like to see?', 'How will you get around?']
const statuses = ['Finding places that fit your plans.', 'Connecting your stops on the map.', 'Putting the finishing touches on your walk.']
const badge = 'inline-flex items-center gap-1.5 rounded-[4px] px-2 py-1 text-sm leading-tight font-bold'
const label = 'text-sm leading-tight font-bold tracking-[.12em] uppercase'
const heading = 'font-editorial text-[32px] leading-[1.06] tracking-[-.035em]'
const subhead = 'font-editorial text-[24px] leading-tight tracking-[-.025em]'
const border = 'rounded-lg border border-field-line bg-field-surface'
const inputClass = 'min-h-12 w-full min-w-0 rounded-lg border border-field-border bg-field-surface px-3 text-base text-field-ink placeholder:text-field-muted/100'
const focus = 'focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-field-route'
const nav = [{ id:'discover', name:'Discover', icon:'compass' },{ id:'plan', name:'Plan a trail', icon:'route' },{ id:'trail', name:'My trails', icon:'map' },{ id:'journal', name:'Journal', icon:'book' }] as const

function Button({ children, tone = 'plain', icon, className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { tone?: 'primary' | 'plain' | 'text'; icon?: string }) {
  return <button type="button" className={`inline-flex min-h-12 min-w-12 items-center justify-center gap-2 rounded-lg px-3 py-2 text-base leading-tight font-bold transition-colors duration-200 disabled:cursor-not-allowed disabled:border-field-border disabled:bg-field-line disabled:text-field-muted ${focus} ${tone === 'primary' ? 'border border-field-action bg-field-action text-field-surface hover:bg-[#8d3622] active:bg-[#74301f]' : tone === 'text' ? 'text-field-route hover:bg-map-land active:bg-map-park' : 'border border-field-border bg-field-surface text-field-ink hover:bg-map-land active:bg-map-park'} ${className}`} {...props}>{icon && <Icon name={icon} size={18}/>} {children}</button>
}
function Tile({ selected, onClick, children, hint, icon }: { selected: boolean; onClick: () => void; children: ReactNode; hint?: string; icon?: string }) {
  return <button aria-pressed={selected} className={`relative flex min-h-[82px] flex-col items-start justify-center gap-1 rounded-lg border px-3 py-3 text-left transition-colors duration-200 ${focus} ${selected ? 'border-field-route bg-[#e5ebda] ring-1 ring-inset ring-field-route active:bg-map-park' : 'border-field-border bg-field-surface hover:bg-map-land active:bg-map-park'}`} onClick={onClick}>{icon && <Icon name={icon} size={19}/>}<strong className="pr-5 text-base leading-tight">{children}</strong>{hint && <span className="text-sm leading-tight text-field-muted">{hint}</span>}{selected && <span className="absolute top-2.5 right-2.5 text-field-route"><Icon name="check" size={17}/></span>}</button>
}
function Filter({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return <button aria-pressed={active} onClick={onClick} className={`inline-flex min-h-12 items-center gap-1.5 rounded-[4px] border px-2.5 text-sm font-bold transition-colors duration-200 ${focus} ${active ? 'border-field-route bg-map-park text-field-ink' : 'border-field-border bg-field-surface hover:bg-map-land active:bg-map-park'}`}>{active && <Icon name="check" size={14}/>} {children}</button>
}
function Modal({ heading: title, close, children }: { heading: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { const d = ref.current; d?.showModal(); return () => d?.close() }, [])
  return <dialog ref={ref} aria-labelledby="field-dialog-label" onCancel={e => { e.preventDefault(); close() }} onClick={e => { if (e.currentTarget === e.target) close() }} className="fixed inset-x-0 bottom-0 m-0 max-h-[90dvh] w-full max-w-none overflow-auto rounded-t-lg border border-field-border bg-field-surface p-4 font-field text-base text-field-ink backdrop:bg-field-ink/45 sm:inset-0 sm:m-auto sm:w-[min(92vw,495px)] sm:rounded-lg sm:p-6">
    <div className="mb-4 flex items-center justify-between gap-2 border-b border-field-line pb-3"><h2 className={subhead} id="field-dialog-label">{title}</h2><Button tone="text" icon="x" onClick={close}>Close</Button></div>{children}
  </dialog>
}
function FieldPhoto({ className = '' }: { className?: string }) {
  const [fail,setFail] = useState(false)
  return fail ? <Photo id={1} alt="Editorial view of Cubbon Park" className={className}/> : <img className={`object-cover ${className}`} src="/waypoint/field-guide.webp" alt="A walking path under the rain trees of Cubbon Park" onError={() => setFail(true)}/>
}
function PlaceRow({ p, open, active = false }: { p: Place; open: () => void; active?: boolean }) {
  return <li className="border-b border-field-line last:border-0"><button onClick={open} className={`group flex min-h-[65px] w-full items-center gap-3 rounded-sm py-2 text-left ${focus} ${active ? 'bg-map-land' : 'hover:bg-field-surface active:bg-map-land'}`}><Photo id={p.id} className="size-11 shrink-0 rounded-[4px]"/><div className="min-w-0 flex-1"><strong className="block text-base leading-tight font-bold">{p.name}</strong><span className="text-sm leading-tight text-field-muted">{p.category} · {p.km} km away</span></div><span className="shrink-0 text-sm font-semibold text-field-route">{money(p.cost)}</span><span className="text-field-route"><Icon name="chevron" size={16}/></span></button></li>
}
const coordinates = (id: number) => mapPoints[id] || [15,66]
function leg(a: number, b: number) {
  const [x,y] = coordinates(a), [xx,yy] = coordinates(b)
  return a === 0 && b === 1 ? .48 : a === 1 && b === 2 ? 1.02 : a === 2 && b === 3 ? .3 : Math.max(.22,Math.hypot((x-xx)*.057,(y-yy)*.039))
}
function estimate(ids: number[], mode: string, start = 0) {
  const pace = mode === 'Cycling' ? 5 : mode === 'Public transport' ? 7 : mode === 'Driving' ? 4 : 15
  const legs = ids.map((id,i) => leg(i ? ids[i-1] : start,id))
  const times = legs.map(km => Math.round(km*pace))
  return { legs, times, km:legs.reduce((s,n) => s+n,0), mins:times.reduce((s,n) => s+n,0) + ids.reduce((s,id) => s+place(id).duration,0), total:ids.reduce((s,id) => s+place(id).cost,0) }
}
function compose(plan: Plan): Walk {
  let best: number[] = [], high = -Infinity
  function score(ids: number[]) {
    const s = estimate(ids,plan.mode)
    if (s.total > plan.budget || s.mins > plan.duration) return
    const matches = ids.filter(id => plan.interests.some(c => matchesCategory(place(id),c))).length
    const variety = new Set(ids.map(id => place(id).category)).size
    const total = matches*12 + ids.length*8 + variety*3 - s.km*1.2
    if (ids.length && total > high) { high = total; best = ids }
    if (ids.length < 3) places.filter(p => !ids.includes(p.id) && p.id !== 5).forEach(p => score([...ids,p.id]))
  }
  score([])
  return { ids:best, name:best.includes(1)&&best.includes(2) ? featured.name : best.includes(3)||best.includes(6) ? 'The Creative Quarter' : 'A Slow Bengaluru Morning', mode:plan.mode }
}
function readJournal(): Journal[] {
  const data: unknown = JSON.parse(localStorage.getItem(journalKey) ?? '[]')
  if (!Array.isArray(data) || data.some(entry => !entry || typeof entry.date !== 'string' || !entry.walk || typeof entry.walk.name !== 'string' || !Array.isArray(entry.visited))) throw new Error('Invalid journal data')
  return data
}
function getSaved(): Journal[] {
  try { return readJournal() } catch { return [] }
}
const palette = [
  ['Paper', '#F6F1E7'],['Surface','#FFFDF8'],['Ink','#1F2A24'],['Secondary text','#56605A'],['Actions','#A8432A'],['Routes','#2F5D46'],['Highlight','#D99A2B'],['Divider','#DDD3C0'],['Input border','#857C6B'],['Error','#9B1C31'],['Map land','#EFE8D8'],['Map park','#CBD8B5'],['Map water','#B7CFD0'],['Map roads','#FFFDF8'],
]

export default function HiFi() {
  const [screen,setScreen] = useState<Screen>('discover')
  const [plan,setPlan] = useState(initialPlan)
  const [step,setStep] = useState(0)
  const [phase,setPhase] = useState(0)
  const [walk,setWalk] = useState<Walk>(featured)
  const [pending,setPending] = useState<Walk>(featured)
  const [trailBack,setTrailBack] = useState<'discover' | 'plan'>('discover')
  const [selected,setSelected] = useState<number>()
  const [placeId,setPlaceId] = useState(1)
  const [placeBack,setPlaceBack] = useState<Screen>('discover')
  const [expanded,setExpanded] = useState(true)
  const [why,setWhy] = useState<number[]>([])
  const [query,setQuery] = useState('')
  const [filter,setFilter] = useState('All places')
  const [locationName,setLocationName] = useState('Bengaluru')
  const [denied,setDenied] = useState(false)
  const [dialog,setDialog] = useState<'location' | 'closed' | 'remix' | 'skip' | 'end' | null>(null)
  const [closedId,setClosedId] = useState(5)
  const [visited,setVisited] = useState<number[]>([])
  const [skipped,setSkipped] = useState<number[]>([])
  const [skipUndo,setSkipUndo] = useState<number | null>(null)
  const [inProgress,setInProgress] = useState(false)
  const [result,setResult] = useState<Journal | null>(null)
  const [completeBack,setCompleteBack] = useState<'trail' | 'journal'>('trail')
  const [saved,setSaved] = useState(getSaved)
  const [journalOp,setJournalOp] = useState<JournalOperation | null>(null)
  const [undoable,setUndoable] = useState<string[]>([])
  const journalBusy = useRef(false)
  const [toast,setToast] = useState('')
  const viewRef = useRef<HTMLElement>(null)
  const timer = useRef<number | undefined>(undefined)
  const hand = useRef<number | null>(null)

  const stats = estimate(walk.ids,walk.mode)
  const activeId = walk.ids.find(id => !visited.includes(id) && !skipped.includes(id))
  const routeLeft = walk.ids.filter(id => !visited.includes(id) && !skipped.includes(id))
  const liveStats = estimate(routeLeft,walk.mode,visited.at(-1) ?? 0)
  const current = activeId ? place(activeId) : undefined
  const arrival = new Intl.DateTimeFormat('en-IN',{hour:'numeric',minute:'2-digit'}).format(new Date(Date.now() + (liveStats.times[0] || 0)*60000))
  const p = place(placeId)
  const filtered = places.filter(item => (filter === 'All places' || matchesCategory(item,filter)) && `${item.name} ${item.area} ${item.category} ${item.desc}`.toLowerCase().includes(query.trim().toLowerCase()))
  const preview = filtered.slice(0,4)
  const featuredStats = estimate(featured.ids,featured.mode)
  const remixIndex = walk.ids.indexOf(closedId)
  const remixFrom = remixIndex > 0 ? walk.ids[remixIndex-1] : 0
  const replacement = places.filter(item => item.id !== 5 && !walk.ids.includes(item.id)).sort((a,b) => leg(remixFrom,a.id)-leg(remixFrom,b.id))[0]
  const nextIds = replacement ? (remixIndex < 0 ? [...walk.ids,replacement.id] : walk.ids.map(id => id === closedId ? replacement.id : id)) : walk.ids
  const remixStats = estimate(nextIds,walk.mode)
  const activeNav = screen === 'place' ? placeBack : screen === 'build' ? 'plan' : screen === 'live' || screen === 'complete' ? 'trail' : screen
  const resultSaved = !!result && saved.some(entry => entry.date === result.date)
  const resultOp = journalOp?.date === result?.date ? journalOp : null

  function notify(text: string) {
    window.clearTimeout(timer.current); setToast(text)
    timer.current = window.setTimeout(() => setToast(''), 3300)
  }
  function go(next: Screen) {
    setScreen(next); setSelected(undefined); window.scrollTo(0,0)
    requestAnimationFrame(() => viewRef.current?.focus({preventScroll:true}))
  }
  function openPlace(id: number, back: Screen = screen) {
    setPlaceId(id); setPlaceBack(back); go('place')
  }
  function openTrail(t: Walk, from: 'discover' | 'plan' = 'discover') { setTrailBack(from); setWalk(t); setExpanded(true); setWhy([]); setVisited([]); setSkipped([]); setSkipUndo(null); setInProgress(false); go('trail') }
  function toPlan() { setPlan(initialPlan); setStep(0); go('plan') }
  function build() { setPending(compose(plan)); setPhase(0); go('build') }
  useEffect(() => {
    if (screen !== 'build') return
    const first = window.setTimeout(() => setPhase(1),600)
    const second = window.setTimeout(() => setPhase(2),1250)
    const done = window.setTimeout(() => { if (pending.ids.length) openTrail(pending,'plan'); else { go('plan'); notify('No places fit those limits. Try allowing more time.') } },2050)
    return () => { [first,second,done].forEach(id => window.clearTimeout(id)) }
  }, [screen,pending])
  function finish(ids = visited) {
    const summary = estimate(ids,walk.mode)
    setResult({ date:new Date().toISOString(),walk,visited:ids,mins:summary.mins,total:summary.total })
    setCompleteBack('trail'); setInProgress(false); setSkipUndo(null); setDialog(null); go('complete')
  }
  function completeStop() {
    if (!activeId) return
    const next = [...visited,activeId]
    setVisited(next); setSkipUndo(null)
    if (routeLeft.length === 1) finish(next)
    else setSelected(undefined)
  }
  function confirmSkip() {
    if (!activeId) return
    setSkipped([...skipped,activeId]); setSkipUndo(activeId); setSelected(undefined); setDialog(null)
  }
  function undoSkip() {
    if (skipUndo === null) return
    setSkipped(items => items.filter(id => id !== skipUndo)); setSkipUndo(null); setSelected(undefined)
    notify('Stop restored. Route and estimates updated.')
  }
  async function saveResult(action: JournalOperation['action'] = 'save') {
    if (!result || journalBusy.current || (action === 'save' ? resultSaved : !undoable.includes(result.date))) return
    const entry = result
    journalBusy.current = true
    setJournalOp({ date:entry.date, action, status:'pending' })
    await new Promise(resolve => window.setTimeout(resolve,300))
    try {
      const stored = readJournal()
      const alreadySaved = stored.some(item => item.date === entry.date)
      const next = action === 'undo' ? stored.filter(item => item.date !== entry.date) : alreadySaved ? stored : [entry,...stored]
      if (action === 'undo' ? alreadySaved : !alreadySaved) localStorage.setItem(journalKey,JSON.stringify(next))
      setSaved(next)
      if (action === 'undo') setUndoable(items => items.filter(date => date !== entry.date))
      else if (!alreadySaved) setUndoable(items => [...items,entry.date])
      setJournalOp(null)
      notify(action === 'undo' ? 'Save undone. The journal was restored.' : 'Walk saved to your journal.')
    } catch {
      setJournalOp({ date:entry.date, action, status:'failed' })
    } finally {
      journalBusy.current = false
    }
  }
  function addPlace() {
    if (p.id === 5) { setClosedId(p.id); setDialog('closed'); return }
    if (!walk.ids.includes(p.id)) { setWalk({ ...walk,ids:[...walk.ids,p.id] }); notify(`${p.name} added to the trail.`) }
    setExpanded(true); go('trail')
  }
  function startExploration() {
    if (walk.ids.includes(5)) { setClosedId(5); setDialog('closed'); return }
    if (!inProgress) { setVisited([]); setSkipped([]); setSkipUndo(null); setInProgress(true) }
    go('live')
  }
  function requestLocation() {
    setDenied(false)
    if (!navigator.geolocation) { setDenied(true); return }
    navigator.geolocation.getCurrentPosition(() => { setLocationName('Bengaluru'); setDialog(null); notify('Location allowed. The trail still uses the sample city map.') },() => setDenied(true),{timeout:5500})
  }
  const back = (next: Screen, text = 'Back') => <Button icon="back" tone="text" onClick={() => go(next)} className="-ml-2">{text}</Button>
  const edition = (children: ReactNode) => <p className={`${label} flex items-center gap-2 text-field-action`}><span aria-hidden="true" className="inline-block size-2 rotate-45 bg-field-gold"/>{children}</p>
  const goNav = (id: Screen) => id === 'plan' ? toPlan() : go(id)
  const narrow = 'mx-auto w-full max-w-[624px] px-4 py-5 sm:px-8 sm:py-8'

  function mapPanel(isTrail = false) {
    const ids = isTrail ? walk.ids : (query || filter !== 'All places') ? preview.map(item => item.id) : featured.ids
    const match = selected ? place(selected) : null
    return <aside className={`${border} flex min-w-0 flex-col overflow-hidden`}>
      <div className="flex min-h-[78px] flex-wrap items-center justify-between gap-2 px-4 py-3 xl:px-5"><div><p className={`${label} text-field-action`}>BENGALURU ATLAS</p><h2 className={subhead}>{isTrail ? 'Your route' : 'Around you'}</h2></div><span className={`${badge} border border-field-line bg-field-paper text-field-muted`}><Icon name="map" size={15}/> {isTrail ? `${ids.length} stops` : 'Central Bengaluru'}</span></div>
      <FieldMap ids={ids} selected={selected} select={setSelected} className="min-h-[370px] flex-1 border-y border-field-line lg:h-[calc(100dvh-260px)] lg:min-h-[505px] xl:min-h-[560px] 2xl:max-h-[760px]"/>
      <div className="flex min-h-[76px] flex-wrap items-center justify-between gap-1.5 px-4 py-2.5 xl:px-5"><div className="flex items-center gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-lg border border-field-line bg-field-paper text-field-route"><Icon name={match ? 'pin' : 'route'} size={19}/></span><div><p className="font-bold leading-tight">{match ? match.name : isTrail ? walk.name : 'The Green & Bean Loop'}</p><p className="text-sm text-field-muted">{match ? `${match.category} · ${money(match.cost)}` : `${isTrail ? stats.km.toFixed(1) : featuredStats.km.toFixed(1)} km · ${ids.length} stops · Sample data`}</p></div></div>{match && <Button tone="text" onClick={() => openPlace(match.id)}>Details <Icon name="arrow" size={16}/></Button>}{!match && !isTrail && <Button tone="text" onClick={() => openTrail(featured)}>View route <Icon name="arrow" size={16}/></Button>}</div>
    </aside>
  }

  return <div className="min-h-dvh bg-field-paper font-field text-base leading-snug text-field-ink lg:grid lg:grid-cols-[224px_minmax(0,1fr)] xl:grid-cols-[232px_minmax(0,1fr)]">
    <aside className="sticky top-0 hidden h-dvh flex-col border-r border-field-line bg-field-surface px-4 lg:flex xl:px-5">
      <button aria-label="WAYPOINT home" className={`my-5 flex min-h-12 items-center gap-2.5 rounded-lg px-1 text-left ${focus}`} onClick={() => go('discover')}><span className="grid size-10 shrink-0 place-items-center rounded-lg bg-field-route text-field-surface"><Icon name="compass" size={23}/></span><span><strong className="block text-[20px] leading-5 font-bold tracking-[.1em]">WAYPOINT</strong><span className="block text-sm font-semibold text-field-muted">The city field guide</span></span></button>
      <p className={`${label} mt-5 mb-3 px-2 text-field-muted`}>Explore</p>
      <nav aria-label="Main navigation" className="space-y-1">{nav.map(n => <button aria-current={activeNav === n.id ? 'page' : undefined} key={n.id} onClick={() => goNav(n.id)} className={`flex min-h-12 w-full items-center gap-3 rounded-lg border px-3 text-left text-base font-bold ${focus} ${activeNav === n.id ? 'border-field-line bg-[#ebe7d8] text-field-route' : 'border-transparent text-field-muted hover:bg-field-paper'}`}><Icon name={n.icon} size={20}/>{n.name}{activeNav === n.id && <span className="ml-auto h-4 w-1 rounded-sm bg-field-action" />}</button>)}</nav>
      <div className="mt-auto pb-5">
        <div className="mb-3 border-t border-field-line pt-4">
          <div className="flex items-center gap-3 rounded-lg border border-field-line bg-field-paper p-3"><span className="grid size-9 shrink-0 place-items-center rounded-sm bg-map-park text-field-route"><Icon name="map" size={19}/></span><p><strong className="block text-sm">Bengaluru edition</strong><span className="block text-sm text-field-muted">Field guide No. 01</span></p></div>
        </div>
        <button className={`flex min-h-12 items-center gap-2 rounded-lg px-2 text-left text-sm font-semibold text-field-route hover:bg-field-paper ${focus}`} onClick={() => go('guide')}><Icon name="list" size={16}/> Style guide</button>
        <a href="/original" className={`inline-flex min-h-12 items-center gap-2 rounded-lg px-2 text-sm font-semibold text-field-muted hover:bg-field-paper ${focus}`}><Icon name="back" size={16}/> Original prototype</a>
      </div>
    </aside>

    <div className="min-w-0 pb-[calc(72px+env(safe-area-inset-bottom))] lg:pb-0">
      <header className="flex h-16 items-center justify-between gap-2 border-b border-field-line bg-field-surface px-4 lg:h-[69px] lg:px-7 xl:px-8">
        <button className={`flex min-h-12 items-center gap-2 rounded-lg font-bold tracking-[.09em] lg:hidden ${focus}`} onClick={() => go('discover')}><span className="grid size-8 place-items-center rounded-lg bg-field-route text-field-surface"><Icon name="compass" size={18}/></span>WAYPOINT</button>
        <p className="hidden items-center gap-2 text-base text-field-muted lg:flex"><span>Field guide</span><Icon name="chevron" size={14}/><strong className="text-field-ink">{{discover:'Discover',plan:'Plan a trail',build:'Building trail',trail:'Your trail',place:'Place detail',live:'Live exploration',complete:'Trail complete',journal:'Journal',guide:'Style guide'}[screen]}</strong></p>
        <div className="flex items-center gap-2 sm:gap-3"><span className={`${badge} hidden bg-field-paper text-field-muted sm:inline-flex`}>SAMPLE DATA</span><Button onClick={() => { setDenied(false); setDialog('location') }} icon="pin" className="font-semibold">{locationName}<Icon name="down" size={15}/></Button></div>
      </header>

      <main ref={viewRef} tabIndex={-1} className="outline-none">
        <div key={screen} className="animate-[field-enter_240ms_ease-out_both]">
        {screen === 'discover' && <div className="grid grid-cols-1 gap-6 px-4 pt-5 pb-6 sm:px-7 lg:grid-cols-12 lg:items-start lg:gap-6 lg:pt-7 xl:gap-8 xl:px-8">
          <div className="min-w-0 lg:col-span-6">
            {edition('BENGALURU FIELD GUIDE · NO. 01')}
            <h1 className="mt-3 font-editorial text-[32px] leading-[1.02] tracking-[-.055em] sm:text-[46px] xl:text-[62px]">A city best explored <span className="text-field-route">on foot.</span></h1>
            <p className="mt-2 max-w-[440px] text-base leading-snug text-field-muted lg:mt-3 lg:text-[18px]">Beyond directions. Into discovery. Find neighbourhood favourites and make a short trail of your own.</p>
            <form className="mt-4 flex flex-wrap gap-2 sm:flex-nowrap lg:mt-5" onSubmit={e => { e.preventDefault(); const q = query.trim().toLowerCase(); if (/hour|min\b|under|plan|walk|₹/.test(q)) { const hours = q.match(/([1-4]|one|two|three|four)\s*hour/); const minutes = q.match(/(\d+)\s*min/); const budget = q.match(/(?:₹|under\s*)(\d+)/); const hourValues: Record<string,number> = {one:1,two:2,three:3,four:4}; setPlan({ ...initialPlan,duration:minutes ? +minutes[1] : hours ? (hourValues[hours[1]] || +hours[1])*60 : 120,budget:budget ? +budget[1] : 500,interests:categories.filter(c => q.includes(c.name.toLowerCase()) || (c.name === 'Food' && /coffee|caf[eé]/.test(q)) || (c.name === 'Art & Culture' && /art/.test(q))).map(c => c.name) }); setStep(0); go('plan') } else document.getElementById('field-nearby')?.scrollIntoView({block:'nearest'}) }}>
              <label className="relative min-w-[185px] flex-1"><span className="sr-only">Search for places or trails</span><span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-field-route"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="10.8" cy="10.8" r="6.3"/><path d="m16 16 4 4"/></svg></span><input className={`${inputClass} ${focus} pl-10`} value={query} onChange={e => { setQuery(e.target.value); setSelected(undefined) }} placeholder="Where should curiosity take you?"/></label><Button tone="primary" type="submit">Search</Button>
            </form>
            <section className="mt-5 border-t border-field-line pt-4" aria-labelledby="featured-title"><div className="mb-2.5 flex items-center justify-between gap-2"><h2 className={subhead} id="featured-title">Featured trail</h2><span className={`${label} text-field-muted`}>Editor’s pick</span></div>
              <article className={`${border} overflow-hidden`}>
                <div className="relative"><FieldPhoto className="h-[130px] w-full object-[center_51%] sm:h-[180px] xl:h-[190px]"/><span className={`${badge} absolute bottom-3 left-3 bg-field-gold text-field-ink`}><Icon name="route" size={14}/> WALK 01</span></div>
                <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 px-3 py-2 sm:px-4 sm:py-3"><div className="min-w-0"><h3 className="font-editorial text-[20px] tracking-[-.02em] sm:text-[24px]">{featured.name}</h3><p className="mt-0.5 text-sm font-semibold text-field-muted">{time(featuredStats.mins)} <span className="mx-1">·</span> {featuredStats.km.toFixed(1)} km <span className="mx-1">·</span> 3 stops</p></div><Button tone="text" className="justify-start px-1 sm:px-2" onClick={() => openTrail(featured)}>View trail <Icon name="arrow" size={17}/></Button></div>
              </article>
            </section>
            <section id="field-nearby" className="mt-4 scroll-mt-4" aria-labelledby="nearby-title"><div className="flex flex-wrap items-center justify-between gap-x-2"><h2 id="nearby-title" className={subhead}>Nearby places</h2><Button tone="text" icon="route" onClick={toPlan}>Plan a trail</Button></div>
              <div className="mb-1 flex flex-wrap gap-1.5" aria-label="Filter places">{['All places','Nature','Food','Art & Culture'].map(item => <Filter key={item} active={filter === item} onClick={() => { setFilter(item); setSelected(undefined) }}>{item}</Filter>)}</div>
              {filtered.length ? <ul aria-label="Nearby sample places">{filtered.map(item => <PlaceRow key={item.id} p={item} active={item.id === selected} open={() => openPlace(item.id)}/>)}</ul> : <div className={`${border} mt-2 p-4`} role="status"><h3 className="font-editorial text-xl">No results nearby</h3><p className="my-1 text-field-muted">Try a place name such as Cubbon Park, or choose another interest.</p><Button tone="text" onClick={() => { setQuery(''); setFilter('All places') }}>Clear filters</Button></div>}
            </section>
          </div>
          <div className="min-w-0 lg:sticky lg:top-5 lg:col-span-6">{mapPanel()}</div>
        </div>}

        {screen === 'plan' && <div className={narrow}><Button tone="text" icon="back" onClick={() => step ? setStep(step-1) : go('discover')} className="-ml-2">Back</Button>
          <div className={`${border} mt-2 p-4 sm:p-7`}><div className="flex items-center justify-between gap-2">{edition('TRAIL PLANNER')}<strong className="text-sm text-field-route">Step {step+1} of 4</strong></div><div className="my-4 grid grid-cols-4 gap-1.5" aria-hidden="true">{headings.map((s,i) => <span key={s} className={`h-1.5 rounded-sm ${i <= step ? 'bg-field-route' : 'bg-field-line'}`}/>)}</div>
          <h1 className={heading}>{headings[step]}</h1><p className="mt-2 text-field-muted">{['Choose the time you can set aside, including travel between stops.','Set an estimated spend per person. All prices are sample data.','Select as many interests as you like, or leave this open.','Walking works especially well for the city centre.'][step]}</p>
          <div className="mt-5 grid grid-cols-2 gap-2.5">
            {step === 0 && [...new Set([60,120,180,240,plan.duration])].sort((a,b) => a-b).map(v => <Tile key={v} icon="clock" selected={plan.duration === v} hint={v === 60 ? 'A quick outing' : v === 120 ? 'An easy loop' : undefined} onClick={() => setPlan({...plan,duration:v})}>{time(v)}</Tile>)}
            {step === 1 && [...new Set([0,300,500,1000,plan.budget])].sort((a,b) => a-b).map(v => <Tile key={v} icon="bag" selected={plan.budget === v} hint={v === 0 ? 'No spend' : `Up to ${money(v)}`} onClick={() => setPlan({...plan,budget:v})}>{money(v)}</Tile>)}
            {step === 2 && categories.map(c => <Tile key={c.name} icon={c.name === 'Hidden Gems' ? 'pin' : c.icon} selected={plan.interests.includes(c.name)} onClick={() => setPlan({...plan,interests:plan.interests.includes(c.name) ? plan.interests.filter(n => n !== c.name) : [...plan.interests,c.name]})}>{c.name}</Tile>)}
            {step === 3 && ['Walking','Cycling','Public transport','Driving'].map((v,i) => <Tile key={v} icon={['navigation','route','map','pin'][i]} selected={plan.mode === v} onClick={() => setPlan({...plan,mode:v})}>{v}</Tile>)}
          </div><Button tone="primary" className="mt-5 w-full" onClick={() => step === 3 ? build() : setStep(step+1)}>{step === 3 ? 'Build my trail' : 'Continue'} <Icon name="arrow" size={18}/></Button></div>
        </div>}

        {screen === 'build' && <div className={narrow}><div className={`${border} overflow-hidden`}><FieldMap ids={pending.ids.length ? pending.ids : featured.ids} loading className="h-[300px] border-b border-field-line sm:h-[400px]"/><div className="p-4 sm:p-6">{edition('PLOTTING YOUR WALK')}<h1 className={`${heading} mt-2`}>Building your trail</h1><p className="mt-2 min-h-12 text-field-muted" role="status">{statuses[phase]}<br/><span className="text-sm">Using sample places and routes.</span></p><progress aria-label="Building progress" max={3} value={phase+1} className="my-4 h-2 w-full accent-field-route"/><Button className="w-full" onClick={() => go('plan')}>Cancel</Button></div></div></div>}

        {screen === 'trail' && <div className="grid grid-cols-1 gap-0 lg:grid-cols-12 lg:items-start lg:gap-6 lg:px-7 lg:py-7 xl:gap-8 xl:px-8">
          <div className="lg:hidden"><div className="px-4">{back(trailBack,trailBack === 'plan' ? 'Back to planner' : 'Back to Discover')}</div><FieldMap ids={walk.ids} selected={selected} select={id => { setSelected(id); setExpanded(true); setWhy(items => [...new Set([...items,id])]) }} className={`border-y border-field-line transition-[height] duration-250 ${expanded ? 'h-[230px]' : 'h-[410px]'}`}/></div>
          <section aria-label="Trail itinerary" className={`relative isolate -mt-2 min-w-0 rounded-t-lg border-t border-field-line bg-field-paper px-4 pb-5 lg:col-span-6 lg:m-0 lg:border-0 lg:p-0`}>
            <button type="button" aria-expanded={expanded} onPointerDown={e => { hand.current=e.clientY; e.currentTarget.setPointerCapture(e.pointerId) }} onPointerUp={e => { if (hand.current !== null && Math.abs(e.clientY-hand.current) > 18) { setExpanded(e.clientY < hand.current); hand.current=NaN } }} onClick={() => { if (!Number.isNaN(hand.current)) setExpanded(!expanded); hand.current=null }} className={`mx-auto flex min-h-12 touch-none items-center gap-2 rounded-lg px-3 text-sm font-bold text-field-route lg:hidden ${focus}`}><span className="h-1 w-7 rounded-full bg-field-border" />{expanded ? 'Collapse stops' : 'Expand stops'}</button>
            <div className="hidden lg:block">{back(trailBack,trailBack === 'plan' ? 'Back to planner' : 'Back to Discover')}</div>{edition('YOUR CURIOSITY TRAIL')}<h1 className={`${heading} mt-2 sm:text-[40px] xl:text-[46px]`}>{walk.name}</h1>
            <p className="mt-1 text-field-muted">{walk.mode} · {walk.ids.length} stops · Bengaluru sample route{inProgress && ` · ${visited.length} visited · ${skipped.length} skipped`}</p>
            <div className="my-4 grid grid-cols-3 divide-x divide-field-line rounded-lg border border-field-line bg-field-surface">{[[time(stats.mins),'Duration'],[`${stats.km.toFixed(1)} km`,'Distance'],[money(stats.total),'Est. spend']].map(([value,name]) => <div key={name} className="px-2 py-2 sm:px-3"><strong className="block font-editorial text-xl">{value}</strong><span className="text-sm text-field-muted">{name}</span></div>)}</div>
            <div className={expanded ? '' : 'hidden lg:block'}><ol className="relative ml-3 border-l-2 border-field-route">{walk.ids.map((id,i) => { const stop = place(id), explain = why.includes(id); return <li key={id} className={`relative mb-3 ml-5 rounded-lg border p-3 ${selected === id ? 'border-field-action bg-field-surface' : 'border-field-line bg-field-surface'}`}><span className="absolute top-3 -left-[35px] grid size-7 place-items-center rounded-full border-2 border-field-paper bg-field-route text-base leading-none font-bold text-field-surface">{i+1}</span><div className={`text-sm font-bold ${id === 5 ? 'text-field-error' : 'text-field-route'}`}>{stats.times[i]} min {walk.mode === 'Walking' ? 'walk' : 'travel'} {i ? 'from last stop' : 'from start'}{id === 5 ? ' · Closed (sample)' : ''}</div><div className="flex items-center gap-2.5"><button className={`min-h-12 flex-1 rounded-lg text-left font-editorial text-xl leading-tight ${focus}`} onClick={() => openPlace(id)}>{stop.name}</button><Photo id={id} className="size-10 shrink-0 rounded-[4px]"/></div><p className="text-sm text-field-muted">{money(stop.cost)} · {stop.hours}</p><button aria-expanded={explain} className={`flex min-h-12 items-center gap-1.5 rounded-lg font-bold text-field-route ${focus}`} onClick={() => setWhy(explain ? why.filter(n => n !== id) : [...why,id])}>Why this stop <Icon name={explain ? 'minus' : 'plus'} size={15}/></button>{explain && <p className="pb-2 text-field-muted">{stop.activity} It adds {stop.category.toLowerCase()} to this short route.</p>}{id === 5 && <Button tone="text" className="-ml-2" onClick={() => { setClosedId(id); setDialog('closed') }}>See replacement <Icon name="arrow" size={16}/></Button>}</li> })}</ol></div>
            <Button className="mt-2 w-full" icon="shuffle" onClick={() => { setClosedId(activeId ?? walk.ids[0]); setDialog('remix') }}>Remix trail</Button>
            <Button tone="primary" className="mt-2 w-full" icon="navigation" onClick={startExploration}>{inProgress ? 'Resume exploration' : 'Start exploration'} <Icon name="arrow" size={17}/></Button>
          </section>
          <div className="hidden min-w-0 lg:sticky lg:top-5 lg:col-span-6 lg:block">{mapPanel(true)}</div>
        </div>}

        {screen === 'place' && <div className={narrow}>{back(placeBack)}<article className={`${border} mt-2 overflow-hidden`}><Photo key={p.id} id={p.id} alt={`Sample photo for ${p.name}`} className="h-[185px] w-full sm:h-[280px]"/><div className="p-4 sm:p-6">
          {edition(`${p.category} · ${p.area}`)}<h1 className={`${heading} mt-2`}>{p.name}</h1><p className="mt-2 text-field-muted">{p.desc}</p>
          <dl className="my-4 border-t border-field-line">{[['Hours',p.id === 5 ? 'Closed today (sample)' : p.hours],['Estimated spend',money(p.cost)],['From city centre',`${p.km} km`],['Sample rating',`${p.rating}/5 · ${p.reviews} reviews`]].map(([name,value]) => <div className="grid grid-cols-[125px_1fr] gap-2 border-b border-field-line py-2" key={name}><dt className="font-bold">{name}</dt><dd className={p.id === 5 && name === 'Hours' ? 'font-bold text-field-error' : 'text-field-muted'}>{value}</dd></div>)}</dl>
          <h2 className="font-editorial text-xl">Accessibility</h2><p className="mt-1 text-field-muted">{p.access} Please verify locally.</p><h2 className="mt-4 font-editorial text-xl">Field note</h2><p className="mt-1 text-field-muted">{p.activity}</p>
          <Button tone="primary" className="mt-4 w-full" icon={walk.ids.includes(p.id) ? 'arrow' : 'plus'} onClick={addPlace}>{p.id === 5 ? 'Find a replacement' : walk.ids.includes(p.id) ? 'View this stop in your trail' : 'Add to trail'}</Button>
          {placeBack === 'trail' && walk.ids.includes(p.id) && p.id !== 5 && <Button tone="text" className="mt-1 w-full" icon="navigation" onClick={startExploration}>{inProgress ? 'Resume exploration' : 'Start exploration'}</Button>}
          {walk.ids.includes(p.id) && !visited.includes(p.id) && !skipped.includes(p.id) && p.id !== 5 && <Button tone="text" className="mt-1 w-full" icon="shuffle" onClick={() => { setClosedId(p.id); setDialog('remix') }}>Compare alternative</Button>}
        </div></article></div>}

        {screen === 'live' && <div className={narrow}>{back('trail','Back to trail')}<div className={`${border} mt-2 overflow-hidden`}>
          <div className="p-4 sm:p-6"><div className="flex flex-wrap items-center justify-between gap-2">{edition('LIVE EXPLORATION')}<span className={`${badge} bg-map-park`}>STOP {Math.min(walk.ids.length,visited.length+skipped.length+1)} OF {walk.ids.length}</span></div><h1 className="mt-3 font-editorial text-[32px] leading-[1.05] tracking-[-.04em] sm:text-[44px]">{current ? `Head toward ${current.name}.` : 'Your route is complete.'}</h1><p className="mt-2 text-field-muted">{current ? `Follow the marked route toward ${current.area}. Sample directions, not live navigation.` : 'Record your walk in the journal.'}</p></div>
          <FieldMap ids={routeLeft} select={setSelected} selected={selected} active start={coordinates(visited.at(-1) ?? 0)} className="h-[245px] border-y border-field-line sm:h-[350px]"/>
          <div className="p-4 sm:p-6"><dl className="mb-3 grid grid-cols-2 gap-2">{[[current ? arrival : '—','Estimated arrival · sample'],[`${(liveStats.legs[0] || 0).toFixed(1)} km`,'To next stop'],[time(liveStats.mins),'Estimated time remaining'],[money(liveStats.total),'Estimated spend remaining']].map(([value,name]) => <div key={name} className="flex flex-col"><dt className="order-2 text-sm text-field-muted">{name}</dt><dd className="font-editorial text-xl">{value}</dd></div>)}</dl>
          {skipUndo !== null && <div className="mb-2 flex flex-wrap items-center justify-between gap-x-2 rounded-lg border border-field-line bg-field-paper px-3"><p role="status" className="py-2 text-field-muted">Skipped {place(skipUndo).name}.</p><Button tone="text" onClick={undoSkip}>Undo skip</Button></div>}
          {selected && <p className="mb-2 text-field-route"><strong>Selected:</strong> {place(selected).name}</p>}
          <div className="sticky bottom-[69px] flex gap-2 bg-field-surface py-2 lg:static"><Button tone="primary" icon="check" className="flex-1" onClick={() => current ? completeStop() : finish()}>{current ? 'Done' : 'Finish'}</Button><Button icon="arrow" className="flex-1" disabled={!current} onClick={() => setDialog('skip')}>Skip</Button></div>
          <Button tone="text" onClick={() => setDialog('end')}>End exploration</Button></div>
        </div></div>}

        {screen === 'complete' && result && <div className={narrow}>{back(completeBack,completeBack === 'journal' ? 'Back to journal' : 'Back to trail')}<article className={`${border} mt-2 p-4 sm:p-6`}>
          <div className="flex items-start justify-between gap-2">{edition('BENGALURU FIELD JOURNAL')}<span className="inline-grid min-h-[75px] w-[76px] shrink-0 -rotate-6 place-items-center border-2 border-dashed border-field-action px-1 py-2 text-center text-sm leading-none font-bold text-field-action"><Icon name="route" size={22}/> TRAIL STAMP<br/>BLR · 01</span></div>
          <h1 className={heading}>Trail complete.</h1><p className="mt-1 text-field-muted">{result.walk.name} · {new Date(result.date).toLocaleDateString('en-IN',{dateStyle:'medium'})}</p>
          <div className="my-4 grid grid-cols-3 divide-x divide-field-line border-y border-field-line">{[[time(result.mins),'Est. time'],[money(result.total),'Est. spend'],[result.visited.length,'Stops visited']].map(([v,t]) => <div key={t} className="px-2 py-2"><strong className="block font-editorial text-xl">{v}</strong><span className="text-sm text-field-muted">{t}</span></div>)}</div>
          <h2 className="font-editorial text-xl">Postcards from the walk</h2><p className="mb-2 text-sm text-field-muted">Sample photos from the stops you visited.</p>
          {result.visited.length ? <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{result.visited.map(id => <figure key={id} className="rounded-sm border border-field-line bg-field-paper p-1"><Photo id={id} alt={`Sample photograph of ${place(id).name}`} className="h-24 w-full rounded-sm"/><figcaption className="p-1 text-sm">{place(id).name}</figcaption></figure>)}</div> : <p className="text-field-muted">No stops were marked visited.</p>}
          <div className="mt-5" aria-busy={resultOp?.status === 'pending'}>
            {resultOp?.status === 'failed' && <p className="mb-2 rounded-lg border border-field-error p-3 text-field-error" role="alert">{resultOp.action === 'undo' ? 'Undo failed. This walk is still saved.' : 'Save failed. Your journal was not changed.'} Check browser storage and retry.</p>}
            {resultOp?.status === 'pending' ? <Button tone="primary" className="w-full" disabled>{resultOp.action === 'undo' ? 'Undoing save…' : 'Saving…'}</Button> : resultOp?.status === 'failed' ? <Button tone="primary" className="w-full" icon="bookmark" onClick={() => void saveResult(resultOp.action)}>Retry</Button> : <Button tone="primary" className="w-full" icon={resultSaved ? 'check' : 'bookmark'} disabled={resultSaved || journalOp?.status === 'pending'} onClick={() => void saveResult()}>{resultSaved ? 'Saved to journal' : 'Save to journal'}</Button>}
            {resultSaved && undoable.includes(result.date) && !resultOp && <Button tone="text" className="mt-1 w-full" icon="back" disabled={journalOp?.status === 'pending'} onClick={() => void saveResult('undo')}>Undo save</Button>}
          </div><Button tone="text" className="mt-1 w-full" onClick={() => go('journal')}>Open journal <Icon name="arrow" size={17}/></Button>
        </article></div>}

        {screen === 'journal' && <div className={narrow}>{back('discover','Back to Discover')}{edition('THE DISCOVERY JOURNAL')}<h1 className={`${heading} mt-2`}>Field notes</h1><p className="mt-2 text-field-muted">Your saved walks and sample postcards. Entries are kept in this browser.</p>
          <div className="mt-4 space-y-2">{saved.length ? saved.map(entry => <button key={entry.date} onClick={() => { setResult(entry); setCompleteBack('journal'); go('complete') }} className={`${border} flex min-h-16 w-full items-center gap-3 p-3 text-left hover:bg-map-land ${focus}`}><Icon name="book"/><span className="min-w-0 flex-1"><strong className="block text-base">{entry.walk.name}</strong><span className="text-sm text-field-muted">{new Date(entry.date).toLocaleDateString('en-IN',{dateStyle:'medium'})} · {entry.visited.length} stops</span></span><Icon name="arrow" size={17}/></button>) : <div className={`${border} p-4`}><h2 className="font-editorial text-xl">A fresh page</h2><p className="my-2 text-field-muted">Finish a trail and save it to start your journal.</p><Button tone="primary" onClick={toPlan}>Plan a trail <Icon name="arrow" size={17}/></Button></div>}</div>
        </div>}

        {screen === 'guide' && <div className="mx-auto max-w-5xl space-y-6 px-4 py-5 sm:px-8 sm:py-8">
          {back('discover','Back to Discover')}{edition('WAYPOINT · HI-FI V2')}<h1 className={heading}>Style guide</h1><p className="text-field-muted">Editorial field-guide tokens and interactive component states for the web prototype.</p>
          <section><h2 className={`${subhead} mb-3`}>Colour tokens</h2><div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{palette.map(([name,value]) => <div key={name} className={`${border} overflow-hidden`}><div className="h-12 border-b border-field-line" style={{background:value}}/><p className="p-2"><strong className="block">{name}</strong><code className="text-sm text-field-muted">{value}</code></p></div>)}</div></section>
          <section className={`${border} space-y-2 p-4`}><h2 className={subhead}>Type hierarchy</h2><p className={heading}>32 · Fraunces SemiBold</p><p className={subhead}>24 · Section heading</p><p className="font-editorial text-xl">20 · Place heading</p><p>16 · Source Sans 3 · Body and controls</p><p className="text-sm text-field-muted">14 · Supporting metadata and map legend</p></section>
          <section className={`${border} space-y-3 p-4`}><h2 className={subhead}>Components and states</h2><p className="text-field-muted">Use a pointer to press controls or Tab to reveal their focus rings. Selected options include a check mark.</p><div className="flex flex-wrap gap-2"><Button tone="primary" onClick={() => notify('Default button pressed.')}>Primary</Button><Button onClick={() => setDialog('location')}>Open dialog</Button><Button disabled>Disabled</Button><Filter active={filter === 'Nature'} onClick={() => setFilter(filter === 'Nature' ? 'All places' : 'Nature')}>Nature</Filter></div><label className="grid gap-1 font-bold">Search input<input className={`${inputClass} ${focus}`} placeholder="Search the sample guide" value={query} onChange={e => setQuery(e.target.value)}/></label><div className="grid grid-cols-2 gap-2"><Tile selected={plan.mode === 'Walking'} onClick={() => setPlan({...plan,mode:'Walking'})}>Walking</Tile><Tile selected={plan.mode === 'Cycling'} onClick={() => setPlan({...plan,mode:'Cycling'})}>Cycling</Tile></div><ul><PlaceRow p={places[0]} open={() => openPlace(1)}/></ul><div className="flex flex-wrap gap-2"><Button onClick={() => go('trail')}>Trail stops & sheet</Button><Button onClick={() => { setDenied(true); setDialog('location') }}>Permission denied</Button><Button onClick={() => { setClosedId(5); setDialog('closed') }}>Closed place</Button><Button onClick={() => { setQuery('no matching place'); setFilter('All places'); go('discover') }}>No results</Button><Button onClick={() => { setPending(featured); setPhase(0); go('build') }}>Loading state</Button></div></section>
          <a className={`inline-flex min-h-12 items-center rounded-lg px-2 font-bold text-field-route ${focus}`} href="/original">Open original prototype <span className="sr-only">in this tab</span></a>
        </div>}
        <footer className="mx-4 flex flex-wrap items-center justify-between gap-x-3 border-t border-field-line pt-2 text-sm text-field-muted sm:mx-7 lg:mx-8"><span>WAYPOINT · Bengaluru sample data</span><button className={`min-h-12 rounded-lg px-2 font-semibold text-field-route ${focus}`} onClick={() => go('guide')}>Style guide</button></footer>
        </div>
      </main>
    </div>

    <nav aria-label="Mobile navigation" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-field-line bg-field-surface pb-[env(safe-area-inset-bottom)] lg:hidden">{nav.map(n => <button key={n.id} aria-current={activeNav === n.id ? 'page' : undefined} onClick={() => goNav(n.id)} className={`flex min-h-[62px] min-w-0 flex-col items-center justify-center gap-1 border-t-[3px] px-0.5 text-sm font-bold ${focus} ${activeNav === n.id ? 'border-field-action bg-field-paper text-field-route' : 'border-transparent text-field-muted hover:bg-field-paper'}`}><Icon name={n.icon} size={19}/>{n.name}</button>)}</nav>
    {toast && <div className="fixed right-4 bottom-[75px] z-40 max-w-[calc(100%-2rem)] rounded-lg border border-field-route bg-field-route px-4 py-3 font-semibold text-field-surface lg:bottom-4" role="status">{toast}</div>}

    {dialog === 'location' && <Modal heading="Set your area" close={() => setDialog(null)}><p className="mb-3 text-field-muted">The demo covers central Bengaluru. You can always choose an area manually.</p>{denied && <div role="alert" className="my-3 rounded-lg border border-field-error bg-field-surface p-3"><strong className="text-field-error">Location permission denied or unavailable</strong><p className="text-field-muted">Choose an area below, or enable location in your browser and try again.</p></div>}<div className="grid gap-2">{['Bengaluru','Cubbon Park','Church Street','Ulsoor'].map(loc => <Button key={loc} className="justify-start" aria-pressed={locationName === loc} icon={locationName === loc ? 'check' : 'pin'} onClick={() => { setLocationName(loc); setDialog(null); if (loc === 'Bengaluru') setQuery(''); else { setFilter('All places'); setQuery(loc === 'Ulsoor' ? 'ulsoor' : loc) } }}>{loc}</Button>)}</div><Button tone="text" icon="target" className="mt-2" onClick={requestLocation}>Use my location</Button></Modal>}
    {(dialog === 'closed' || dialog === 'remix') && <Modal heading={dialog === 'closed' ? 'This place is closed' : 'Compare trail stops'} close={() => setDialog(null)}>
      <p className="text-field-muted">{dialog === 'closed' && <strong className="text-field-error">{place(closedId).name} is closed today. </strong>}Walking times, costs and opening hours are sample estimates.</p>
      {replacement ? <>
        <div className="my-4 grid grid-cols-2 gap-2">{[place(closedId),replacement].map((stop,i) => <section key={stop.id} className={`${border} min-w-0 p-2.5 sm:p-3`}>
          <p className={`${label} text-field-route`}>{i ? 'Alternative' : 'Current stop'}</p><h3 className="mt-1 font-editorial text-xl leading-tight">{stop.name}</h3>
          <dl className="mt-2 divide-y divide-field-line text-sm">{[['Walking time', `${Math.round(leg(remixFrom,stop.id)*15)} min`],['Estimated cost',money(stop.cost)],['Opening hours',stop.id === 5 ? 'Closed today' : stop.hours],['Why this stop',i ? `Nearest unused demo stop from ${remixFrom ? place(remixFrom).name : 'the start'}. ${stop.activity}` : stop.activity]].map(([name,value]) => <div key={name} className="py-1.5"><dt className="font-bold">{name}</dt><dd className="text-field-muted">{value}</dd></div>)}</dl>
          {i === 1 && <Button tone="text" className="-ml-2" onClick={() => { setDialog(null); openPlace(stop.id,screen === 'place' ? placeBack : screen) }}>Details</Button>}
        </section>)}</div>
        <p className="mb-3 text-field-muted"><strong>Trail estimate:</strong> {time(stats.mins)} · {money(stats.total)} · {stats.km.toFixed(1)} km → {time(remixStats.mins)} · {money(remixStats.total)} · {remixStats.km.toFixed(1)} km</p>
      </> : <p className="my-4 text-field-muted">All available sample places are already on this trail.</p>}
      <div className="flex flex-wrap gap-2"><Button tone="primary" disabled={!replacement} onClick={() => { if (!replacement) return; setWalk({...walk,ids:nextIds}); setDialog(null); setExpanded(true); go('trail'); setSelected(replacement.id); notify(`${replacement.name} is now on your trail.`) }}>Accept</Button><Button onClick={() => setDialog(null)}>Keep Current</Button><Button tone="text" icon="back" onClick={() => setDialog(null)}>Cancel</Button></div>
    </Modal>}
    {dialog === 'skip' && current && <Modal heading="Skip this stop?" close={() => setDialog(null)}><p className="mb-3 text-field-muted">Skip {current.name} and recalculate the remaining sample route, time and spend?</p><div className="flex flex-wrap gap-2"><Button tone="primary" onClick={confirmSkip}>Confirm skip</Button><Button onClick={() => setDialog(null)}>Cancel</Button></div></Modal>}
    {dialog === 'end' && <Modal heading="End this exploration?" close={() => setDialog(null)}><p className="mb-3 text-field-muted">The journal summary will include the stops you’ve marked done.</p><div className="flex flex-wrap gap-2"><Button tone="primary" onClick={() => finish()}>End exploration</Button><Button onClick={() => setDialog(null)}>Keep exploring</Button></div></Modal>}
  </div>
}
