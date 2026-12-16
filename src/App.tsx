import { useEffect, useRef, useState, type ReactNode } from 'react'
import { categories, Icon, matchesCategory, money, moods, Photo, place, places, setLivePlaces, time, TrailMap, type Place } from './exploration'
import { fetchCurrentAirQuality, fetchCurrentWeather, fetchNearbyPlaces, fetchRoadRoute, searchLocations, type CurrentAirQuality, type CurrentWeather, type GeoPoint, type LocationResult, type RoadRoute } from './services/liveData'

type View = 'discover' | 'plan' | 'generate' | 'trails' | 'map' | 'journal' | 'profile' | 'live'
type Prefs = { start: string; duration: number; budget: number; interests: string[]; mood: string; mode: string; distance: number; group: string; note: string }
type Trail = { name: string; ids: number[]; prefs: Prefs }
type Entry = { trail: Trail; visited: number[]; date: string; photos: number[]; challenge: boolean; placeSnapshots?: Place[] }
type Message = { text: string; user?: boolean; action?: 'plan' | 'remix' | 'map'; query?: string; id?: number; reason?: string }
const DEFAULT_ORIGIN: GeoPoint = { lat: 12.976, lon: 77.606, label: "Bengaluru · Central search area" }
const starts = [DEFAULT_ORIGIN.label, "My current location"]
const defaultPrefs: Prefs = { start: starts[0], duration: 180, budget: 500, interests: ["Nature", "Food", "Art & Culture"], mood: "Surprise me", mode: "Walking", distance: 5, group: "Solo", note: "" }
const defaultTrail: Trail = { name: "Nearby discoveries", ids: [], prefs: defaultPrefs }
const primary = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#123c81] disabled:bg-[#64768e]'
const secondary = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-line bg-white px-4 py-2.5 text-sm font-semibold text-ink transition-colors hover:border-[#a9bcda] hover:bg-wash disabled:text-muted'
const iconButton = 'inline-grid size-11 shrink-0 place-items-center rounded-xl border border-line bg-white text-ink hover:bg-wash disabled:text-muted'
const textButton = 'inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-bold text-brand hover:bg-wash'
const panel = 'rounded-2xl border border-line bg-white shadow-[0_3px_10px_#182b4708]'
const input = 'min-h-11 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm text-ink placeholder:text-muted'
const title = 'font-display text-[26px] leading-tight font-extrabold tracking-[-.035em] sm:text-[28px]'
const navigation = [{ id: 'discover', name: 'Discover', short: 'Discover', icon: 'compass' }, { id: 'trails', name: 'My Trails', short: 'Trails', icon: 'route' }, { id: 'map', name: 'Explore Map', short: 'Map', icon: 'map' }, { id: 'journal', name: 'Journal', short: 'Journal', icon: 'book' }, { id: 'profile', name: 'Profile', short: 'Profile', icon: 'user' }] as const
const phases = ['Getting your location', 'Finding nearby places', 'Comparing available stops', 'Calculating a road route', 'Preparing your Curiosity Trail']
const remixReasons = ['A stop is closed', 'I have less time', 'Lower my budget', 'I skipped a stop', 'Try a new interest', 'Find somewhere closer']
const examples = ['A relaxed 2-hour walk', 'Find cafés nearby', 'Find a peaceful place']

function useStored<T,>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => { try { const saved = localStorage.getItem(`waypoint-${key}`); return saved ? JSON.parse(saved) as T : initial } catch { return initial } })
  useEffect(() => { try { localStorage.setItem(`waypoint-${key}`, JSON.stringify(value)) } catch { /* storage unavailable */ } }, [key, value])
  return [value, setValue] as const
}

function haversine(a: GeoPoint, b: GeoPoint) {
  const rad = (n: number) => n * Math.PI / 180
  const dLat = rad(b.lat - a.lat), dLon = rad(b.lon - a.lon)
  const h = Math.sin(dLat/2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon/2) ** 2
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1-h))
}

function routeStats(ids: number[], prefs: Prefs, scenic = false, start: GeoPoint = DEFAULT_ORIGIN) {
  let from = start
  const selected = ids.map(id => places.find(p => p.id === id)).filter((p): p is Place => Boolean(p))
  const legs = selected.map(p => {
    const km = haversine(from, { lat: p.lat, lon: p.lon, label: p.name }) * (scenic ? 1.12 : 1)
    from = { lat: p.lat, lon: p.lon, label: p.name }
    return km
  })
  const distance = legs.reduce((a,b) => a+b, 0)
  const speed = ({ Walking: 4.5, Cycling: 11, Driving: 21 } as Record<string, number>)[prefs.mode] || 4.5
  const travel = Math.ceil(distance / speed * 60)
  const fees = selected.map(p => p.cost)
  const listedCost = fees.reduce<number>((sum, fee) => sum + (fee ?? 0), 0)
  const hasUnlistedFee = selected.some(p => p.cost === null)
  const cost = selected.length > 0 && !hasUnlistedFee ? listedCost : null
  return { legs, distance, travel, duration: travel + selected.reduce((sum,p) => sum + p.duration, 0), cost, listedCost }
}

function compose(prefs: Prefs, origin: GeoPoint = DEFAULT_ORIGIN): Trail {
  const moodCat = moods.find(m => m.name === prefs.mood)?.cat
  const maxStops = prefs.duration >= 210 ? 4 : 3
  const selected: number[] = []
  const candidates = [...places].sort((a,b) => {
    const aMatch = prefs.interests.some(cat => matchesCategory(a,cat)) ? 1 : 0
    const bMatch = prefs.interests.some(cat => matchesCategory(b,cat)) ? 1 : 0
    const aMood = moodCat && matchesCategory(a,moodCat) ? 1 : 0
    const bMood = moodCat && matchesCategory(b,moodCat) ? 1 : 0
    return (bMatch * 4 + bMood * 2 - b.km * .15) - (aMatch * 4 + aMood * 2 - a.km * .15)
  })
  for (let pass = 0; pass < maxStops; pass += 1) {
    let chosen: Place | undefined
    let chosenScore = -Infinity
    for (const candidate of candidates) {
      if (selected.includes(candidate.id)) continue
      const nextIds = [...selected, candidate.id]
      const stats = routeStats(nextIds, prefs, false, origin)
      if (stats.distance > prefs.distance || stats.duration > prefs.duration) continue
      if (stats.listedCost > prefs.budget) continue
      const categoryMatch = prefs.interests.some(cat => matchesCategory(candidate,cat)) ? 4 : 0
      const moodMatch = moodCat && matchesCategory(candidate,moodCat) ? 2 : 0
      const variety = new Set(nextIds.map(id => place(id).category)).size
      const score = categoryMatch + moodMatch + variety * 1.5 - stats.distance * .8 - candidate.duration * .02
      if (score > chosenScore) { chosen = candidate; chosenScore = score }
    }
    if (!chosen) break
    selected.push(chosen.id)
  }
  const name = prefs.mood === 'Slow & calm' ? 'A Nearby Slow Escape' : prefs.interests.includes('Food') && prefs.interests.includes('Nature') ? 'The Nearby Green & Bean Loop' : prefs.interests.includes('Art & Culture') ? 'The Creative Quarter' : 'Nearby, Off Script'
  return { name, ids: selected, prefs }
}

function readPrompt(text: string, base: Prefs): Prefs {
  const q = text.toLowerCase()
  const hour = q.match(/(\d+(?:\.\d+)?|one|two|three|four|half)[ -]*(?:hours?|hrs?|h\b)/)
  const minutes = q.match(/(\d+)[ -]*(?:minutes?|mins?)/)
  const nums: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, half: .5 }
  const cost = q.match(/(?:₹|inr\s*|rs\.?\s*|under\s+|budget(?:\s+of)?\s+)(\d[\d,]*)/)
  const aliases = [/caf[eé]|coffee|food|brew/, /art|mural|culture|heritage|museum/, /nature|peace|relax|calm|park|green/, /photo|camera|sunset|lake/, /hidden|book|quiet|surprise/, /shop|market/, /adventure|active/]
  const interests = categories.filter((_,i) => aliases[i].test(q)).map(c => c.name)
  const mode = /cycl|bik(e|ing)/.test(q) ? 'Cycling' : /drive|driving|car\b/.test(q) ? 'Driving' : /walk/.test(q) ? 'Walking' : base.mode
  const start = /current location|near me|from here/.test(q) ? starts[1] : base.start
  const maxKm = q.match(/(\d+(?:\.\d+)?)\s*km/)
  return { ...base, note: text, duration: minutes ? Math.max(10, +minutes[1]) : hour ? Math.round((nums[hour[1]] ?? +hour[1]) * 60) : /quick/.test(q) ? 60 : base.duration, budget: /free|no spend/.test(q) ? 0 : cost ? Number(cost[1].replaceAll(',', '')) : base.budget, interests: interests.length ? interests : base.interests, mood: /peace|calm|relax|slow/.test(q) ? 'Slow & calm' : /spontan|surprise/.test(q) ? 'Surprise me' : base.mood, mode, start, distance: maxKm ? +maxKm[1] : base.distance, group: /group|friends|four people/.test(q) ? 'Group' : /solo|alone/.test(q) ? 'Solo' : base.group }
}


function Section({ label, detail, action, children }: { label: string; detail?: string; action?: ReactNode; children: ReactNode }) {
  return <section><div className="mb-4 flex flex-wrap items-end justify-between gap-x-3 gap-y-1"><div><h2 className={title}>{label}</h2>{detail && <p className="mt-1 text-sm leading-6 text-muted">{detail}</p>}</div>{action}</div>{children}</section>
}

function Stat({ icon, value, label }: { icon: string; value: ReactNode; label: string }) {
  return <div className="flex min-w-0 items-center gap-2.5 p-3 sm:p-4"><span className="grid size-9 shrink-0 place-items-center rounded-xl bg-wash text-brand"><Icon name={icon} size={17} /></span><div className="min-w-0"><strong className="block font-display text-base font-extrabold sm:text-lg">{value}</strong><span className="text-sm text-muted">{label}</span></div></div>
}

function PlaceCard({ p, saved, onSave, onOpen }: { p: Place; saved: boolean; onSave: () => void; onOpen: () => void }) {
  const cat = categories.find(c => c.name === p.category)
  return <article className={`${panel} group relative overflow-hidden`}>
    <button onClick={onOpen} aria-label={`View ${p.name}`} className="block w-full text-left">
      <div className="overflow-hidden"><Photo id={p.id} className="h-[151px] w-full transition-transform duration-500 group-hover:scale-105 md:h-[154px] xl:h-[166px]" /></div>
      <div className="space-y-2.5 p-4"><div className="flex flex-wrap items-center justify-between gap-1.5"><span className={`rounded-md px-2 py-1 text-xs font-bold ${cat?.tone}`}>{p.category}</span><span className="text-xs font-semibold text-muted">{p.rating === "Not rated" ? "No verified rating" : `★ ${p.rating}`}</span></div>
      <h3 className="font-display text-[17px] leading-snug font-extrabold tracking-tight">{p.name}</h3>
      <div className="flex flex-wrap justify-between gap-1 border-t border-line pt-2.5 text-sm text-muted"><span className="flex items-center gap-1"><Icon name="pin" size={15} />{p.km.toFixed(1)} km away</span><span className="font-semibold text-ink">{money(p.cost)}</span></div></div>
    </button>
    <button aria-label={`${saved ? 'Unsave' : 'Save'} ${p.name}`} aria-pressed={saved} onClick={onSave} className="absolute right-2.5 top-2.5 grid size-11 place-items-center rounded-full bg-white text-brand shadow-md hover:bg-wash"><Icon name="bookmark" size={18} filled={saved}/></button>
  </article>
}

