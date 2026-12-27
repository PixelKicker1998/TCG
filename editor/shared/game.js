import { item, uid, check, draw, prepare, number, active } from './rules.js'
import { tier, higher, score } from './tiers.js'
export const free = (x) => !x.favorite && !x.reserved
export const copies = (s, id) =>
  s.cards
    .filter((x) => x.cardId === id)
    .sort(
      (a, b) =>
        tier(b.variantId).order - tier(a.variantId).order || Number(b.favorite) - Number(a.favorite),
    )
export function saleOptions(stack) {
  const extra = stack.slice(1).filter(free)
  return extra.filter((x) => x.variantId === extra.at(-1).variantId)
}
export function upgradeOptions(stack, id) {
  return higher(id) ? stack.filter((c) => c.variantId === id && free(c)) : []
}
export const day = (now = Date.now()) => Math.floor(now / 86400000)
export function initial(d) {
  let s = {
    schema: 3,
    id: uid(),
    revision: 0,
    created: Date.now(),
    name: 'Sammler',
    avatar: '',
    balance: 0,
    packs: {},
    cards: [],
    seen: {},
    variants: {},
    claimed: {},
    history: [],
    trades: {},
    settings: {},
    streak: 0,
    lastDay: -1,
    awaitingLaunch: !d.cards.length && !d.boosters.length && !d.economy.start.length,
  }
  reward(d, s, d.economy.start, 'start')
  award(d, s, Date.now())
  return s
}
export function initialize(d, current, ranks) {
  if (!current) return initial(d)
  verify(d, current, ranks)
  if (current.awaitingLaunch && (d.economy.start.length || d.cards.length || d.boosters.length)) {
    reward(d, current, d.economy.start, 'start')
    current.awaitingLaunch = false
    award(d, current, Date.now())
    current.revision++
  }
  return current
}
export function migrate(s, ranks = {}) {
  if (s.schema === 1) {
    s.trades ??= {}
    s.settings ??= {}
    s.revision ??= 0
    s.schema = 2
  }
  if (s.schema === 2) {
    const cards = [
      ...s.cards,
      ...s.history.flatMap((e) => [...(e.cards || []), ...(e.inputs || []), e.card].filter(Boolean)),
      ...Object.values(s.trades).flatMap((t) => t.incoming),
    ]
    s.variants = {}
    for (const c of cards) {
      c.variantId = ranks[c.cardId] || tier(c.variantId)?.id || 'common'
      delete c.locked
      s.variants[c.variantId] ??= c.obtainedAt || s.created
    }
    s.schema = 3
  }
  check(s.schema === 3, 'Spielstandversion nicht unterstützt.')
  return s
}
export function validCard(d, c) {
  check(
    typeof c.instanceId === 'string' &&
      /^[a-f0-9-]{36}$/.test(c.instanceId) &&
      item(d.cards, c.cardId) &&
      tier(c.variantId),
    'Ungültiges Exemplar',
  )
}
export function verify(d, s, ranks) {
  migrate(s, ranks)
  number(s.balance)
  number(s.revision)
  number(s.streak)
  number(s.lastDay, -1)
  check(
    /^[a-f0-9-]{36}$/.test(s.id) &&
      typeof s.name === 'string' &&
      s.name.trim() &&
      s.name.length <= 40 &&
      Number.isFinite(s.created) &&
      typeof s.avatar === 'string',
    'Profil prüfen',
  )
  for (const obj of [s.seen, s.variants, s.packs, s.trades, s.settings, s.claimed])
    check(obj?.constructor === Object, 'Ungültiges Datenformat')
  check(
    Array.isArray(s.history) &&
      s.history.every(
        (x) => typeof x.id === 'string' && typeof x.type === 'string' && Number.isFinite(x.time),
      ) &&
      new Set(s.history.map((x) => x.id)).size === s.history.length,
    'Historie ungültig',
  )
  for (const h of s.history) {
    check(
      Number.isSafeInteger(h.delta) && Array.isArray(h.cards ?? []) && Array.isArray(h.inputs ?? []),
      'Historienwerte ungültig',
    )
    for (const c of [...(h.cards ?? []), ...(h.inputs ?? []), ...(h.card ? [h.card] : [])])
      validCard(d, c)
    if (h.type === 'upgrade' || h.type === 'evolve' || h.type === 'fusion')
      check(h.card && s.seen[h.card.cardId], 'Ergebnis fehlt')
  }
  check(!s.avatar || s.seen[s.avatar], 'Unbekanntes Profilbild')
  for (const t of Object.values(s.claimed)) check(Number.isFinite(t) && t > 0, 'Einlösung ungültig')
  for (const [id, n] of Object.entries(s.packs)) {
    item(d.boosters, id)
    number(n)
  }
  for (const [id, time] of Object.entries(s.seen)) {
    item(d.cards, id)
    check(Number.isFinite(time) && time > 0)
  }
  for (const id of Object.keys(s.variants)) check(tier(id))
  check(
    Array.isArray(s.cards) && new Set(s.cards.map((x) => x.instanceId)).size === s.cards.length,
    'Doppelte Instanz',
  )
  for (const c of s.cards) {
    validCard(d, c)
    check(
      s.seen[c.cardId] &&
        s.variants[c.variantId] &&
        typeof c.favorite === 'boolean' &&
        Number.isFinite(c.obtainedAt),
      'Ungültige Besitzdaten',
    )
    if (c.reserved) check(s.trades[c.reserved]?.out.includes(c.instanceId))
  }
  for (const [id, t] of Object.entries(s.trades)) {
    check(
      t.id === id &&
        /^[a-f0-9-]{36}$/.test(id) &&
        ['prepared', 'committed', 'done', 'cancelled'].includes(t.status) &&
        typeof t.partner === 'string' &&
        Array.isArray(t.incoming) &&
        Array.isArray(t.out),
      'Tauschprotokoll prüfen',
    )
    for (const c of t.incoming) validCard(d, c)
    if (t.status === 'prepared')
      for (const instance of t.out)
        check(s.cards.find((x) => x.instanceId === instance)?.reserved === id, 'Reservierung fehlt')
  }
  return s
}
function add(d, s, row, source) {
  const c = {
    instanceId: row.instanceId || uid(),
    cardId: row.cardId,
    variantId: row.variantId,
    source,
    obtainedAt: Date.now(),
    favorite: false,
  }
  validCard(d, c)
  check(!s.cards.some((x) => x.instanceId === c.instanceId), 'Exemplar schon vorhanden')
  s.cards.push(c)
  s.seen[c.cardId] ??= c.obtainedAt
  s.variants[c.variantId] ??= c.obtainedAt
  return c
}
function reward(d, s, rows, source) {
  for (const r of rows) {
    if (r.type === 'currency') s.balance += r.quantity
    if (r.type === 'booster') s.packs[r.boosterId] = (s.packs[r.boosterId] || 0) + r.quantity
    if (r.type === 'card')
      check(
        tier(r.variantId) && (r.variantId !== 'holographic' || source.startsWith('code:')),
        'Nur per Spezialbooster oder Code.',
      )
    if (r.type === 'card') for (let i = 0; i < r.quantity; i++) add(d, s, r, source)
  }
}
export const events = (d, t = Date.now()) => d.events.filter((e) => active(e, t))
export const available = (d, x, t = Date.now()) =>
  active(x, t) && (!x.event || active(item(d.events, x.event), t))
