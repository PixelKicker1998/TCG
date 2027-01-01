import { tiers, tier, regular, normalize } from './tiers.js'
export const lists =
  'cards boosters editions categories rarities evolutions variants events codes achievements'.split(' ')
export const keys = [...lists, 'economy', 'config']
export const uid = () => crypto.randomUUID()
export function check(value, msg = 'Ungültige Eingabe') {
  if (!value) throw Error(msg)
  return value
}
export const item = (rows, id) =>
  check(
    rows.find((x) => x.id === id),
    'Unbekannte Referenz ' + id,
  )
export const number = (n, min = 0, max = 1e9) =>
  check(Number.isSafeInteger(n) && n >= min && n <= max, 'Ungültige Anzahl oder Kosten: ' + n)
export const validPath = (p) => typeof p === 'string' && /^assets\/(?:[\w-]+\/)*[\w-]+\.dta$/.test(p)
export const assets = (d) => [
  ...new Set(
    lists
      .flatMap((k) => d[k].flatMap((x) => [x.artwork, x.silhouette]))
      .concat(
        d.economy.artwork,
        (d.config.home?.banners || []).flatMap((b) => [b.background, b.artwork]),
      )
      .filter(Boolean),
  ),
]
export async function hash(text) {
  return Array.from(
    new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))),
    (v) => v.toString(16).padStart(2, '0'),
  ).join('')
}
export function coupon(code) {
  let c = code.trim().toUpperCase()
  check(/^[A-Z]{6}$/.test(c), 'Sechs Buchstaben von A bis Z eingeben.')
  return hash(c)
}
export const active = (x, t = Date.now()) =>
  x.enabled !== false && (!x.start || t >= Date.parse(x.start)) && (!x.end || t < Date.parse(x.end))
export const ordered = (d) => d.cards.slice().sort((a, b) => a.collectionOrder - b.collectionOrder)
export const pool = (d, b) =>
  d.cards.filter(
    (c) =>
      c.status === 'published' &&
      c.obtainable &&
      (b.special || c.minimum !== 'holographic') &&
      !b.exclude.includes(c.id) &&
      (b.include.includes(c.id) ||
        ((b.editions.length || b.tags.length || !b.include.length) &&
          (!b.editions.length || b.editions.includes(c.editionId)) &&
          (!b.tags.length || c.categoryIds.some((t) => b.tags.includes(t))))),
  )
export function range(c) {
  const min = item(tiers, c.minimum),
    max = item(tiers, c.maximum)
  check(min.order <= max.order, 'Mindestseltenheit liegt über der Höchstseltenheit · ' + c.name)
  return tiers.slice(min.order, max.order + 1)
}
export function prepare(d, b) {
  const eligible = pool(d, b)
  check(eligible.length, 'Leerer Ziehpool: ' + b.name)
  const fixed = b.guaranteed.map((id) => item(eligible, id))
  check(
    fixed.length <= b.size && (b.duplicates || new Set(fixed).size === fixed.length),
    'Unmögliche Garantien: ' + b.name,
  )
  check(b.duplicates || eligible.length >= b.size, 'Zu wenige ziehbare Karten: ' + b.name)
  const allowed = new Map(eligible.map((c) => [c, range(c).filter((t) => t.weight)]))
  const groups = regular
    .map((rank) => ({ rank, cards: eligible.filter((c) => allowed.get(c).includes(rank)) }))
    .filter((group) => group.cards.length)
  const holo = eligible.filter((c) => c.maximum === 'holographic')
  if (b.special)
    check(
      holo.length && (fixed.length < b.size || fixed.some((c) => holo.includes(c))),
      'Spezialbooster brauchen Platz für eine Holographic-Karte: ' + b.name,
    )
  number(b.bonus)
  check(typeof b.special === 'boolean', 'Boosterart auswählen')
  const fixedHolo = b.special && fixed.find((c) => holo.includes(c))
  const freeSlots = b.size - fixed.length - Number(b.special && !fixedHolo)
  return { b, eligible, fixed, allowed, groups, holo, fixedHolo, freeSlots }
}
function pick(rows, w, rng) {
  let n = rng() * rows.reduce((s, x) => s + w(x), 0)
  for (const x of rows) if ((n -= w(x)) < 0) return x
  return rows.at(-1)
}
export const random = () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296
function candidates(b, cards, used, owned) {
  const options = b.duplicates ? cards : cards.filter((c) => !used.has(c))
  if (!b.protection) return options
  const fresh = options.filter(
    (c) => !used.has(c) && !(owned instanceof Set ? owned.has(c.id) : owned.includes(c.id)),
  )
  return fresh.length ? fresh : options
}

