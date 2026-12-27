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
export const validPath = (p) =>
  typeof p === 'string' && /^assets\/(?:[\w-]+\/)*[\w-]+\.(?:png|webp|jpe?g)$/.test(p)
export const assets = (d) => [
  ...new Set(
    lists
      .flatMap((k) => d[k].flatMap((x) => [x.artwork, x.silhouette]))
      .concat(d.economy.artwork)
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
export function ordered(d) {
  const done = new Set(),
    pending = new Set(),
    result = []
  const visit = (id) => {
    if (done.has(id)) return
    check(!pending.has(id), 'Kreis in der Evolution bei ' + id)
    pending.add(id)
    for (const r of d.evolutions.filter((x) => x.resultCardId === id))
      for (const i of r.ingredients) visit(i.cardId)
    result.push(item(d.cards, id))
    done.add(id)
    pending.delete(id)
  }
  const sorted = d.cards.slice().sort((a, b) => a.collectionOrder - b.collectionOrder)
  for (const card of sorted)
    for (const c of (card.family ? sorted.filter((x) => x.family === card.family) : [card]).sort(
      (a, b) => a.stage - b.stage,
    ))
      visit(c.id)
  return result
}
export const rank = (d, c) => item(d.rarities, c.rarityId).order
export const pool = (d, b) =>
  d.cards.filter(
    (c) =>
      c.status === 'published' &&
      !item(d.rarities, c.rarityId).archived &&
      c.obtainable &&
      !b.exclude.includes(c.id) &&
      (b.include.includes(c.id) ||
        ((b.editions.length || b.tags.length || !b.include.length) &&
          (!b.editions.length || b.editions.includes(c.editionId)) &&
          (!b.tags.length || c.categoryIds.some((t) => b.tags.includes(t))))),
  )
const weight = (weights, row) => weights[row.id] ?? row.weight
export function prepare(d, b) {
  const cards = pool(d, b)
  check(cards.length, 'Leerer Ziehpool: ' + b.name)
  const threshold = b.minimum ? item(d.rarities, b.minimum).order : 0
  const fixed = b.guaranteed.map((id) => item(cards, id))
  check(
    fixed.length <= b.size && (b.duplicates || new Set(fixed).size === fixed.length),
    'Unmögliche Garantien: ' + b.name,
  )
  const eligible = cards.filter((c) => weight(b.weights, item(d.rarities, c.rarityId)) > 0)
  const available = eligible.filter((x) => b.duplicates || !fixed.includes(x))
  const need = b.size - fixed.length
  check(
    !need || (available.length && (b.duplicates || available.length >= need)),
    'Zu wenige ziehbare Karten: ' + b.name,
  )
  const special = b.minimum && !fixed.some((x) => rank(d, x) >= threshold)
  check(
    !special || (need && available.some((x) => rank(d, x) >= threshold)),
    'Mindestseltenheit unerreichbar: ' + b.name,
  )
  const variants = new Map(
    cards.map((c) => {
      const rows = d.variants.filter(
        (v) =>
          c.availableVariants.includes(v.id) &&
          !v.archived &&
          (!v.unlock || v.unlock === 'draw') &&
          weight(b.variantWeights, v) > 0,
      )
      check(rows.length, 'Keine ziehbare Variante: ' + c.name)
      return [c, rows]
    }),
  )
  const odds = d.rarities
    .map((r) => ({ ...r, weight: weight(b.weights, r) }))
    .filter((r) => eligible.some((x) => x.rarityId === r.id))
  return { b, d, eligible, fixed, special, threshold, variants, odds }
}
function pick(rows, w, rng) {
  let n = rng() * rows.reduce((s, x) => s + w(x), 0)
  for (const x of rows) if ((n -= w(x)) < 0) return x
  return rows.at(-1)
}
export const random = () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296
export function draw(
  { b, d, eligible, fixed, special, threshold, variants, odds },
  owned = [],
  rng = random,
) {
  const selected = fixed.slice()
  while (selected.length < b.size) {
    let opts = eligible.filter(
      (c) =>
        (b.duplicates || !selected.includes(c)) &&
        (!special || selected.length !== fixed.length || rank(d, c) >= threshold),
    )
    if (b.protection) {
      let fresh = opts.filter((x) => !owned.includes(x.id) && !selected.includes(x))
      if (fresh.length) opts = fresh
    }
    const rarity = pick(
      odds.filter((r) => opts.some((c) => c.rarityId === r.id)),
      (r) => r.weight,
      rng,
    )
    const same = opts.filter((c) => c.rarityId === rarity.id)
    selected.push(same[Math.floor(rng() * same.length)])
  }
  return selected.map((c) => ({
    cardId: c.id,
    variantId: pick(variants.get(c), (v) => weight(b.variantWeights, v), rng).id,
  }))
}
export function validate(d) {
  const warnings = []
  for (const k of lists) {
    check(
      Array.isArray(d[k]) && new Set(d[k].map((x) => x.id)).size === d[k].length,
      'Doppelte ID oder ungültiger Katalog: ' + k,
    )
    for (const x of d[k]) {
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
  for (const p of assets(d)) check(validPath(p), 'Ungültiger Bildpfad: ' + p)
  const refs = (k, a) => {
    check(Array.isArray(a), 'Liste fehlt: ' + k)
    for (const id of a) item(d[k], id)
  }
  for (const x of [...d.rarities, ...d.variants]) {
    number(x.order)
    number(x.weight)
    number(x.recycle)
    if (x.intensity != null) number(x.intensity, 0, 100)
  }
  for (const c of d.cards) {
    check(c.artwork, 'Bild fehlt: ' + c.name)
    check(
      typeof c.obtainable === 'boolean' && typeof c.isEvolution === 'boolean',
      'Karteneigenschaften prüfen: ' + c.name,
    )
    item(d.editions, c.editionId)
    item(d.rarities, c.rarityId)
    refs('categories', c.categoryIds)
    refs('variants', c.availableVariants)
    check(
      c.availableVariants.length && ['draft', 'published', 'archived'].includes(c.status),
      'Status oder Varianten prüfen: ' + c.name,
    )
    number(c.collectionOrder)
    number(c.stage, 1)
    if (c.recycle != null) number(c.recycle)
    if (c.status === 'draft') warnings.push('Entwurf wird ausgelassen: ' + c.name)
  }
  for (const b of d.boosters) {
    number(b.price)
    number(b.size, 1, 100)
    refs('cards', [...b.include, ...b.exclude])
    refs('categories', b.tags)
    refs('editions', b.editions)
    for (const [w, k] of [
      [b.weights, 'rarities'],
      [b.variantWeights, 'variants'],
    ]) {
      refs(k, Object.keys(w))
      Object.values(w).forEach((n) => number(n))
    }
    if (b.event) item(d.events, b.event)
    prepare(d, b)
  }
  const variant = (id, v) => {
    let c = item(d.cards, id)
    check(c.availableVariants.includes(v), 'Variante für ' + c.name + ' fehlt.')
  }
  for (const r of d.evolutions) {
    number(r.cost)
    variant(r.resultCardId, r.variantId)
    check(
      r.ingredients.length && new Set(r.ingredients.map((i) => i.cardId)).size === r.ingredients.length,
      'Zutaten fehlen oder sind doppelt: ' + r.id,
    )
    if (r.event) item(d.events, r.event)
    for (const i of r.ingredients) {
      number(i.quantity, 1, 100)
      let c = item(d.cards, i.cardId)
      if (i.minimum)
        check(
          c.availableVariants.some(
            (v) => item(d.variants, v).order >= item(d.variants, i.minimum).order,
          ),
          'Unmögliche Mindestvariante',
        )
    }
  }
  ordered(d)
  for (const v of d.variants)
    if (v.from) {
      check(item(d.variants, v.from).order < v.order, 'Veredelung muss höherwertig sein.')
      number(v.quantity, 1, 100)
      number(v.cost)
    }
  const rewards = (rows) => {
    for (const r of rows) {
      check(['currency', 'card', 'booster'].includes(r.type), 'Belohnung prüfen')
      number(r.quantity, 1, r.type === 'currency' ? 1e8 : 1000)
      if (r.type === 'card') variant(r.cardId, r.variantId)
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
    rewards(x.rewards)
    if (x.booster) item(d.boosters, x.booster)
    if (x.discount != null) number(x.discount, 0, 100)
    if (x.multiplier != null) number(x.multiplier, 1, 100)
    if (x.rarity) item(d.rarities, x.rarity)
    if (x.target != null) number(x.target, 1)
    if (['edition', 'category', 'rarity'].includes(x.metric))
      item(d[{ edition: 'editions', category: 'categories', rarity: 'rarities' }[x.metric]], x.filter)
    for (const day of x.calendar || []) rewards(day)
  }
  for (const x of d.events) {
    check(
      ['daily', 'calendar', 'discount', 'gift', 'recycling', 'odds', 'special', 'quest'].includes(
        x.type,
      ),
      'Ereignistyp prüfen',
    )
    if (x.type === 'discount') number(x.discount, 1, 100)
    if (x.type === 'odds') item(d.rarities, x.rarity)
    if (x.type === 'calendar')
      check(x.start && x.calendar?.length, 'Kalender braucht Startdatum und Tagesbelohnungen.')
    if (x.rarity || x.type === 'recycling') number(x.multiplier, 1, 100)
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
  for (const x of d.evolutions) check(typeof x.consume === 'boolean', 'Verbrauchsregel fehlt: ' + x.id)
  for (const x of d.variants)
    check(
      ['none', 'holo', 'foil', 'prism', 'reverse', 'animated'].includes(x.effect),
      'Effekt prüfen: ' + x.id,
    )
  for (const x of d.codes) check(x.rewards.length, 'Gutschein ohne Belohnung: ' + x.id)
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
  check(d.config.title && e.name && d.boosters.length && d.cards.length, 'Grundeinstellungen fehlen.')
  return warnings
}
export function published(d) {
  const copy = structuredClone(d)
  copy.cards = copy.cards.filter((c) => c.status !== 'draft')
  validate(copy)
  return copy
}
export function simulate(d, b, n) {
  const p = prepare(d, b),
    cards = {},
    variants = {},
    rarities = {},
    expected = {}
  let repeats = 0,
    met = 0
  for (const x of p.odds) expected[x.id] = x.weight / p.odds.reduce((s, o) => s + o.weight, 0)
  const lookup = new Map(d.cards.map((x) => [x.id, x]))
  for (let i = 0; i < n; i++) {
    let drawn = draw(p, [], Math.random)
    repeats += drawn.length - new Set(drawn.map((x) => x.cardId)).size
    if (drawn.some((x) => rank(d, lookup.get(x.cardId)) >= p.threshold)) met++
    for (const c of drawn)
      for (const [obj, key] of [
        [cards, c.cardId],
        [variants, c.variantId],
        [rarities, lookup.get(c.cardId).rarityId],
      ])
        obj[key] = (obj[key] || 0) + 1
  }
  return { cards, variants, rarities, expected, repeats: repeats / n, met }
}