export function effective(d, base, t) {
  let b = structuredClone(base)
  for (const e of events(d, t).filter((e) => !e.booster || e.booster === b.id)) {
    if (e.discount) b.price = Math.round(b.price * (1 - e.discount / 100))
  }
  return b
}
export function recycling(d, x, t) {
  return (
    tier(x.variantId).recycle *
    events(d, t)
      .filter((e) => e.type === 'recycling')
      .reduce((n, e) => n * e.multiplier, 1)
  )
}
export const count = (s, type) => s.history.filter((x) => x.type === type).length
export function progress(d, s, x) {
  const m = x.metric
  if (m === 'score') return score(s)
  if (m === 'rarity') return s.cards.filter((c) => c.variantId === x.filter).length
  if (['trade', 'open', 'upgrade', 'recycle'].includes(m)) return count(s, m)
  return d.cards.filter(
    (c) =>
      s.seen[c.id] &&
      (!x.complete || c.status === 'published') &&
      (!m ||
        m === 'seen' ||
        (m === 'category' && c.categoryIds.includes(x.filter)) ||
        (m === 'family' && c.family === x.filter) ||
        (m === 'edition' && c.editionId === x.filter)),
  ).length
}
export function eventReward(e, t = Date.now()) {
  const index = day(t) - day(Date.parse(e.start))
  return {
    key: 'event:' + e.id + (['daily', 'calendar'].includes(e.type) ? ':' + day(t) : ''),
    rows: e.type === 'calendar' ? e.calendar[index] || [] : e.rewards,
  }
}
function claim(d, s, key, rows, t) {
  check(!s.claimed[key] && rows.length, 'Schon abgeholt oder keine Belohnung verfügbar.')
  s.claimed[key] = t
  reward(d, s, rows, key)
}
function award(d, s, t) {
  const achievements = [
    ...d.achievements.filter((x) => x.enabled),
    ...d.editions.map((e) => ({
      ...e,
      id: 'edition:' + e.id,
      complete: true,
      metric: 'edition',
      filter: e.id,
      target: d.cards.filter((c) => c.editionId === e.id && c.status === 'published').length,
    })),
  ]
  let changed = true
  while (changed) {
    changed = false
    for (const x of achievements) {
      let k = 'award:' + x.id
      if (!s.claimed[k] && x.target && progress(d, s, x) >= x.target) {
        s.claimed[k] = t
        reward(d, s, x.rewards, k)
        changed = true
      }
    }
  }
}
export function apply(d, s, a, t = Date.now()) {
  check(!s.history.some((x) => x.id === a.id), 'Vorgang bereits gebucht.')
  const { type, key } = a,
    entry = { id: a.id || uid(), type, time: t, key },
    before = s.balance
  const find = (id) =>
    check(
      s.cards.find((x) => x.instanceId === id),
      'Exemplar nicht vorhanden',
    )
  const remove = (ids) => (s.cards = s.cards.filter((c) => !ids.includes(c.instanceId)))
  switch (type) {
    case 'buy':
    case 'open': {
      let b = effective(d, item(d.boosters, key), t)
      if (type === 'buy') {
        check(available(d, b, t) && s.balance >= b.price, 'Nicht verfügbar oder Guthaben zu gering.')
        s.balance -= b.price
        s.packs[key] = (s.packs[key] || 0) + 1
      } else {
        check(s.packs[key] > 0, 'Kein Booster vorhanden.')
        entry.bonus = b.bonus
        s.balance += entry.bonus
        s.packs[key]--
        entry.cards = draw(
          prepare(d, b),
          s.cards.map((x) => x.cardId),
        ).map((row) => {
          const fresh = !s.seen[row.cardId]
          return { ...add(d, s, row, type), fresh }
        })
      }
      break
    }
    case 'favorite': {
      const c = find(key)
      check(!c.reserved, 'Für Tausch reserviert.')
      c[type] = !c[type]
      break
    }
    case 'recycle': {
      const c = find(key)
      check(
        saleOptions(copies(s, c.cardId)).includes(c),
        'Nur die niedrigsten freien Duplikate sind verkäuflich.',
      )
      entry.card = c
      s.balance += recycling(d, c, t)
      remove([key])
      break
    }
    case 'upgrade': {
      const stack = copies(s, a.cardId)
      const inputs = upgradeOptions(stack, key).slice(0, 5)
      check(inputs.length === 5, 'Du brauchst fünf freie Exemplare derselben Stufe.')
      entry.inputs = inputs
      remove(inputs.map((c) => c.instanceId))
      entry.card = add(d, s, { cardId: a.cardId, variantId: higher(key).id }, type)
      break
    }
    case 'daily': {
      const e = d.economy,
        n = day(t)
      check(e.dailyEnabled && n > s.lastDay, 'Heute bereits abgeholt.')
      s.streak = n === s.lastDay + 1 ? s.streak + 1 : 1
      s.lastDay = n
      claim(d, s, 'daily:' + n, [...e.daily, ...(s.streak % e.interval === 0 ? e.streak : [])], t)
      break
    }
    case 'event': {
      const e = item(d.events, key),
        r = eventReward(e, t)
      check(active(e, t) && (!e.target || progress(d, s, e) >= e.target), 'Event noch nicht verfügbar.')
      claim(d, s, r.key, r.rows, t)
      break
    }
    case 'code': {
      const c = check(
        d.codes.find((x) => x.codeHash === key && active(x, t)),
        'Code ist ungültig oder abgelaufen.',
      )
      claim(d, s, 'code:' + c.id, c.rewards, t)
      entry.key = c.id
      break
    }
    case 'profile': {
      check(a.name.trim() && a.name.length <= 40)
      s.name = a.name.trim()
      s.avatar = a.avatar
      s.settings = a.settings
      break
    }
    case 'prepare': {
      check(
        !Object.values(s.trades).some(
          (t) => t.partner === a.partner && ['prepared', 'committed'].includes(t.status),
        ),
        'Mit dieser Person ist noch ein Tausch offen.',
      )
      check(
        !Object.hasOwn(s.trades, key) &&
          /^[a-f0-9-]{36}$/.test(key) &&
          a.out.length &&
          a.incoming.length,
        'Tausch ungültig.',
      )
      for (const id of a.out) {
        const c = find(id)
        check(free(c), 'Exemplar nicht verfügbar')
        c.reserved = key
      }
      check(new Set(a.out).size === a.out.length, 'Doppelte Exemplare')
      const incoming = a.incoming.map(({ instanceId, cardId, variantId }) => ({
        instanceId,
        cardId,
        variantId,
      }))
      for (const c of incoming) {
        validCard(d, c)
        check(!s.cards.some((x) => x.instanceId === c.instanceId), 'Exemplar schon vorhanden.')
      }
      check(new Set(incoming.map((x) => x.instanceId)).size === incoming.length)
      s.trades[key] = {
        id: key,
        status: 'prepared',
        out: a.out,
        incoming,
        partner: a.partner,
        version: a.version,
      }
      break
    }
    case 'cancel':
    case 'trade':
    case 'ack': {
      const x = s.trades[key]
      check(x && x.partner === a.partner && x.version === a.version, 'Tausch stimmt nicht überein.')
      if (type === 'ack') {
        check(x.status === 'committed')
        x.status = 'done'
        break
      }
      check(x.status === 'prepared', 'Tausch bereits bearbeitet')
      for (const id of x.out) {
        const c = find(id)
        check(c.reserved === key)
        delete c.reserved
      }
      if (type === 'cancel') {
        x.status = 'cancelled'
        break
      }
      entry.inputs = x.out.map(find)
      remove(x.out)
      for (const row of x.incoming) add(d, s, row, 'trade')
      x.status = 'committed'
      break
    }
    default:
      throw Error('Aktion unbekannt')
  }
  s.history.push(entry)
  award(d, s, t)
  number(s.balance)
  entry.delta = s.balance - before
  return entry
}