function availableGroups({ b, groups, holo }, used) {
  const open = b.duplicates ? groups : groups.filter((g) => g.cards.some((c) => !used.has(c)))
  if (open.length) return open
  // A special pack can contain only Holographic cards, or exhaust all regular motifs.
  check(b.special && holo.length, 'Keine passende Karte mehr verfügbar.')
  return [{ rank: tier('holographic'), cards: holo }]
}
const weight = (group) => group.rank.weight || 1

// Exact odds for the first free slot, including any preceding random Holographic slot.
export function firstChances(plan, owned = []) {
  const { b, fixed, fixedHolo, holo, freeSlots } = plan
  if (!freeSlots) return []
  const used = new Set(fixed)
  const prior = b.special && !fixedHolo && !b.duplicates ? candidates(b, holo, used, owned) : [null]
  const chances = new Map()
  for (const card of prior) {
    if (card) used.add(card)
    const groups = availableGroups(plan, used)
    const total = groups.reduce((sum, g) => sum + weight(g), 0)
    for (const g of groups)
      chances.set(g.rank, (chances.get(g.rank) || 0) + weight(g) / total / prior.length)
    if (card) used.delete(card)
  }
  return tiers.filter((t) => chances.has(t)).map((rank) => ({ rank, chance: chances.get(rank) }))
}