function Modal({ title: heading, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { const dialog = ref.current; dialog?.showModal(); return () => dialog?.close() }, [])
  return <dialog ref={ref} aria-labelledby="modal-title" onCancel={e => { e.preventDefault(); onClose() }} onClick={e => { if (e.target === e.currentTarget) onClose() }} className="fixed inset-x-0 bottom-0 m-0 max-h-[90dvh] w-full max-w-none overflow-auto rounded-t-3xl border border-line bg-white text-ink shadow-2xl backdrop:bg-[#101b32]/45 sm:inset-0 sm:m-auto sm:w-[min(92vw,620px)] sm:rounded-3xl">
    <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-line bg-white px-5 py-3"><h2 id="modal-title" className="font-display text-xl font-extrabold">{heading}</h2><button className={iconButton} aria-label="Close dialog" onClick={onClose}><Icon name="x" /></button></div>
    <div className="p-5">{children}</div>
  </dialog>
}

export default function App() {
  const [shared] = useState(() => {
    const params = new URLSearchParams(location.search)
    const ids = params.get('stops')?.split(',').map(Number).filter(Number.isSafeInteger) || []
    return ids.length ? { ...defaultTrail, name: (params.get('trail') || "Shared nearby trail").slice(0,80), ids: [...new Set(ids)] } : null
  })
  const [view, setView] = useState<View>('discover')
  const [storedTrail, storeTrail] = useStored<Trail>('working-trail', defaultTrail)
  const [savedPlaces, setSavedPlaces] = useStored<number[]>('saved-places', [])
  const [savedTrails, setSavedTrails] = useStored<Trail[]>('saved-trails', [])
  const [history, setHistory] = useStored<Entry[]>('history', [])
  const [profile, setProfile] = useStored('preferences', { name: 'Explorer', prefs: defaultPrefs, reminders: false, sharing: false, largeMap: false })
  const [origin, setOrigin] = useState<GeoPoint>(DEFAULT_ORIGIN)
  const [locationStatus, setLocationStatus] = useState("Using the central Bengaluru search area")
  const [locationError, setLocationError] = useState("")
  const [locationQuery, setLocationQuery] = useState("")
  const [locationResults, setLocationResults] = useState<LocationResult[]>([])
  const [locationSearchLoading, setLocationSearchLoading] = useState(false)
  const [locationSearchError, setLocationSearchError] = useState("")
  const [livePlaces, setLivePlacesState] = useState<Place[]>([])
  const validIds = new Set(livePlaces.map(p => p.id))
  const trail: Trail = { ...storedTrail, ids: storedTrail.ids.filter(id => validIds.has(id)) }
  const [placesLoading, setPlacesLoading] = useState(true)
  const [placesError, setPlacesError] = useState("")
  const [placesCached, setPlacesCached] = useState(false)
  const [placesTimestamp, setPlacesTimestamp] = useState<string | null>(null)
  const [placesRefreshNonce, setPlacesRefreshNonce] = useState(0)
  const [weather, setWeather] = useState<CurrentWeather | null>(null)
  const [weatherLoading, setWeatherLoading] = useState(true)
  const [weatherError, setWeatherError] = useState("")
  const [airQuality, setAirQuality] = useState<CurrentAirQuality | null>(null)
  const [airQualityLoading, setAirQualityLoading] = useState(true)
  const [airQualityError, setAirQualityError] = useState("")
  const [routeData, setRouteData] = useState<{ key: string; route: RoadRoute } | null>(null)
  const [routeLoading, setRouteLoading] = useState(false)
  const [routeError, setRouteError] = useState("")
  const [session, setSession] = useStored('session', { visited: [] as number[], skipped: [] as number[], photos: [] as number[], active: false, paused: false, challenge: false })
  const [draft, setDraft] = useState<Prefs>(profile.prefs)
  const [step, setStep] = useState(0)
  const [phase, setPhase] = useState(0)
  const [generation, setGeneration] = useState<Trail | null>(null)
  const [query, setQuery] = useState('')
  const [placeSearch, setPlaceSearch] = useState('')
  const [cat, setCat] = useState('')
  const [mood, setMood] = useState('')
  const [sort, setSort] = useState('Name A–Z')
  const [all, setAll] = useState(false)
  const [selected, setSelected] = useState<number | undefined>()
  const [detail, setDetail] = useState<number | null>(null)
  const [modal, setModal] = useState<'location' | 'remix' | 'share' | 'end' | null>(null)
  const [replace, setReplace] = useState<number | undefined>()
  const [reason, setReason] = useState(remixReasons[0])
  const [skipUndo, setSkipUndo] = useState<{ id: number; trailIds: number[]; skippedIds: number[] } | null>(null)
  const [skipDialog, setSkipDialog] = useState<number | null>(null)
  const [remixInterest, setRemixInterest] = useState('Nature')
  const [mapList, setMapList] = useState(false)
  const [scenic, setScenic] = useState(false)
  const [toast, setToast] = useState('')
  const toastTimer = useRef<number | undefined>(undefined)
  const [chat, setChat] = useState(false)
  const [chatInput, setChatInput] = useState('')
  const [messages, setMessages] = useState<Message[]>([{ text: 'Ask for nearby places, help adapting a trail, or an explanation of the route. Recommendations use the live places currently loaded from OpenStreetMap.' }])
  const chatLog = useRef<HTMLDivElement>(null)
  const headingRef = useRef<HTMLDivElement>(null)
  const chatToggle = useRef<HTMLButtonElement>(null)
  const chatField = useRef<HTMLInputElement>(null)
  const remaining = trail.ids.filter(id => !session.visited.includes(id))
  const lastVisited = [...session.visited].reverse().find(id => validIds.has(id))
  const lastVisitedPlace = lastVisited ? livePlaces.find(p => p.id === lastVisited) : undefined
  const liveOrigin: GeoPoint = lastVisitedPlace ? { lat: lastVisitedPlace.lat, lon: lastVisitedPlace.lon, label: lastVisitedPlace.name } : origin
  const activeRouteIds = view === 'live' ? remaining : trail.ids.filter(id => validIds.has(id))
  const activeRouteOrigin = view === 'live' ? liveOrigin : origin
  const routeKey = `${activeRouteIds.join(",")}|${activeRouteOrigin.lat.toFixed(5)},${activeRouteOrigin.lon.toFixed(5)}|${trail.prefs.mode}`
  const matchingRoute = routeData?.key === routeKey ? routeData.route : null
  const statsBase = routeStats(trail.ids.filter(id => validIds.has(id)), trail.prefs, scenic, origin)
  const stats = matchingRoute && view !== 'live' ? {
    ...statsBase,
    legs: matchingRoute.legs.map(leg => leg.distanceKm),
    distance: matchingRoute.distanceKm,
    travel: matchingRoute.durationMinutes,
    duration: matchingRoute.durationMinutes + trail.ids.reduce((sum,id) => sum + (livePlaces.find(p => p.id === id)?.duration || 0),0),
  } : statsBase
  const liveBase = routeStats(remaining, trail.prefs, scenic, liveOrigin)
  const liveStats = matchingRoute && view === 'live' ? {
    ...liveBase,
    legs: matchingRoute.legs.map(leg => leg.distanceKm),
    distance: matchingRoute.distanceKm,
    travel: matchingRoute.durationMinutes,
    duration: matchingRoute.durationMinutes + remaining.reduce((sum,id) => sum + (livePlaces.find(p => p.id === id)?.duration || 0),0),
  } : liveBase
  const current = remaining[0] ? livePlaces.find(p => p.id === remaining[0]) : undefined
  const upcoming = remaining[1] ? livePlaces.find(p => p.id === remaining[1]) : undefined
  const progress = trail.ids.length ? Math.round(trail.ids.filter(id => session.visited.includes(id)).length / trail.ids.length * 100) : 0
  const trailKey = (t: Trail) => `${t.name}:${t.ids.join(',')}`
  const isSavedTrail = savedTrails.some(t => trailKey(t) === trailKey(trail))

  useEffect(() => {
    const controller = new AbortController()
    let active = true
    setPlacesLoading(true)
    setPlacesError("")
    fetchNearbyPlaces(origin, { signal: controller.signal, forceRefresh: placesRefreshNonce > 0 })
      .then(result => {
        if (!active) return
        setLivePlaces(result.places)
        setLivePlacesState(result.places)
        setSkipUndo(null)
        setPlacesCached(result.cached)
        setPlacesTimestamp(result.dataTimestamp)
        setPlacesLoading(false)
        if (!result.places.length) {
          setLivePlaces([])
          setLivePlacesState([])
          setPlacesError("No named places were returned for this area. Try moving the search point or refreshing.")
          return
        }
        const available = new Set(result.places.map(p => p.id))
        const sharedIds = shared?.ids.filter(id => available.has(id)) || []
        const storedIds = storedTrail.ids.filter(id => available.has(id))
        const recommended = compose(profile.prefs, origin).ids
        const ids = sharedIds.length ? sharedIds : storedIds.length ? storedIds : recommended
        const nextTrail = { ...storedTrail, name: sharedIds.length ? shared?.name || storedTrail.name : storedIds.length ? storedTrail.name : "Nearby discoveries", ids }
        storeTrail(nextTrail)
        setSession(s => ({ ...s, visited: s.visited.filter(id => available.has(id)), skipped: s.skipped.filter(id => available.has(id)), photos: s.photos.filter(id => available.has(id)) }))
        // Saved places, saved trails, and historical visits are retained across search areas.
        if (sharedIds.length) setView("trails")
      })
      .catch(error => {
        if (!active || error?.name === "AbortError") return
        setPlacesError(error instanceof Error ? error.message : "Nearby places could not be loaded.")
        setPlacesLoading(false)
        setLivePlaces([])
        setLivePlacesState([])
      })
    return () => { active = false; controller.abort() }
  }, [origin.lat, origin.lon, placesRefreshNonce])

  useEffect(() => {
    const controller = new AbortController()
    let active = true
    setWeatherLoading(true)
    setWeatherError("")
    fetchCurrentWeather(origin, controller.signal)
      .then(result => { if (active) setWeather(result) })
      .catch(error => { if (active && error?.name !== "AbortError") setWeatherError(error instanceof Error ? error.message : "Weather is unavailable.") })
      .finally(() => { if (active) setWeatherLoading(false) })
    setAirQualityLoading(true)
    setAirQualityError("")
    fetchCurrentAirQuality(origin, controller.signal)
      .then(result => { if (active) setAirQuality(result) })
      .catch(error => { if (active && error?.name !== "AbortError") setAirQualityError(error instanceof Error ? error.message : "Air quality is unavailable.") })
      .finally(() => { if (active) setAirQualityLoading(false) })
    return () => { active = false; controller.abort() }
  }, [origin.lat, origin.lon])

  useEffect(() => {
    const ids = activeRouteIds.filter(id => validIds.has(id))
    const key = `${ids.join(",")}|${activeRouteOrigin.lat.toFixed(5)},${activeRouteOrigin.lon.toFixed(5)}|${trail.prefs.mode}`
    if (ids.length === 0) { setRouteData(null); setRouteError(""); setRouteLoading(false); return }
    if (trail.prefs.mode === "Public Transport") {
      setRouteData(null)
      setRouteError("Public-transport directions are not available from the current routing provider. Showing straight-line distance estimates.")
      setRouteLoading(false)
      return
    }
    const points = [activeRouteOrigin, ...ids.map(id => {
      const p = livePlaces.find(item => item.id === id)!
      return { lat: p.lat, lon: p.lon, label: p.name }
    })]
    const controller = new AbortController()
    setRouteLoading(true)
    setRouteError("")
    fetchRoadRoute(points, trail.prefs.mode, controller.signal)
      .then(result => { if (!controller.signal.aborted) { setRouteData({ key, route: result }); setRouteLoading(false) } })
      .catch(error => { if (!controller.signal.aborted && error?.name !== "AbortError") { setRouteData(null); setRouteError(error instanceof Error ? error.message : "Road routing is unavailable."); setRouteLoading(false) } })
    return () => controller.abort()
  }, [view, trail.ids.join(","), remaining.join(","), origin.lat, origin.lon, liveOrigin.lat, liveOrigin.lon, trail.prefs.mode, livePlaces.length])

  async function searchLocationOptions() {
    if (locationQuery.trim().length < 2) { setLocationSearchError("Enter at least two characters."); return }
    setLocationSearchLoading(true)
    setLocationSearchError("")
    try {
      const results = await searchLocations(locationQuery)
      setLocationResults(results)
      if (!results.length) setLocationSearchError("No matching locations were found.")
    } catch (error) {
      setLocationSearchError(error instanceof Error ? error.message : "Location search is unavailable.")
    } finally {
      setLocationSearchLoading(false)
    }
  }

  function chooseSearchLocation(item: LocationResult) {
    setOrigin({ lat: item.lat, lon: item.lon, label: item.label })
    setLocationStatus(`Searching near ${item.label}`)
    setLocationError("")
    setLocationResults([])
    setLocationQuery("")
    setModal(null)
    notify(`Search location changed to ${item.label}. Refreshing live places and conditions.`)
  }

  function requestCurrentLocation() {
    setLocationError("")
    if (!navigator.geolocation) { setLocationError("This browser does not provide location access."); return }
    setLocationStatus("Waiting for location permission…")
    navigator.geolocation.getCurrentPosition(
      position => {
        const next: GeoPoint = { lat: position.coords.latitude, lon: position.coords.longitude, label: "Your current location" }
        setOrigin(next)
        setLocationStatus("Using your current device location")
        setProfile(prev => ({ ...prev, prefs: { ...prev.prefs, start: starts[1] } }))
        setDraft(prev => ({ ...prev, start: starts[1] }))
        setModal(null)
        notify("Location updated. Refreshing nearby places and weather.")
      },
      error => {
        setLocationStatus("Using the central Bengaluru search area")
        setLocationError(error.code === error.PERMISSION_DENIED ? "Location permission was denied. You can continue with the Bengaluru search area." : "Your current location could not be read. Try again or continue with Bengaluru.")
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 },
    )
  }

  function notify(text: string) { setToast(text); window.clearTimeout(toastTimer.current); toastTimer.current = window.setTimeout(() => setToast(''), 3200) }
  function go(next: View) { setView(next); setSelected(undefined); window.scrollTo({ top: 0 }); window.requestAnimationFrame(() => headingRef.current?.focus({ preventScroll: true })) }
  function setTrail(t: Trail) { storeTrail(t); setSession({ visited: [], skipped: [], photos: [], active: false, paused: false, challenge: false }); setScenic(false); setSkipUndo(null) }
  function plan(text = '') { setChat(false); setDraft(text ? readPrompt(text, profile.prefs) : profile.prefs); setStep(0); go('plan') }
  function startGeneration(prefs: Prefs) {
    if (placesLoading) { notify("Nearby places are still loading. Try again when the search finishes."); return }
    if (placesError || livePlaces.length === 0) { notify("No live nearby places are available yet. Refresh the place search or change your location."); return }
    if (prefs.mode === "Public Transport") { notify("Public-transport routing is not connected yet. Choose walking, cycling or driving."); return }
    const next = compose(prefs, origin)
    if (!next.ids.length) { notify("No live places fit those limits. Try more time, a wider distance, or a higher budget."); return }
    setGeneration(next)
    setDraft(prefs)
    setPhase(0)
    go('generate')
  }
  useEffect(() => {
    if (view !== 'generate' || !generation) return
    const interval = window.setInterval(() => setPhase(p => Math.min(p+1, phases.length-1)), 470)
    const done = window.setTimeout(() => {
      if (generation.ids.length) { setTrail(generation); go('trails'); notify('Your Curiosity Trail is ready.') }
      else { setStep(1); go('plan'); notify('No live place fits those limits. Try more time or a wider distance.') }
      setGeneration(null)
    }, 2480)
    return () => { window.clearInterval(interval); window.clearTimeout(done) }
  }, [view, generation])
  useEffect(() => {
    if (profile.prefs.mode === "Public Transport") {
      const prefs = { ...profile.prefs, mode: "Walking" }
      setProfile(prev => ({ ...prev, prefs }))
      setDraft(prev => ({ ...prev, mode: "Walking" }))
    }
  }, [profile.prefs.mode])

  useEffect(() => { if (chat) { chatField.current?.focus() } }, [chat])
  useEffect(() => { chatLog.current?.scrollTo({ top: chatLog.current.scrollHeight }) }, [messages, chat])

  function savePlace(id: number) { const exists = savedPlaces.includes(id); setSavedPlaces(prev => exists ? prev.filter(n => n !== id) : [...prev,id]); notify(exists ? 'Place removed from your Journal.' : 'Place saved to your Journal.') }
  function saveTrail() { setSavedTrails(prev => isSavedTrail ? prev.filter(t => trailKey(t) !== trailKey(trail)) : [trail,...prev]); notify(isSavedTrail ? 'Trail removed from your saved list.' : 'Trail saved to My Trails.') }
  function addPlace(id: number) { const item = livePlaces.find(p => p.id === id); if (!item) { notify("This place is no longer in the current search. Refresh nearby places."); return } if (trail.ids.includes(id)) { notify('This place is already on your trail.'); return } storeTrail({ ...trail, ids: [...trail.ids,id] }); setSkipUndo(null); notify(`${item.name} added to your trail.`) }
  function removePlace(id: number, skip = false) {
    if (skip) { setSkipDialog(id); return }
    storeTrail({ ...trail, ids: trail.ids.filter(n => n !== id) })
    setSkipUndo(null)
    if (selected === id) setSelected(undefined)
    notify('Stop removed. Your route is updated.')
  }
  function confirmSkip() {
    if (skipDialog === null) return
    const id = skipDialog
    setSkipUndo({ id, trailIds: [...trail.ids], skippedIds: [...session.skipped] })
    storeTrail({ ...trail, ids: trail.ids.filter(n => n !== id) })
    setSession(s => ({ ...s, skipped: [...new Set([...s.skipped,id])] }))
    setSkipDialog(null)
    if (selected === id) setSelected(undefined)
    notify(`${livePlaces.find(p => p.id === id)?.name || "Stop"} skipped. Route and estimates updated.`)
  }
  function undoSkip() {
    if (!skipUndo) return
    storeTrail({ ...trail, ids: [...skipUndo.trailIds] })
    setSession(s => ({ ...s, skipped: [...skipUndo.skippedIds] }))
    setSkipUndo(null)
    notify(`${livePlaces.find(p => p.id === skipUndo.id)?.name || "Stop"} restored. Route and estimates recalculated.`)
  }
  function move(id: number, direction: number) { const ids = [...trail.ids], i = ids.indexOf(id), j = i + direction; if (j < 0 || j >= ids.length) return; [ids[i],ids[j]] = [ids[j],ids[i]]; storeTrail({ ...trail,ids }); setSkipUndo(null); notify('Stop order and route updated.') }
  function mark(id: number, toggle = false) { const exists = session.visited.includes(id); setSession(s => ({ ...s, visited: exists && toggle ? s.visited.filter(n => n !== id) : [...new Set([...s.visited,id])] })); setSkipUndo(null); notify(exists && toggle ? 'Stop marked not visited.' : 'Stop marked visited.') }
  function openRemix(id?: number, why = remixReasons[0]) { setReplace(id ?? (view === 'live' ? current?.id : trail.ids.find(n => !session.visited.includes(n)))); setReason(why); setModal('remix') }
  function launch() { setSession(s => ({ ...s, active: true, paused: false })); go('live') }
  function finish() {
    if (session.visited.length || session.challenge) setHistory(items => [{ trail, visited: session.visited, photos: [], challenge: session.challenge, date: new Date().toISOString(), placeSnapshots: session.visited.map(id => livePlaces.find(p => p.id === id)).filter((p): p is Place => Boolean(p)) }, ...items])
    setSession({ visited: [], skipped: [], photos: [], active: false, paused: false, challenge: false }); setSkipUndo(null); setSkipDialog(null); setModal(null); go('journal'); notify(session.visited.length || session.challenge ? 'Exploration recorded in your Journal.' : 'Exploration ended.')
  }
  function send(text: string) {
    const q = text.trim()
    if (!q) return
    const lower = q.toLowerCase()
    const intent = readPrompt(q, trail.prefs)
    let response: Message

    if (!livePlaces.length) {
      response = { text: "Nearby places have not loaded yet. Refresh the search or allow location access, then ask again." }
    } else if (/bus|metro|public transport/.test(lower)) {
      response = { text: "Live public-transport routing is not connected yet. WAYPOINT currently supports walking, cycling and driving routes." }
    } else if (/replac|cheaper|closed|less time|shorten|lower.*budget|remix/.test(lower)) {
      const index = /second|stop 2/.test(lower) ? 1 : /third|stop 3/.test(lower) ? 2 : Math.max(0, trail.ids.findIndex(id => !session.visited.includes(id)))
      const id = trail.ids[index]
      const placeName = id ? livePlaces.find(item => item.id === id)?.name : undefined
      response = { text: `Let's compare nearby alternatives${placeName ? ` for ${placeName}` : " for your trail"}. The comparison uses current OpenStreetMap place records.`, action: "remix", id, reason: /cheap|budget|free/.test(lower) ? remixReasons[2] : /time|shorten/.test(lower) ? remixReasons[1] : remixReasons[0] }
    } else if (/why|explain/.test(lower) && trail.ids.length) {
      const named = livePlaces.find(item => trail.ids.includes(item.id) && lower.includes(item.name.toLowerCase()))
      const p = named || livePlaces.find(item => item.id === trail.ids[0])
      response = p ? { text: `${p.name} is listed as ${p.category.toLowerCase()}. Suggested visit: ${time(p.duration)}. Listed fee: ${money(p.cost)}. Opening hours: ${p.hours}. Some records are incomplete.`, action: "map" } : { text: "I cannot find that stop in the current nearby-place result. Refresh the place search first." }
    } else if (/plan|trail|hour|minute|under|₹|budget|group|walk/.test(lower)) {
      const result = compose(intent, origin)
      response = { text: result.ids.length ? `I found ${result.ids.length} nearby places: ${result.ids.map(id => livePlaces.find(p => p.id === id)?.name || "Place").join(", ")}. Some places do not publish fees or opening hours, so check those details before visiting.` : "No nearby places fit those limits. Try more time, a wider distance, or another interest.", action: "plan", query: q }
    } else {
      const p = [...livePlaces].sort((a,b) => a.km - b.km).find(item => intent.interests.some(c => matchesCategory(item,c))) || livePlaces[0]
      response = { text: `Try ${p.name} in ${p.area}. ${p.desc} It is ${p.km.toFixed(1)} km from your search point. Listed fee: ${money(p.cost)}.`, id: p.id }
    }
    setMessages(prev => [...prev, { text: q, user: true }, response])
    setChatInput("")
  }

  const statusLabel = (p: Place) => p.hours === "Not listed" ? "Hours not listed" : "Hours listed by OpenStreetMap"
  const cards = (items: Place[]) => <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-3">{items.map(p => <PlaceCard key={p.id} p={p} saved={savedPlaces.includes(p.id)} onSave={() => savePlace(p.id)} onOpen={() => setDetail(p.id)} />)}</div>
  const sectionHead = (eyebrow: string, name: string, description: string, actions?: ReactNode) => <div className="mb-6 flex flex-wrap items-end justify-between gap-4"><div><p className="mb-2 text-sm font-bold text-brand">{eyebrow}</p><h1 className="font-display text-3xl leading-tight font-extrabold tracking-[-.04em] sm:text-[40px]">{name}</h1><p className="mt-2 max-w-[65ch] leading-6 text-muted">{description}</p></div>{actions && <div className="flex flex-wrap gap-2">{actions}</div>}</div>
  const toggleInterest = (prefs: Prefs, interest: string) => ({ ...prefs, interests: prefs.interests.includes(interest) ? prefs.interests.filter(i => i !== interest) : [...prefs.interests,interest] })
  const pills = <div className="flex flex-wrap gap-2">{categories.map(c => <button key={c.name} aria-pressed={cat === c.name} className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-3 font-semibold ${cat === c.name ? 'border-brand bg-wash text-brand' : 'border-line bg-white hover:bg-wash'}`} onClick={() => { setCat(cat === c.name ? '' : c.name); setMood('') }}><span className={`grid size-7 place-items-center rounded-full ${c.tone}`}><Icon name={c.icon} size={15}/></span>{c.name}</button>)}</div>

  function mapCard(ids: number[], large = false, active = false, preview = false) {
    const p = selected && ids.includes(selected) ? livePlaces.find(item => item.id === selected) : undefined
    return <div className={`${panel} overflow-hidden`}>
      {!large && <div className="flex min-h-[63px] items-center justify-between gap-2 px-4"><div className="flex items-center gap-2.5"><span className="grid size-9 place-items-center rounded-xl bg-wash text-brand"><Icon name="map" size={18}/></span><div><h3 className="font-display text-base font-extrabold">{preview ? 'Around you' : 'Route preview'}</h3><p className="text-sm text-muted">{preview ? origin.label : trail.prefs.start}</p></div></div><button className="grid size-11 place-items-center rounded-lg text-brand hover:bg-wash" aria-label="Open full map" onClick={() => go('map')}><Icon name="expand" size={17}/></button></div>}
      <TrailMap ids={ids} selected={selected} onSelect={setSelected} roomy={large || profile.largeMap} scenic={scenic} live={active} center={active ? liveOrigin : origin} routeCoordinates={matchingRoute?.coordinates || []} />
      {p && <div className="flex flex-wrap items-center gap-3 border-t border-line p-3"><Photo key={p.id} id={p.id} className="size-12 rounded-lg"/><div className="min-w-0 flex-1"><strong>{p.name}</strong><p className="text-sm text-muted">{p.category} · {money(p.cost)}</p></div><button className={textButton} onClick={() => setDetail(p.id)}>Details <Icon name="chevron" size={16}/></button>{preview && <button className={textButton} onClick={() => setSelected(undefined)}>Clear</button>}</div>}
      {!p && preview && <button className="flex min-h-11 w-full items-center justify-between gap-2 border-t border-line px-4 py-2 text-sm font-bold text-brand hover:bg-wash" onClick={() => go('map')}>Explore the map <Icon name="arrow" size={17}/></button>}
    </div>
  }

  function trailCards(items: { name: string; ids: number[]; label?: string; prefs?: Prefs }[]) {
    return <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{items.map((item,i) => { const prefs = item.prefs || profile.prefs; const info = routeStats(item.ids,prefs); return <button onClick={() => { setTrail({ name: item.name, ids: item.ids, prefs }); go('trails') }} key={`${item.name}-${i}`} className={`${panel} flex min-h-[108px] items-center gap-3 p-3 text-left hover:border-[#86a8d7]`}><Photo id={item.ids[0]} className="size-[76px] shrink-0 rounded-xl"/><div className="min-w-0 flex-1"><h3 className="font-display text-base font-extrabold">{item.name}</h3><p className="mt-1 text-sm text-muted">{item.label || `${item.ids.length} stops · ${time(info.duration)} · ${money(info.cost)}`}</p></div><span className="text-brand"><Icon name="chevron" size={17}/></span></button> })}</div>
  }

  const searchTerm = placeSearch.trim().toLocaleLowerCase()
  const listed = livePlaces.filter(p => (!cat || matchesCategory(p,cat)) && (!searchTerm || [p.name,p.category,p.area,p.desc].join(' ').toLocaleLowerCase().includes(searchTerm))).sort((a,b) => {
    if (sort === 'Closest') return a.km - b.km
    if (sort === 'Shortest visit') return a.duration - b.duration
    if (sort === 'Lowest listed cost') return (a.cost ?? Number.POSITIVE_INFINITY) - (b.cost ?? Number.POSITIVE_INFINITY)
    return a.name.localeCompare(b.name)
  })
  const shown = all || cat || searchTerm ? listed : listed.slice(0,6)
  const navActive = view === 'live' || view === 'generate' ? 'trails' : view === 'plan' ? 'discover' : view
  const profileInitials = profile.name.trim().split(/\s+/).slice(0,2).map(n => n[0]).join('').toUpperCase() || 'WP'
  const shareLink = `${location.origin}${location.pathname}?${new URLSearchParams({ trail: trail.name, stops: trail.ids.join(',') })}`

  return <div className="min-h-screen pb-26 md:pb-10">
    <header className="sticky top-0 z-30 border-b border-line bg-white">
      <div className="mx-auto flex h-[73px] max-w-[1512px] items-center justify-between gap-3 px-4 sm:px-7 lg:px-10 xl:px-12">
        <button className="flex min-h-11 items-center gap-2.5 rounded-lg text-left" onClick={() => go('discover')} aria-label="Waypoint home"><span className="grid size-9 place-items-center rounded-[11px] bg-brand text-white"><Icon name="compass" size={22}/></span><span className="font-display text-[19px] font-extrabold tracking-[.10em]">WAYPOINT</span></button>
        <nav aria-label="Main navigation" className="hidden items-center gap-0.5 md:flex lg:gap-2">{navigation.map(n => <button key={n.id} aria-current={navActive === n.id ? 'page' : undefined} onClick={() => go(n.id)} className={`inline-flex min-h-11 items-center gap-1.5 rounded-xl px-2 text-sm font-semibold lg:px-3 ${navActive === n.id ? 'bg-wash text-brand' : 'text-muted hover:bg-paper'}`}><Icon name={n.icon} size={17}/>{n.name}</button>)}</nav>
        <div className="flex items-center gap-2.5"><button className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-line px-2.5 font-semibold text-ink hover:bg-wash sm:px-3" onClick={() => setModal('location')}><span className="text-brand"><Icon name="pin" size={17}/></span><span>{origin.label.length > 19 ? "My location" : origin.label}</span><Icon name="down" size={14}/></button><button aria-label="Open profile" onClick={() => go('profile')} className="hidden size-11 place-items-center rounded-full bg-[#eaf0fb] font-bold text-brand hover:bg-wash lg:grid">{profileInitials}</button></div>
      </div>
    </header>
    <main ref={headingRef} tabIndex={-1} className="mx-auto max-w-[1512px] space-y-8 px-4 pt-6 outline-none sm:px-7 sm:pt-8 lg:px-10 xl:px-12">
      {view === 'discover' && <>
        <section className="relative isolate overflow-hidden rounded-[26px] bg-[#152e2d] text-white shadow-[0_8px_28px_#1c362327]">
          <div className="absolute inset-0 -z-20 bg-[radial-gradient(circle_at_76%_22%,#496d59,#152e2d_63%)]" />
          <div className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,#102622_0%,#132a25e8_30%,#152e2675_62%,#10262215_100%)] max-sm:bg-[linear-gradient(90deg,#102622f5,#1026229e)]" />
          <div className="relative max-w-[740px] px-5 py-7 sm:px-10 sm:py-9 lg:px-12 lg:py-10">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/35 bg-[#142d27]/80 px-3 py-1.5 text-xs font-bold tracking-[.12em] text-white"><span className="size-1.5 rounded-full bg-[#94e2ae]"/> THE CITY IS YOURS TO EXPLORE</div>
            <h1 className="font-display text-[38px] leading-[1.03] font-extrabold tracking-[-.055em] sm:text-[54px] lg:text-[61px]">Beyond Directions.<br/><span className="text-[#c8efcf]">Into Discovery.</span></h1>
            <p className="mt-4 max-w-[460px] text-sm leading-6 text-[#edf7f0] sm:text-base">Discover named places around your search location and build a trail around what you love. Nearby place records are fetched live.</p>
            <form onSubmit={e => { e.preventDefault(); plan(query.trim()) }} className="mt-5 flex flex-wrap items-center gap-2 rounded-[15px] bg-white p-1.5 text-ink shadow-lg sm:flex-nowrap">
              <span className="ml-3 text-brand"><Icon name="sparkle" size={20}/></span>
              <input aria-label="Where should curiosity take you?" placeholder="Where should curiosity take you?" className="min-h-11 min-w-0 flex-1 rounded-lg px-1.5 text-sm placeholder:text-muted sm:text-base" value={query} onChange={e => setQuery(e.target.value)} />
              <button className={`${primary} max-[410px]:w-full`} type="submit">Plan a trail <Icon name="arrow" size={17}/></button>
            </form>
            <div className="mt-2 flex flex-wrap items-center gap-x-2"><span className="text-sm font-medium text-white">Try:</span>{examples.map(x => <button key={x} onClick={() => { setQuery(x); plan(x) }} className="min-h-11 rounded-lg px-1.5 text-left text-sm font-medium text-[#f1f7f1] underline-offset-4 hover:bg-[#15312d] hover:underline">{x}</button>)}</div>
          </div>
          <span className="absolute right-5 bottom-5 hidden items-center gap-2 rounded-lg bg-[#142d27]/90 px-3 py-2 text-sm font-semibold text-white md:flex"><Icon name="pin" size={16}/> {origin.label}</span>
        </section>
        <section className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-line bg-white px-4 py-3 shadow-[0_3px_10px_#182b4708] sm:px-5">
          <div className="flex w-full flex-wrap items-center justify-between gap-3 border-b border-line pb-3"><div className="min-w-0"><p className="font-semibold">{locationStatus}</p>{locationError && <p role="status" className="mt-1 text-sm text-muted">{locationError}</p>}</div><div className="flex flex-wrap gap-2"><button className={secondary} onClick={() => setModal("location")}><Icon name="pin" size={16}/> Change city</button><button className={secondary} onClick={requestCurrentLocation}><Icon name="target" size={16}/> Use my location</button></div></div>
          <div className="mr-1 flex min-h-11 items-center gap-2.5"><span className="grid size-8 place-items-center rounded-lg bg-wash text-brand"><Icon name="discover" size={17}/></span><h2 className="font-display text-base font-extrabold">Discover by mood</h2></div>
          <div className="flex flex-wrap gap-2">{moods.map(m => <button key={m.name} aria-pressed={mood === m.name} onClick={() => { setMood(mood === m.name ? '' : m.name); setCat(mood === m.name ? '' : m.cat) }} className={`inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3 text-sm font-semibold ${mood === m.name ? 'border-brand bg-wash text-brand' : 'border-line bg-paper text-muted hover:bg-wash'}`}><Icon name={m.icon} size={16}/>{m.name}</button>)}</div>
        </section>
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,2.1fr)_minmax(0,1fr)]">
          <Section label="Nearby destinations" detail={`${origin.label} · live OpenStreetMap place records`} action={<div className="flex flex-wrap gap-2"><button className={textButton} onClick={() => { setPlacesLoading(true); setPlacesError(""); setPlacesRefreshNonce(n => n + 1) }}><Icon name="shuffle" size={15}/> Refresh places</button><button className={textButton} onClick={() => setAll(!all)}>{all ? "Show less" : "View all"} <Icon name="arrow" size={16}/></button></div>}>
            <div className="mb-3 grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
              <label className="relative block"><span className="sr-only">Search nearby destinations</span><span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-muted"><Icon name="discover" size={17}/></span><input className={`${input} pl-10`} type="search" value={placeSearch} onChange={e => setPlaceSearch(e.target.value)} placeholder="Search places, interests or neighbourhoods…" /></label>
              <div className="flex flex-wrap items-center gap-2">
                {(cat || placeSearch) && <button className={secondary} onClick={() => { setCat(''); setMood(''); setPlaceSearch('') }}>Clear filters <Icon name="x" size={15}/></button>}
                {(all || cat || placeSearch.trim()) && <select className={`${input} w-auto flex-1 sm:flex-none`} aria-label="Sort destinations" value={sort} onChange={e => setSort(e.target.value)}>{['Name A–Z','Closest','Shortest visit','Lowest listed cost'].map(s => <option key={s}>{s}</option>)}</select>}
              </div>
            </div>
            <div className="mb-3 flex flex-wrap items-center gap-2 text-sm text-muted">
              <span>{placesLoading ? "Searching nearby places…" : `${listed.length} places loaded from OpenStreetMap`}</span>
              {placesCached && <span className="rounded-full bg-wash px-2 py-1 text-brand">Cached result</span>}
              {placesTimestamp && <span>OSM snapshot: {new Date(placesTimestamp).toLocaleString()}</span>}
            </div>
            {placesError && <div className="mb-3 rounded-2xl border border-line bg-white p-4"><p role="alert" className="text-sm text-muted">{placesError}</p><button className={textButton} onClick={() => { setPlacesLoading(true); setPlacesError(""); setPlacesRefreshNonce(n => n + 1) }}>Try again</button></div>}
            {placesLoading && !livePlaces.length ? <div className="rounded-2xl border border-line bg-white p-5 text-muted">Finding places near {origin.label}…</div> : shown.length ? cards(shown) : <div className="rounded-2xl border border-line bg-white p-5 text-muted">No live places match these filters. Clear filters, refresh, or change your search location.</div>}
          </Section>
          <div className="lg:pt-[74px]">{mapCard(shown.map(p => p.id), false, false, true)}</div>
        </div>
        <Section label="Explore by interest" detail="Follow whatever catches your curiosity.">{pills}{cat && <div className="mt-4">{cards(listed)}</div>}</Section>
        <Section label="Current weather" detail="Current conditions from Open-Meteo for the selected search point.">
          <div className="rounded-2xl border border-line bg-white p-4 sm:p-5">
            {weatherLoading ? <p className="text-muted">Loading current weather…</p> : weather ? <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Stat icon="leaf" value={`${Math.round(weather.temperature)}°C`} label={weather.description}/>
              <Stat icon="clock" value={`${Math.round(weather.feelsLike)}°C`} label="Feels like"/>
              <Stat icon="discover" value={`${weather.humidity}%`} label="Humidity"/>
              <Stat icon="route" value={weather.rainProbability === null ? "Not available" : `${weather.rainProbability}%`} label="Hourly rain probability"/>
            </div> : <p role="status" className="text-muted">{weatherError || "Weather is unavailable right now."}</p>}
            {weather && <p className="mt-3 border-t border-line pt-3 text-sm text-muted">Observed {new Date(weather.observedAt).toLocaleString()} · Precipitation {weather.precipitation} mm · Wind {weather.windSpeed} km/h</p>}
            <div className="mt-4 rounded-xl bg-paper p-3">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2"><h3 className="font-display font-extrabold">Outdoor conditions</h3><span className="text-xs text-muted">Open-Meteo air-quality model</span></div>
              {airQualityLoading ? <p className="text-sm text-muted">Loading air-quality conditions…</p> : airQuality ? <div className="grid grid-cols-3 gap-2 text-sm"><div><strong className="block text-lg">{airQuality.pm2_5 === null ? "—" : `${airQuality.pm2_5} µg/m³`}</strong><span className="text-muted">PM2.5</span></div><div><strong className="block text-lg">{airQuality.pm10 === null ? "—" : `${airQuality.pm10} µg/m³`}</strong><span className="text-muted">PM10</span></div><div><strong className="block text-lg">{airQuality.uvIndex === null ? "—" : airQuality.uvIndex}</strong><span className="text-muted">UV index</span></div></div> : <p role="status" className="text-sm text-muted">{airQualityError || "Air-quality data is unavailable."}</p>}
              {airQuality && <p className="mt-2 text-xs text-muted">Model timestamp: {new Date(airQuality.observedAt).toLocaleString()}. Concentrations are model estimates, not roadside sensor readings.</p>}
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-sm"><div className="flex flex-wrap gap-3"><a className="font-semibold text-brand underline" href="https://open-meteo.com/" target="_blank" rel="noreferrer">Weather data by Open-Meteo</a><a className="font-semibold text-brand underline" href="https://open-meteo.com/en/docs/air-quality-api" target="_blank" rel="noreferrer">Air-quality source</a></div><button className={textButton} onClick={() => { setWeatherLoading(true); setWeatherError(""); fetchCurrentWeather(origin, undefined, true).then(setWeather).catch(error => setWeatherError(error instanceof Error ? error.message : "Weather is unavailable.")).finally(() => setWeatherLoading(false)); setAirQualityLoading(true); setAirQualityError(""); fetchCurrentAirQuality(origin, undefined, true).then(setAirQuality).catch(error => setAirQualityError(error instanceof Error ? error.message : "Air quality is unavailable.")).finally(() => setAirQualityLoading(false)) }}>Refresh conditions</button></div>
          </div>
        </Section>
        <div className="grid gap-6 lg:grid-cols-2">
          <Section label="Recently saved trails">{savedTrails.length ? trailCards(savedTrails.filter(t => t.ids.every(id => validIds.has(id))).slice(0,2)) : <p className="text-muted">Save a trail to keep it close for another day.</p>}</Section>
          <Section label="Saved destinations">{savedPlaces.length ? cards(livePlaces.filter(p => savedPlaces.includes(p.id))) : <p className="text-muted">Bookmark a live destination to keep it here.</p>}</Section>
        </div>
      </>}

      {view === 'plan' && <div className="mx-auto max-w-[855px]">
        {sectionHead('CURIOSITY TRAIL BUILDER', 'Make it yours.', 'Build a route from the nearby places currently returned by OpenStreetMap. Listed fees may be incomplete, and visit durations are planning estimates.')}
        <ol className="mb-5 grid grid-cols-3 gap-2">{['Start', 'Time & budget', 'Interests & mood'].map((s,i) => <li key={s} aria-current={step === i ? 'step' : undefined} className={`border-t-4 pt-2 text-sm font-semibold ${i <= step ? 'border-brand text-brand' : 'border-line text-muted'}`}><span>{i+1}. </span>{s}</li>)}</ol>
        <div className={`${panel} space-y-5 p-5 sm:p-7`}>
          {step === 0 && <><h2 className={title}>Where are you starting?</h2><label className="grid gap-2 font-semibold">Starting point<select className={input} value={draft.start} onChange={e => setDraft({ ...draft,start:e.target.value })}>{starts.map(s => <option key={s}>{s}</option>)}</select></label>
            <fieldset><legend className="mb-2 font-semibold">Travel mode</legend><div className="flex flex-wrap gap-2">{['Walking','Cycling','Driving','Public Transport'].map(v => <button key={v} disabled={v === 'Public Transport'} aria-pressed={draft.mode === v} className={`${secondary} ${draft.mode === v ? 'border-brand! bg-wash! text-brand!' : ''}`} onClick={() => setDraft({ ...draft,mode:v })}>{v}{v === 'Public Transport' ? ' · unavailable' : ''}</button>)}</div></fieldset>
            <fieldset><legend className="mb-2 font-semibold">Exploring with</legend><div className="flex gap-2">{['Solo','Group'].map(v => <button key={v} className={`${secondary} ${draft.group === v ? 'border-brand! bg-wash! text-brand!' : ''}`} aria-pressed={draft.group === v} onClick={() => setDraft({ ...draft,group:v })}>{v}</button>)}</div></fieldset>
            <label className="grid gap-2 font-semibold">Anything else? <textarea className={`${input} min-h-24`} value={draft.note} placeholder="A one-hour walk with street art, under ₹300…" onChange={e => setDraft({ ...draft,note:e.target.value })}/></label></>}
          {step === 1 && <><h2 className={title}>Set the pace.</h2>{([{label:'Available time', key:'duration', values:[60,120,180,240]}, {label:'Budget per person', key:'budget', values:[0,300,500,1000]}, {label:'Maximum travel distance', key:'distance', values:[1,3,5,10]}] as const).map(field => <fieldset key={field.key}><legend className="mb-2 font-semibold">{field.label}</legend><div className="flex flex-wrap gap-2">{[...new Set<number>([...field.values,draft[field.key]])].sort((a,b) => a-b).map(v => <button key={v} aria-pressed={draft[field.key] === v} className={`${secondary} ${draft[field.key] === v ? 'border-brand! bg-wash! text-brand!' : ''}`} onClick={() => setDraft({ ...draft,[field.key]:v })}>{field.key === 'budget' ? money(v) + (v === 1000 ? '+' : '') : field.key === 'duration' ? time(v) + (v === 240 ? '+' : '') : `${v} km`}</button>)}</div></fieldset>)}</>}
          {step === 2 && <><h2 className={title}>What are you curious about?</h2><div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{categories.map(c => <button key={c.name} aria-pressed={draft.interests.includes(c.name)} onClick={() => setDraft(toggleInterest(draft,c.name))} className={`${secondary} justify-start text-left ${draft.interests.includes(c.name) ? 'border-brand! bg-wash!' : ''}`}><span className={`grid size-8 shrink-0 place-items-center rounded-lg ${c.tone}`}><Icon name={c.icon} size={17}/></span>{c.name}</button>)}</div><fieldset><legend className="mb-2 font-semibold">Exploration mood</legend><div className="flex flex-wrap gap-2">{moods.map(m => <button key={m.name} aria-pressed={draft.mood === m.name} className={`${secondary} ${draft.mood === m.name ? 'border-brand! bg-wash! text-brand!' : ''}`} onClick={() => setDraft({ ...draft,mood:m.name })}><Icon name={m.icon} size={16}/>{m.name}</button>)}</div></fieldset></>}
          <div className="flex flex-wrap justify-between gap-2 border-t border-line pt-4"><button className={secondary} onClick={() => step ? setStep(step-1) : go('discover')}><Icon name="back" size={17}/> Back</button><button className={primary} onClick={() => { if (step === 2) startGeneration(draft); else { if (step === 0 && draft.note.trim()) setDraft(readPrompt(draft.note,draft)); setStep(step+1) } }}>{step === 2 ? 'Generate my trail' : 'Continue'} <Icon name={step === 2 ? 'sparkle' : 'arrow'} size={18}/></button></div>
        </div>
      </div>}

      {view === 'generate' && <div className={`${panel} mx-auto max-w-[680px] p-6 sm:p-10`}>
        <div className="mb-5 grid place-items-center rounded-2xl bg-wash p-4 text-brand"><svg viewBox="0 0 340 100" className="h-26 w-full max-w-[360px]" aria-hidden="true"><path d="M12 67h315M12 33h315M55 5v90M112 5v90M178 5v90M242 5v90M305 5v90" fill="none" stroke="#c1d3f2" strokeWidth="2"/><path d="M36 71h52q12 0 12-12V46q0-12 12-12h59q12 0 12 12v16q0 12 12 12h34q12 0 12-12V32q0-12 12-12h51" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeDasharray="8 6" className="animate-[route-draw_2.6s_ease-out_both]"/>{[[36,71],[183,54],[304,20]].map(([x,y]) => <circle key={x} cx={x} cy={y} r="7" fill="white" stroke="currentColor" strokeWidth="3"/>)}</svg></div>
        <h1 className={title}>Connecting the stops</h1><p className="mt-2 text-muted">Preparing your route from live nearby place records.</p>
        <progress className="my-4 h-2 w-full accent-brand" max={phases.length} value={phase+1} aria-label="Trail generation progress"/>
        <ol aria-live="polite" className="space-y-3">{phases.map((p,i) => <li className={`flex items-center gap-2 ${i <= phase ? 'font-semibold text-brand' : 'text-muted'}`} key={p}><Icon name={i < phase ? 'check' : i === phase ? 'sparkle' : 'discover'} size={17}/>{p}</li>)}</ol>
        <button className={`${secondary} mt-5`} onClick={() => { setGeneration(null); go('plan') }}>Cancel generation</button>
      </div>}

      {view === 'trails' && <>
        {sectionHead('YOUR CURIOSITY TRAIL', trail.name, `${trail.prefs.mode} · ${trail.prefs.group === 'Group' ? 'Group outing' : 'Solo outing'} · ${trail.prefs.mood}. Place information is sourced from OpenStreetMap; fees, ratings and opening hours may be missing.`, <><button className={secondary} onClick={() => plan()}><Icon name="plus" size={17}/> New trail</button><button disabled={!trail.ids.length} className={primary} onClick={launch}><Icon name="navigation" size={17}/>{session.active ? 'Resume exploration' : 'Start exploration'}</button></>)}
        <div className={`${panel} grid grid-cols-2 sm:grid-cols-4`}><Stat icon="clock" label="Estimated duration" value={time(stats.duration)}/><Stat icon="bag" label="Listed fees only" value={money(stats.cost)}/><Stat icon="route" label="Estimated distance" value={`${stats.distance.toFixed(1)} km`}/><Stat icon="pin" label="Stops" value={trail.ids.length}/></div>
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          <Section label="Your stops" action={<div className="flex flex-wrap gap-1"><button disabled={!trail.ids.length} className={secondary} onClick={() => openRemix()}><Icon name="shuffle" size={17}/> Remix</button><button disabled={!trail.ids.length && !isSavedTrail} aria-pressed={isSavedTrail} className={secondary} onClick={saveTrail}><Icon name="bookmark" filled={isSavedTrail} size={17}/>{isSavedTrail ? 'Saved' : 'Save trail'}</button><button disabled={!trail.ids.length} className={iconButton} onClick={() => setModal('share')} aria-label="Share trail"><Icon name="share" size={17}/></button></div>}>
            {!trail.ids.length && <div className={`${panel} p-5`}><p className="mb-3 text-muted">This trail has no stops. Discover somewhere new or generate a fresh route.</p><button className={primary} onClick={() => plan()}>Plan a trail</button></div>}
            <ol className="space-y-3">{trail.ids.map((id,i) => { const p = livePlaces.find(item => item.id === id); if (!p) return null; const done = session.visited.includes(id); return <li className={`${panel} p-4`} key={id}><div className="flex items-start gap-3"><Photo id={id} className="size-[64px] shrink-0 rounded-xl sm:size-[84px]"/><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><span className="grid size-6 place-items-center rounded-full bg-wash text-xs font-bold text-brand">{done ? <Icon name="check" size={14}/> : i+1}</span><h3 className="font-display text-lg font-extrabold">{p.name}</h3></div><p className="mt-1 text-sm leading-5 text-muted">{p.category} · {money(p.cost)} · {time(p.duration)} on site</p><p className="mt-1 text-sm leading-5 text-muted">{(stats.legs[i] || 0).toFixed(1)} km {i ? 'from previous stop' : 'from search point'} · {p.hours}</p></div></div>
              <p className="mt-3 leading-6">{p.activity}</p><div className="mt-2 rounded-xl bg-wash p-3 leading-6 text-brand"><strong>Why it’s here: </strong>{trail.prefs.interests.some(c => matchesCategory(p,c)) ? `It matches your ${p.category.toLowerCase()} interests` : `It adds ${p.category.toLowerCase()} to the route`}, with a listed fee of {money(p.cost)}.</div>
              <div className="mt-2 flex flex-wrap items-center gap-1"><button className={textButton} onClick={() => setDetail(id)}>Details</button><button className={textButton} onClick={() => openRemix(id)}>Replace</button><button className={textButton} onClick={() => mark(id,true)} aria-pressed={done}>{done ? 'Visited' : 'Mark visited'}</button><button className={iconButton} onClick={() => savePlace(id)} aria-label={`${savedPlaces.includes(id) ? 'Unsave' : 'Save'} ${p.name}`} aria-pressed={savedPlaces.includes(id)}><Icon name="bookmark" filled={savedPlaces.includes(id)} size={16}/></button><button className={iconButton} disabled={!i} onClick={() => move(id,-1)} aria-label={`Move ${p.name} earlier`}><span className="rotate-180"><Icon name="down" size={16}/></span></button><button className={iconButton} disabled={i === trail.ids.length-1} onClick={() => move(id,1)} aria-label={`Move ${p.name} later`}><Icon name="down" size={16}/></button><button className={iconButton} onClick={() => removePlace(id)} aria-label={`Remove ${p.name}`}><Icon name="x" size={16}/></button></div>
            </li> })}</ol>
          </Section>
          <aside className="space-y-4 lg:sticky lg:top-24">{mapCard(trail.ids)}<div className={`${panel} p-4`}><h2 className="font-display text-base font-extrabold">Live route details</h2><p className="mt-1 leading-6 text-muted">{matchingRoute ? `Road distance and ETA from ${matchingRoute.provider}.` : "Straight-line distance estimates are shown until the road-routing service returns a route."}</p>{routeError && <p role="status" className="mt-2 text-sm text-muted">{routeError}</p>}</div></aside>
        </div>
        <Section label="Saved trails">{savedTrails.length ? trailCards(savedTrails) : <p className="text-muted">No saved trails yet.</p>}</Section>
      </>}

      {view === 'map' && <>
        {sectionHead('EXPLORE MAP', 'Places around your search point.', 'Live OpenStreetMap tiles, nearby place records and road-route geometry. Use a navigation app for turn-by-turn instructions.', <><button className={secondary} aria-pressed={mapList} onClick={() => setMapList(!mapList)}><Icon name={mapList ? 'map' : 'list'} size={18}/>{mapList ? 'Map view' : 'List view'}</button><button className={primary} onClick={() => go('trails')}>Open trail <Icon name="arrow" size={17}/></button></>)}
        <div className={`grid items-start gap-5 ${!mapList ? 'lg:grid-cols-[minmax(0,2.1fr)_minmax(0,1fr)]' : ''}`}>
          {!mapList && mapCard(trail.ids, true)}
          <aside className={`${panel} space-y-4 p-5`}>
            <h2 className={title}>Route options</h2><div className="flex flex-wrap gap-2">{[false,true].map(s => <button key={String(s)} aria-pressed={scenic === s} onClick={() => setScenic(s)} className={`${secondary} ${scenic === s ? 'border-brand! bg-wash!' : ''}`}>{s ? 'Scenic detour' : 'Direct route'}</button>)}</div>
            <p className="text-muted">{stats.distance.toFixed(1)} km · {time(stats.travel)} estimated travel · {trail.prefs.mode}</p>{routeLoading && <p className="text-sm text-muted">Calculating road route…</p>}{routeError && <p role="status" className="text-sm text-muted">{routeError}</p>}{matchingRoute && <p className="text-sm text-muted">Road-route data from {matchingRoute.provider}.</p>}
            {trail.ids.length ? <ol className="space-y-2">{trail.ids.map((id,i) => { const p = livePlaces.find(item => item.id === id); if (!p) return null; return <li key={id}><button className={`${secondary} w-full justify-start text-left ${selected === id ? 'border-brand! bg-wash!' : ''}`} aria-pressed={selected === id} onClick={() => mapList ? setDetail(id) : setSelected(id)}><span className="grid size-6 shrink-0 place-items-center rounded-full bg-brand text-xs text-white">{i+1}</span><span className="flex-1">{p.name}</span><span className="text-sm text-muted">{(stats.legs[i] || 0).toFixed(1)} km</span></button></li> })}</ol> : <p className="text-muted">Add stops to your trail to see a route.</p>}
          </aside>
        </div>
      </>}

      {view === 'live' && <>
        {sectionHead('LIVE EXPLORATION', session.paused ? 'Exploration paused' : current?.name || 'You’ve reached the end.', `${trail.name} · ${trail.ids.filter(id => session.visited.includes(id)).length} of ${trail.ids.length} stops visited${session.skipped.length ? ` · ${session.skipped.length} skipped` : ''}`, <><button className={secondary} onClick={() => setSession(s => ({ ...s, paused:!s.paused }))}><Icon name={session.paused ? 'play' : 'pause'} size={17}/>{session.paused ? 'Resume' : 'Pause'}</button><button className={secondary} onClick={() => setModal('end')}>End exploration</button></>)}
        <div className={`${panel} p-4`}><div className="flex items-center justify-between"><span className="font-semibold">Trail progress</span><span className="font-bold text-brand">{progress}%</span></div><progress className="mt-2 h-2 w-full accent-brand" value={progress} max={100} aria-label="Trail progress"/></div>
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          {mapCard(remaining, true, true)}
          <div className="space-y-4">
          {current && <div className={`${panel} p-5`}><div className="flex items-start gap-3"><Photo key={current.id} id={current.id} className="size-16 rounded-xl"/><div><h2 className={title}>{current.name}</h2><p className="mt-1 text-muted">{statusLabel(current)} · {current.hours}</p></div></div>
          <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl bg-paper"><Stat icon="clock" label={matchingRoute ? "Road ETA" : "Estimated ETA"} value={time(Math.ceil((liveStats.legs[0] || 0) * (liveStats.travel / (liveStats.distance || 1))))}/><Stat icon="route" label="Distance remaining" value={`${liveStats.distance.toFixed(1)} km`}/></div>
          <p className="mt-4 leading-6"><strong>{matchingRoute ? "Road route:" : "Route estimate:"}</strong> {matchingRoute ? `A road route is plotted toward ${current.name}; use a navigation app for turn-by-turn directions.` : `Approximate distance toward ${current.area}; road-routing data is unavailable right now.`}</p>
          <div className="mt-4 flex flex-wrap gap-2"><button className={primary} disabled={session.paused} onClick={() => mark(current.id)}><Icon name="check" size={16}/> Complete stop</button><button className={secondary} disabled={session.paused} onClick={() => removePlace(current.id,true)}>Skip</button><button className={secondary} disabled={session.paused} onClick={() => openRemix(current.id)}>Replace</button></div>
          {upcoming && <p className="mt-4 border-t border-line pt-3 text-muted"><strong className="text-ink">Next:</strong> {upcoming.name}</p>}</div>}
          {!current && <div className={`${panel} p-5`}><h2 className={title}>No stops left</h2><p className="my-3 text-muted">Finish your outing to keep a record of your visited stops.</p><button className={primary} onClick={finish}>Finish and open Journal <Icon name="arrow" size={17}/></button></div>}
          {session.skipped.length > 0 && current && <button className={secondary} onClick={() => openRemix(current.id,remixReasons[3])}><Icon name="shuffle" size={17}/> Adapt the remaining route</button>}
          {skipUndo && <div className={`${panel} flex flex-wrap items-center justify-between gap-3 p-4`}><div><p className="font-semibold">{livePlaces.find(p => p.id === skipUndo.id)?.name || "Stop"} was skipped.</p><p className="text-sm text-muted">Your route, time and spend estimates have been updated.</p></div><button className={textButton} onClick={undoSkip}><Icon name="back" size={16}/> Undo skip</button></div>}
          <div className={`${panel} p-5`}><div className="flex items-center gap-2 font-display text-lg font-extrabold text-brand"><Icon name="camera" size={20}/> Discovery challenge</div><p className="my-3 text-muted">Find an interesting detail at the current stop. Challenge completion is recorded in your local journal; no sample photo is generated.</p><button className={secondary} disabled={session.challenge || session.paused} onClick={() => { setSession(s => ({ ...s,challenge:true,photos:[] })); notify('Discovery challenge completed.') }}><Icon name="check" size={16}/>{session.challenge ? 'Challenge completed' : 'Complete challenge'}</button></div>
          </div>
        </div>
      </>}

      {view === 'journal' && <>
        {sectionHead('DISCOVERY JOURNAL', 'The places you’ve been.', 'A record of your explorations, favourite places and small discoveries. Everything stays in this browser.')}
        <div className={`${panel} grid grid-cols-2 sm:grid-cols-4`}><Stat icon="route" label="Outings recorded" value={history.length}/><Stat icon="pin" label="Unique places visited" value={new Set(history.flatMap(h => h.visited)).size}/><Stat icon="bookmark" label="Places saved" value={savedPlaces.length}/><Stat icon="trophy" label="Challenges completed" value={history.filter(h => h.challenge).length}/></div>
        <div className="grid gap-5 lg:grid-cols-2"><Section label="Exploration timeline">{history.length ? <ol className="space-y-3">{history.map((h,i) => <li key={`${h.date}-${i}`} className={`${panel} p-4`}><h3 className="font-display text-lg font-extrabold">{h.trail.name}</h3><p className="my-1 text-muted">{new Date(h.date).toLocaleDateString('en-IN',{dateStyle:'medium'})} · {h.visited.length} visited {h.challenge ? '· Challenge completed' : ''}</p><div className="flex flex-wrap gap-2">{h.visited.map(id => <span className="rounded-lg bg-paper px-2 py-1 text-sm" key={id}>{h.placeSnapshots?.find(p => p.id === id)?.name || livePlaces.find(p => p.id === id)?.name || "Previously visited place"}</span>)}</div></li>)}</ol> : <div className={`${panel} p-5`}><p className="mb-3 text-muted">Your first outing will appear here after you visit a stop and end your exploration.</p><button className={primary} onClick={() => go('trails')}>Open My Trails</button></div>}</Section>
          <Section label="History map">{mapCard([...new Set(history.flatMap(h => h.visited))], true)}</Section></div>
        <Section label="Saved destinations">{savedPlaces.length ? cards(livePlaces.filter(item => savedPlaces.includes(item.id))) : <p className="text-muted">Bookmark a live destination to revisit it here.</p>}</Section>
        <Section label="Milestones & favourites"><div className={`${panel} space-y-2 p-5`}><p><strong>{history.some(h => h.visited.length) ? 'First steps unlocked' : 'First steps'}</strong> — visit a place and log your first outing.</p><p><strong>{history.some(h => h.challenge) ? 'Curious eye unlocked' : 'Curious eye'}</strong> — complete a discovery challenge.</p><p className="text-muted">Favourite categories: {[...new Set([...savedPlaces.map(id => livePlaces.find(p => p.id === id)?.category), ...history.flatMap(h => h.placeSnapshots?.map(p => p.category) || [])].filter((value): value is string => Boolean(value)))].join(', ') || 'Save or visit places to reveal favourites.'}</p></div></Section>
      </>}

      {view === 'profile' && <>
        {sectionHead('PROFILE & PREFERENCES', 'Make WAYPOINT yours.', 'Update your defaults for future trails. Profile settings are stored only in this browser; no account is connected.')}
        <div className="grid gap-5 lg:grid-cols-2"><section className={`${panel} space-y-4 p-5`}><div className="flex items-center gap-3"><span className="grid size-14 place-items-center rounded-full bg-wash font-bold text-brand">{profileInitials}</span><h2 className={title}>Your profile</h2></div><label className="grid gap-2 font-semibold">Display name<input className={input} maxLength={50} value={profile.name} onChange={e => setProfile({ ...profile,name:e.target.value })}/></label><label className="grid gap-2 font-semibold">Default budget per person<select className={input} value={profile.prefs.budget} onChange={e => setProfile({ ...profile,prefs:{ ...profile.prefs,budget:+e.target.value } })}>{[0,300,500,1000].map(v => <option key={v} value={v}>{money(v)}</option>)}</select></label><label className="grid gap-2 font-semibold">Preferred travel mode<select className={input} value={profile.prefs.mode} onChange={e => setProfile({ ...profile,prefs:{ ...profile.prefs,mode:e.target.value } })}>{['Walking','Cycling','Driving'].map(v => <option key={v}>{v}</option>)}</select></label></section>
        <section className={`${panel} space-y-3 p-5`}><h2 className={title}>Experience settings</h2>{([{ key:'reminders', name:'Discovery reminders', description:'Show a reminder in the app; no push notifications are sent.' },{ key:'sharing',name:'Include name in shared trail text',description:'Your name is added to copied text, never to the link.' },{ key:'largeMap',name:'Larger maps',description:'Increase the height of compact map previews.' }] as const).map(setting => <label className="flex min-h-11 items-start gap-3 rounded-xl border border-line p-3" key={setting.key}><input type="checkbox" className="mt-1 size-5 shrink-0 accent-brand" checked={profile[setting.key]} onChange={e => setProfile({ ...profile,[setting.key]:e.target.checked })}/><span><strong className="block">{setting.name}</strong><span className="mt-1 block text-muted">{setting.description}</span></span></label>)}</section></div>
        <Section label="Preferred interests"><div className="flex flex-wrap gap-2">{categories.map(c => <button key={c.name} aria-pressed={profile.prefs.interests.includes(c.name)} className={`${secondary} ${profile.prefs.interests.includes(c.name) ? 'border-brand! bg-wash!' : ''}`} onClick={() => setProfile({ ...profile,prefs:toggleInterest(profile.prefs,c.name) })}><Icon name={c.icon} size={17}/>{c.name}</button>)}</div></Section>
        <Section label="Saved trails">{savedTrails.length ? trailCards(savedTrails) : <p className="text-muted">No saved trails yet.</p>}</Section>
      </>}
      <footer className="border-t border-line py-4 text-sm text-muted"><strong className="mr-2 text-ink">WAYPOINT</strong> Live place/map data © OpenStreetMap contributors · Weather by Open-Meteo · Road routing by FOSSGIS. Visit times remain estimates. {profile.reminders && <span className="font-semibold text-brand">Reminder: pick a trail for your next free afternoon.</span>}</footer>
    </main>

    <nav aria-label="Mobile navigation" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-white px-1 pb-[env(safe-area-inset-bottom)] md:hidden">{navigation.map(n => <button key={n.id} aria-current={navActive === n.id ? 'page' : undefined} onClick={() => go(n.id)} className={`flex min-h-[61px] min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-0.5 text-sm font-semibold ${navActive === n.id ? 'bg-wash text-brand' : 'text-muted'}`}><Icon name={n.icon} size={18}/>{n.short}</button>)}</nav>
    {toast && <div role="status" className="fixed bottom-35 left-4 z-40 max-w-[calc(100%-2rem)] rounded-xl bg-ink px-4 py-3 text-white shadow-lg md:bottom-6">{toast}</div>}
    <button ref={chatToggle} aria-label={chat ? 'Close WAYPOINT AI' : 'Open WAYPOINT AI'} aria-expanded={chat} onClick={() => setChat(!chat)} className="fixed right-4 bottom-[76px] z-40 inline-flex min-h-[48px] items-center gap-2 rounded-full bg-brand px-4 font-bold text-white shadow-[0_5px_20px_#173f7770] hover:bg-[#123c81] md:right-6 md:bottom-6"><Icon name={chat ? 'x' : 'sparkle'} size={19}/>{chat ? 'Close' : 'WAYPOINT AI'}</button>
    {chat && <aside aria-label="WAYPOINT AI assistant" onKeyDown={e => { if (e.key === 'Escape') { setChat(false); chatToggle.current?.focus() } }} className={`${panel} fixed right-4 bottom-[134px] z-40 flex max-h-[calc(100dvh-155px)] w-[min(390px,calc(100%-2rem))] flex-col overflow-hidden shadow-2xl md:right-6 md:bottom-21`}>
      <div className="flex items-center gap-3 border-b border-line p-4"><span className="grid size-10 place-items-center rounded-xl bg-wash text-brand"><Icon name="sparkle"/></span><div><h2 className="font-display text-lg font-extrabold">WAYPOINT AI</h2><p className="text-sm text-muted">Nearby-place helper · rule-based, not a connected AI service</p></div></div>
      <div ref={chatLog} aria-live="polite" className="min-h-0 space-y-3 overflow-auto bg-paper p-4">{messages.map((m,i) => <div key={i} className={`max-w-[93%] rounded-xl p-3 leading-6 ${m.user ? 'ml-auto bg-brand text-white' : 'border border-line bg-white text-ink'}`}><p>{m.text}</p>{!m.user && (m.action || m.id) && <button className={textButton} onClick={() => { setChat(false); if (m.action === 'plan') plan(m.query); else if (m.action === 'remix') openRemix(m.id,m.reason); else if (m.action === 'map') go('map'); else if (m.id) setDetail(m.id) }}>{m.action === 'plan' ? 'Open planner' : m.action === 'remix' ? 'Compare replacements' : m.action === 'map' ? 'View route' : 'View destination'} <Icon name="arrow" size={16}/></button>}</div>)}</div>
      {messages.length < 3 && <div className="flex flex-wrap gap-1 border-t border-line px-3 pt-2">{['Plan a relaxed hour','Find somewhere peaceful','Replace the second stop'].map(p => <button key={p} onClick={() => send(p)} className={textButton}>{p}</button>)}</div>}
      <form className="flex gap-2 p-3" onSubmit={e => { e.preventDefault(); send(chatInput) }}><input ref={chatField} className={input} aria-label="Ask WAYPOINT AI" placeholder="Ask about your exploration…" value={chatInput} onChange={e => setChatInput(e.target.value)}/><button className={primary} disabled={!chatInput.trim()} aria-label="Send message"><Icon name="arrow" size={18}/></button></form>
    </aside>}

    {detail !== null && (() => { const p = livePlaces.find(item => item.id === detail); if (!p) return null; return <Modal title={p.name} onClose={() => setDetail(null)}>
      <Photo key={p.id} id={p.id} alt={`Photo linked from OpenStreetMap for ${p.name}`} className="h-56 w-full rounded-2xl sm:h-64"/>
      <div className="mt-4 flex flex-wrap gap-2"><span className="rounded-lg bg-wash px-2 py-1 font-semibold text-brand">{p.category}</span><span className="rounded-lg bg-paper px-2 py-1 font-semibold">{p.rating === "Not rated" ? "No verified rating" : p.rating}</span></div>
      <p className="mt-3 leading-6">{p.desc}</p><p className="mt-2 leading-6 text-muted">{p.area} · {p.km.toFixed(1)} km from your search point · Listed fee: {money(p.cost)}</p><p className="mt-1 leading-6 text-muted">{statusLabel(p)}: {p.hours}</p>
      <div className="mt-4 space-y-2 rounded-xl bg-paper p-4 leading-6"><p><strong>Place type:</strong> {p.activity}</p><p><strong>Accessibility:</strong> {p.access}</p>{p.website && <p><strong>Website:</strong> <a className="underline" href={p.website} target="_blank" rel="noreferrer">{p.website}</a></p>}{p.phone && <p><strong>Phone:</strong> <a className="underline" href={`tel:${p.phone}`}>{p.phone}</a></p>}<p><strong>Source:</strong> <a className="underline" href={p.sourceUrl} target="_blank" rel="noreferrer">OpenStreetMap place record</a></p></div>
      <h3 className="mt-4 font-display text-lg font-extrabold">Nearby alternatives</h3><div className="flex flex-wrap gap-2">{livePlaces.filter(q => q.id !== p.id).sort((a,b) => a.km-b.km).slice(0,3).map(q => <button className={textButton} key={q.id} onClick={() => setDetail(q.id)}>{q.name} <Icon name="chevron" size={15}/></button>)}</div>
      <div className="mt-4 flex flex-wrap gap-2"><button className={primary} disabled={trail.ids.includes(p.id)} onClick={() => addPlace(p.id)}><Icon name={trail.ids.includes(p.id) ? 'check' : 'plus'} size={17}/>{trail.ids.includes(p.id) ? 'On your trail' : 'Add to trail'}</button><button className={secondary} aria-pressed={savedPlaces.includes(p.id)} onClick={() => savePlace(p.id)}><Icon name="bookmark" filled={savedPlaces.includes(p.id)} size={17}/>{savedPlaces.includes(p.id) ? 'Saved' : 'Save'}</button><button className={secondary} onClick={() => { addPlace(p.id); setDetail(null); setMapList(false); go('map'); setSelected(p.id) }}><Icon name="navigation" size={17}/> View on live map</button></div>
    </Modal> })()}

    {modal === 'location' && <Modal title="Choose your search location" onClose={() => setModal(null)}>
      <p className="mb-3 text-muted">Current search point: {origin.label}. Search for a city or neighbourhood, or use your device location.</p>
      <form className="mb-3 grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]" onSubmit={e => { e.preventDefault(); void searchLocationOptions() }}>
        <label className="grid gap-1 text-sm font-semibold">City or area<input className={input} value={locationQuery} onChange={e => setLocationQuery(e.target.value)} placeholder="e.g. Bengaluru, Mysuru, Indiranagar" /></label>
        <button className={primary} type="submit" disabled={locationSearchLoading}>{locationSearchLoading ? "Searching…" : "Search locations"}</button>
      </form>
      {locationSearchError && <p role="status" className="mb-3 rounded-xl bg-paper p-3 text-sm text-muted">{locationSearchError}</p>}
      {locationResults.length > 0 && <div className="mb-4 max-h-56 space-y-2 overflow-auto">{locationResults.map(item => <button key={item.id} className="flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border border-line p-3 text-left hover:bg-wash" onClick={() => chooseSearchLocation(item)}><span><strong className="block">{item.label.split(",")[0]}</strong><span className="text-sm text-muted">{[item.admin1,item.country].filter(Boolean).join(", ")}</span></span><Icon name="chevron" size={17}/></button>)}</div>}
      {locationError && <p role="alert" className="mb-3 rounded-xl bg-paper p-3 text-sm text-muted">{locationError}</p>}
      <div className="grid gap-2">
        <button className={primary} onClick={requestCurrentLocation}><Icon name="target" size={17}/> Use my current location</button>
        <button className={secondary} onClick={() => { setOrigin(DEFAULT_ORIGIN); setLocationStatus("Using the central Bengaluru search area"); setLocationError(""); setModal(null); notify("Search area set to central Bengaluru.") }}>Use central Bengaluru search area</button>
      </div>
      <p className="mt-4 text-xs leading-5 text-muted">Selected coordinates are sent to OpenStreetMap, Open-Meteo and the routing service to request places, weather and routes. Device location is requested only after you press the button.</p>
    </Modal>}
    {modal === 'share' && <Modal title="Share your trail" onClose={() => setModal(null)}><p className="mb-3 text-muted">Share a link to this nearby-place itinerary. Only the trail name and stop IDs are in the link.</p><label className="grid gap-2 font-semibold">Trail link<input className={input} readOnly value={shareLink} onFocus={e => e.currentTarget.select()}/></label><button className={`${primary} mt-4`} onClick={async () => { try { await navigator.clipboard.writeText(profile.sharing ? `${profile.name} shared ${trail.name}: ${shareLink}` : shareLink); setModal(null); notify('Trail link copied.') } catch { notify('Could not copy automatically. Select the link and copy it manually.') } }}>Copy link</button></Modal>}
    {modal === 'end' && <Modal title="End this exploration?" onClose={() => setModal(null)}><p className="mb-4 leading-6 text-muted">Any visited stops and challenge photos will be added to your Journal. Unvisited stops remain on your trail.</p><div className="flex flex-wrap gap-2"><button className={secondary} onClick={() => setModal(null)}>Keep exploring</button><button className={primary} onClick={finish}>End exploration</button></div></Modal>}
    {skipDialog !== null && <Modal title="Skip this stop?" onClose={() => setSkipDialog(null)}><p className="mb-4 leading-6 text-muted">Remove {livePlaces.find(p => p.id === skipDialog)?.name || "this stop"} from the active route? Your remaining distance, travel time and estimated spend will recalculate. You can undo this change afterwards.</p><div className="flex flex-wrap gap-2"><button className={primary} onClick={confirmSkip}>Confirm skip</button><button className={secondary} onClick={() => setSkipDialog(null)}>Cancel</button></div></Modal>}
    {modal === 'remix' && (() => {
      const prev = replace ? livePlaces.find(item => item.id === replace) : undefined
      const options = livePlaces.filter(p => !trail.ids.includes(p.id)).map(p => {
        const ids = replace ? trail.ids.map(id => id === replace ? p.id : id) : [...trail.ids,p.id]
        return { p, ids, info:routeStats(ids,trail.prefs,scenic) }
      }).sort((a,b) => reason === remixReasons[2] ? (a.info.cost ?? Number.POSITIVE_INFINITY)-(b.info.cost ?? Number.POSITIVE_INFINITY) || a.info.distance-b.info.distance : reason === remixReasons[1] ? a.info.duration-b.info.duration : reason === remixReasons[4] ? Number(matchesCategory(b.p,remixInterest))-Number(matchesCategory(a.p,remixInterest)) || a.info.distance-b.info.distance : a.info.distance-b.info.distance)
      return <Modal title="Remix your trail" onClose={() => setModal(null)}>
        <p className="mb-4 leading-6 text-muted">Compare current stops with nearby places fetched from OpenStreetMap. Fees and opening hours are shown only when listed.</p>
        <div className="grid gap-3 sm:grid-cols-2"><label className="grid gap-2 font-semibold">Change a stop<select className={input} value={replace ?? ''} onChange={e => setReplace(e.target.value ? +e.target.value : undefined)}><option value="">Add a new stop</option>{trail.ids.filter(id => !session.visited.includes(id)).map(id => <option value={id} key={id}>{livePlaces.find(p => p.id === id)?.name || "Current place"}</option>)}</select></label><label className="grid gap-2 font-semibold">What changed?<select className={input} value={reason} onChange={e => setReason(e.target.value)}>{remixReasons.map(r => <option key={r}>{r}</option>)}</select></label></div>
        {reason === remixReasons[4] && <label className="mt-3 grid gap-2 font-semibold">New interest<select className={input} value={remixInterest} onChange={e => setRemixInterest(e.target.value)}>{categories.map(c => <option key={c.name}>{c.name}</option>)}</select></label>}
        <p className="mt-4 rounded-xl bg-paper p-3 text-muted">Current route: {time(stats.duration)} · {money(stats.cost)} · {stats.distance.toFixed(1)} km{prev ? ` · Replacing ${prev.name}` : ''}</p>
        <div className="my-4 space-y-3">{options.slice(0,3).map(({p, ids,info}) => {
          const stopIndex = replace ? trail.ids.indexOf(replace) : trail.ids.length
          const speed = ({ Walking: 4.5, Cycling: 11, Driving: 21, 'Public Transport': 13 } as Record<string, number>)[trail.prefs.mode] || 4.5
          const currentWalk = prev ? Math.ceil((stats.legs[stopIndex] || 0) / speed * 60) : 0
          const alternativeWalk = Math.ceil((info.legs[stopIndex] || 0) / speed * 60)
          const diff = info.duration - stats.duration
          const costDelta = info.cost !== null && stats.cost !== null ? money(info.cost - stats.cost) : "Unavailable because one or more places have no listed fee"
          const whySuggested = reason === remixReasons[0] ? `An alternative to ${prev?.name || 'your current route'} when a stop is unavailable. Check the listed hours before setting out.` : reason === remixReasons[1] ? `This option changes the estimated outing duration by ${Math.abs(diff)} minutes compared with your current route.` : reason === remixReasons[2] ? `Listed route spend change: ${costDelta}.` : reason === remixReasons[3] ? `A possible replacement after a skipped stop, with the remaining route recalculated.` : reason === remixReasons[4] ? `Matches your selected ${remixInterest.toLowerCase()} interest.` : `Selected as a closer option based on live geographic coordinates.`
          return <article key={p.id} className="rounded-xl border border-line p-3">
            <div className="flex flex-wrap items-start gap-3">
              <Photo id={p.id} className="size-14 rounded-xl"/>
              <div className="min-w-[145px] flex-1"><h3 className="font-display text-base font-extrabold">{p.name}</h3><p className="text-sm text-muted">{p.category} · {money(p.cost)} at stop</p><p className="mt-1 text-sm font-semibold text-brand">New route: {time(info.duration)}{diff ? ` (${diff > 0 ? '+' : '−'}${Math.abs(diff)} min)` : ''} · {money(info.cost)} · {info.distance.toFixed(1)} km</p></div>
              <button className={secondary} onClick={() => { storeTrail({ ...trail, ids, prefs:reason === remixReasons[4] && !trail.prefs.interests.includes(remixInterest) ? { ...trail.prefs, interests: [...trail.prefs.interests,remixInterest] } : trail.prefs }); setSkipUndo(null); setSelected(p.id); setModal(null); notify(`${prev ? 'Replaced the stop with' : 'Added'} ${p.name}. Route and estimates updated.`) }}>Accept</button>
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <section className="min-w-0 rounded-lg bg-paper p-3"><p className="text-xs font-bold uppercase tracking-wide text-muted">Current stop</p><h4 className="mt-1 font-semibold">{prev?.name || 'No stop at this position'}</h4><dl className="mt-2 space-y-1 text-sm"><div className="flex justify-between gap-2"><dt className="text-muted">Travel to stop</dt><dd className="font-semibold">{prev ? time(currentWalk) : '—'}</dd></div><div className="flex justify-between gap-2"><dt className="text-muted">Estimated spend</dt><dd className="font-semibold">{prev ? money(prev.cost) : '—'}</dd></div><div><dt className="text-muted">Opening hours</dt><dd className="font-semibold">{prev?.hours || 'Not applicable'}</dd></div></dl></section>
              <section className="min-w-0 rounded-lg border border-line p-3"><p className="text-xs font-bold uppercase tracking-wide text-brand">Alternative</p><h4 className="mt-1 font-semibold">{p.name}</h4><dl className="mt-2 space-y-1 text-sm"><div className="flex justify-between gap-2"><dt className="text-muted">Travel to stop</dt><dd className="font-semibold">{time(alternativeWalk)}</dd></div><div className="flex justify-between gap-2"><dt className="text-muted">Estimated spend</dt><dd className="font-semibold">{money(p.cost)}</dd></div><div><dt className="text-muted">Opening hours</dt><dd className="font-semibold">{p.hours}</dd></div></dl></section>
            </div>
            <p className="mt-3 rounded-lg bg-wash p-3 text-sm leading-5 text-brand"><strong>Why suggested:</strong> {whySuggested} <span className="font-medium">Place facts are OpenStreetMap tags; suggested visit durations are planning estimates.</span></p>
          </article>
        })}{!options.length && <p className="text-muted">No other live places are available in the current search area.</p>}</div>
        <div className="flex flex-wrap gap-2"><button className={secondary} onClick={() => setModal(null)}>Keep current trail</button>{replace && (reason === remixReasons[1] || reason === remixReasons[2] || reason === remixReasons[0]) && <button className={secondary} onClick={() => { removePlace(replace,view === 'live'); setModal(null) }}>Remove this stop instead</button>}</div>
      </Modal>
    })()}
  </div>
}