export function draw(plan, owned = [], rng = random) {
  const { b, fixed, fixedHolo, allowed, holo } = plan
  const used = new Set(fixed)
  const result = []
  function choose(cards) {
    const options = candidates(b, cards, used, owned)
    const c = options[Math.floor(rng() * options.length)]
    used.add(c)
    return c
  }
  const guaranteed = fixed.slice()
  if (b.special) {
    const card = fixedHolo || choose(holo)
    if (fixedHolo) guaranteed.splice(guaranteed.indexOf(fixedHolo), 1)
    result.push({ cardId: card.id, variantId: 'holographic' })
  }
  for (const c of guaranteed) {
    const ranks = allowed.get(c)
    const variantId = ranks.length ? pick(ranks, (r) => r.weight, rng).id : 'holographic'
    result.push({ cardId: c.id, variantId })
  }
  while (result.length < b.size) {
    const { rank, cards } = pick(availableGroups(plan, used), weight, rng)
    result.push({ cardId: choose(cards).id, variantId: rank.id })
  }
  return result
}
export function validate(d) {
  const warnings = []
  for (const k of ['cards', 'boosters']) {
    const ids = d.config.removed?.[k] ?? []
    check(
      Array.isArray(ids) &&
        ids.every(
          (id) =>
            typeof id === 'string' &&
            /^[\w-]{1,80}$/.test(id) &&
            !(id in Object.prototype) &&
            !d[k].some((x) => x.id === id),
        ),
      'Gelöschte ID ist reserviert · ' + k,
    )
  }
  const music = d.config.music
  if (music !== undefined) {
    check(
      Array.isArray(music?.tracks) &&
        new Set(music.tracks.map((t) => t.id)).size === music.tracks.length,
      'Musiktitel prüfen.',
    )
    for (const t of music.tracks) {
      check(
        typeof t.name === 'string' &&
          t.name.trim() &&
          typeof t.id === 'string' &&
          /^[\w-]{1,80}$/.test(t.id),
        'Name oder ID des Titels prüfen.',
      )
      check(
        typeof t.path === 'string' &&
          /^(?:[\w-]+\/)*[\w-][\w .-]*\.(?:mp3|m4a|ogg|aac|opus|flac)$/i.test(t.path),
        'Bitte einen relativen Musikpfad verwenden, z. B. music/mein-titel.mp3.',
      )
    }
    check(
      music.active === '' || music.tracks.some((t) => t.id === music.active),
      'Aktiver Musiktitel fehlt.',
    )
  }
  const home = d.config.home
  if (home !== undefined) {
    check(home && Array.isArray(home.banners), 'Startseite prüfen.')
    if (home.seconds !== 0) number(home.seconds, 4, 60)
  }
  for (const k of [...lists, 'banners']) {
    const rows = k === 'banners' ? home?.banners || [] : d[k]
    check(
      Array.isArray(rows) && new Set(rows.map((x) => x.id)).size === rows.length,
      'Doppelte ID oder ungültiger Katalog: ' + k,
    )
    for (const x of rows) {
      check(
        typeof x.id === 'string' && /^[a-zA-Z0-9_-]{1,80}$/.test(x.id) && !(x.id in Object.prototype),
        'Ungültige ID: ' + x.id,
      )
      if (!['codes', 'evolutions'].includes(k))
        check(typeof x.name === 'string' && x.name.trim(), 'Name fehlt: ' + x.id)
      for (const f of ['start', 'end'])
        if (x[f])
          check(
            /^\d{4}-\d\d-\d\dT/.test(x[f]) && Number.isFinite(Date.parse(x[f])),
            'Ungültiges Datum: ' + x.id,
          )
      if (x.start && x.end) check(Date.parse(x.start) < Date.parse(x.end), 'Zeitraum prüfen: ' + x.id)
      if (x.start || x.end)
        for (const v of [x.start, x.end].filter(Boolean)) {
          const [year, month, date] = v.slice(0, 10).split('-').map(Number)
          check(
            new Date(Date.UTC(year, month - 1, date)).getUTCDate() === date,
            'Kalendertag prüfen: ' + x.id,
          )
        }
      if (x.color) check(/^#[a-f0-9]{6}$/i.test(x.color), 'Farbe prüfen')
    }
  }
  for (const b of home?.banners || []) {
    check(
      typeof b.enabled === 'boolean' && ['none', 'booster', 'image'].includes(b.visual),
      'Bannerbild prüfen.',
    )
    check(['none', 'boosters', 'events', 'album'].includes(b.link), 'Bannerziel prüfen.')
    for (const key of ['subtitle', 'description', 'button', 'background', 'artwork'])
      check(typeof (b[key] ?? '') === 'string', 'Bannerfeld prüfen.')
    if (b.visual === 'image') check(b.artwork, 'Bitte ein Motiv auswählen oder „Ohne Motiv“ wählen.')
    if (b.visual === 'booster')
      check(
        d.boosters.some((row) => row.id === b.boosterId),
        'Bitte den abgebildeten Booster wählen.',
      )
    if (['boosters', 'events'].includes(b.link))
      check(
        d[b.link].some((row) => row.id === b.targetId),
        'Bitte ein Ziel für den Banner wählen.',
      )
  }
  for (const p of assets(d)) check(validPath(p), 'Ungültiger Bildpfad: ' + p)
  const refs = (k, a) => {
    check(Array.isArray(a), 'Liste fehlt: ' + k)
    for (const id of a) item(d[k], id)
  }
  check(
    d.config.fixedTiers === 1 && !d.rarities.length && !d.variants.length && !d.evolutions.length,
    'Die Seltenheiten sind fest vorgegeben.',
  )
  for (const c of d.cards) {
    range(c)
    check(!('rarityId' in c), 'Seltenheiten am Exemplar speichern.')
    check(c.artwork, 'Bild fehlt: ' + c.name)
    check(typeof c.obtainable === 'boolean', 'Karteneigenschaften prüfen: ' + c.name)
    item(d.editions, c.editionId)
    refs('categories', c.categoryIds)
    check(['draft', 'published', 'archived'].includes(c.status), 'Status prüfen: ' + c.name)
    number(c.collectionOrder)
    if (c.status === 'draft') warnings.push('Entwurf wird ausgelassen: ' + c.name)
  }
  for (const b of d.boosters) {
    check(
      !('maximum' in b || 'minimum' in b || 'weights' in b || 'variantWeights' in b),
      'Seltenheiten werden pro Karte festgelegt.',
    )
    number(b.price)
    number(b.size, 1, 100)
    refs('cards', [...b.include, ...b.exclude])
    refs('categories', b.tags)
    refs('editions', b.editions)
    if (b.event) item(d.events, b.event)
    if (b.suspended) {
      check(['archive', 'review'].includes(b.suspended))
      warnings.push('Booster pausiert · ' + b.name)
    } else prepare(d, b)
  }
  const rewards = (rows, code = false) => {
    for (const r of rows) {
      check(['currency', 'card', 'booster'].includes(r.type), 'Belohnung prüfen')
      number(r.quantity, 1, r.type === 'currency' ? 1e8 : 1000)
      if (r.type === 'card') {
        if (item(d.cards, r.cardId).status === 'archived')
          warnings.push('Legacy-Belohnung pausiert · ' + item(d.cards, r.cardId).name)
        check(
          range(item(d.cards, r.cardId)).some((t) => t.id === r.variantId),
          'Belohnung liegt außerhalb der Seltenheiten dieser Karte.',
        )
        check(
          tier(r.variantId) && (code || r.variantId !== 'holographic'),
          'Holographic gibt es nur in Spezialboostern und per Code.',
        )
      }
      if (r.type === 'booster') item(d.boosters, r.boosterId)
    }
  }
  check(new Set(d.codes.map((x) => x.codeHash)).size === d.codes.length, 'Doppelter Gutschein')
  for (const x of d.codes)
    check(
      /^[a-f0-9]{64}$/.test(x.codeHash) &&
        Object.keys(x).every((k) =>
          ['id', 'codeHash', 'enabled', 'start', 'end', 'rewards'].includes(k),
        ),
      'Ungültiger Gutscheinhash',
    )
  for (const x of [...d.events, ...d.achievements, ...d.editions, ...d.codes]) {
    rewards(x.rewards, d.codes.includes(x))
    if (x.booster) item(d.boosters, x.booster)
    if (x.discount != null) number(x.discount, 0, 100)
    if (x.multiplier != null) number(x.multiplier, 1, 100)
    if (x.metric === 'rarity') check(tier(x.filter), 'Seltenheit auswählen')
    if (x.target != null) number(x.target, 1)
    if (['edition', 'category'].includes(x.metric))
      item(d[{ edition: 'editions', category: 'categories', rarity: 'rarities' }[x.metric]], x.filter)
    for (const day of x.calendar || []) rewards(day)
  }
  for (const x of d.events) {
    check(
      ['daily', 'calendar', 'discount', 'gift', 'recycling', 'special', 'quest'].includes(x.type),
      'Ereignistyp prüfen',
    )
    if (x.type === 'discount') number(x.discount, 1, 100)
    if (x.type === 'calendar')
      check(x.start && x.calendar?.length, 'Kalender braucht Startdatum und Tagesbelohnungen.')
    if (x.type === 'recycling') number(x.multiplier, 1, 100)
    if (x.type === 'quest') number(x.target, 1)
  }
  for (const x of d.achievements) number(x.target, 1)
  for (const x of d.editions) number(x.order)
  for (const x of [...d.boosters, ...d.evolutions, ...d.codes, ...d.events, ...d.achievements])
    check(typeof x.enabled === 'boolean', 'Aktivierungsstatus fehlt: ' + x.id)
  for (const x of d.boosters)
    check(
      typeof x.duplicates === 'boolean' && typeof x.protection === 'boolean',
      'Duplikatregeln fehlen: ' + x.id,
    )
  for (const x of d.codes) check(!x.enabled || x.rewards.length, 'Gutschein ohne Belohnung: ' + x.id)
  const p = d.config.peer
  check(
    p &&
      /^[a-zA-Z0-9-]+$/.test(p.namespace) &&
      typeof p.host === 'string' &&
      Array.isArray(p.iceServers),
    'WebRTC-Konfiguration prüfen',
  )
  check(
    !Object.keys(d.config).some((x) => /token|password|secret/i.test(x)),
    'Keine Zugangsdaten veröffentlichen',
  )
  const e = d.economy
  rewards(e.start)
  rewards(e.daily)
  rewards(e.streak)
  number(e.interval, 1, 365)
  check(d.config.title && e.name, 'Grundeinstellungen fehlen.')
  return warnings
}
export function published(d) {
  const copy = normalize(structuredClone(d))
  copy.cards = copy.cards.filter((c) => c.status !== 'draft')
  validate(copy)
  return copy
}
export function simulate(d, b, n) {
  const p = prepare(d, b),
    cards = {},
    rarities = {}
  let repeats = 0
  for (let i = 0; i < n; i++) {
    let drawn = draw(p, [], Math.random)
    repeats += drawn.length - new Set(drawn.map((x) => x.cardId)).size
    for (const c of drawn)
      for (const [obj, key] of [
        [cards, c.cardId],
        [rarities, c.variantId],
      ])
        obj[key] = (obj[key] || 0) + 1
  }
  return { cards, rarities, repeats: repeats / n, bonus: n * b.bonus }
}
