import { check, item, prepare, ordered } from './rules.js'

export const soundtrack = (config) =>
  config.music ?? {
    tracks: [{ id: 'original', name: 'Dentara', path: 'soundtrack.mp3' }],
    active: 'original',
  }

export function visibleCards(d, s) {
  const owned = new Set(s.cards.map((c) => c.cardId))
  return ordered(d).filter(
    (c) => c.status === 'published' || (c.status === 'archived' && owned.has(c.id)),
  )
}
export function categoriesFor(d, cards) {
  const used = new Set(cards.flatMap((c) => c.categoryIds))
  return d.categories.filter((x) => !x.archived && used.has(x.id))
}
export function checkContinuity(previous, next) {
  for (const k of ['cards', 'boosters']) {
    const ids = new Set([...next[k].map((x) => x.id), ...(next.config.removed?.[k] || [])])
    for (const id of [...previous[k].map((x) => x.id), ...(previous.config.removed?.[k] || [])])
      check(
        ids.has(id),
        'Dauerhafte ID fehlt: ' + id + ' · Aktuellen Stand laden und im Studio löschen.',
      )
  }
}

function filterRewards(d, keep) {
  for (const key of ['start', 'daily', 'streak']) d.economy[key] = d.economy[key].filter(keep)
  for (const x of [...d.editions, ...d.achievements, ...d.events, ...d.codes]) {
    x.rewards = x.rewards.filter(keep)
    if (x.calendar) x.calendar = x.calendar.map((day) => day.filter(keep))
  }
}

// Keep dormant rewards in Studio so restoring an archived card restores its links.
export function playable(data) {
  const d = structuredClone(data)
  const cards = new Set(d.cards.filter((x) => x.status === 'published').map((x) => x.id))
  const packs = new Set(d.boosters.filter((x) => !x.suspended).map((x) => x.id))
  filterRewards(d, (r) =>
    r.type === 'card' ? cards.has(r.cardId) : r.type === 'booster' ? packs.has(r.boosterId) : true,
  )
  if (!d.economy.daily.length) d.economy.dailyEnabled = false
  for (const c of d.codes) if (!c.rewards.length) c.enabled = false
  const hidden = new Set(d.categories.filter((x) => x.archived).map((x) => x.id))
  for (const x of [...d.events, ...d.achievements])
    if (x.metric === 'category' && hidden.has(x.filter)) x.enabled = false
  return d
}

// Only suppress packs invalidated by an archive operation. Editing them still requires a valid pool.
export function reconcile(d, previous) {
  const archived = new Set(
    d.cards
      .filter(
        (c) =>
          c.status === 'archived' &&
          previous.cards.some((old) => old.id === c.id && old.status === 'published'),
      )
      .map((c) => c.id),
  )
  const paused = []
  for (const b of d.boosters) {
    if (!b.suspended && !archived.size) continue
    if (b.suspended === 'review') continue
    try {
      prepare(d, b)
      delete b.suspended
    } catch (e) {
      if (!b.suspended) paused.push(b.name)
      b.suspended = 'archive'
    }
  }
  return paused
}

export function removeEntry(d, k, id) {
  const x = item(d[k], id)
  const impact = []
  const warn = (row) => {
    if (!impact.includes(row.name || row.id)) impact.push(row.name || row.id)
  }
  const without = (ids) => ids.filter((v) => v !== id)
  if (k === 'editions') {
    const used = d.cards.filter((c) => c.editionId === id)
    check(
      !used.length,
      'Zuerst die Karten einer anderen Edition zuordnen oder löschen · ' +
        used
          .slice(0, 3)
          .map((c) => c.name)
          .join(', '),
    )
  }
  if (k === 'cards' || k === 'boosters') {
    d.config.removed ??= {}
    ;(d.config.removed[k] ??= []).push(id)
    filterRewards(d, (r) => !(k === 'cards' ? r.cardId === id : r.boosterId === id))
    for (const c of d.codes)
      if (!c.rewards.length) {
        c.enabled = false
        warn(c)
      }
    if (!d.economy.daily.length) d.economy.dailyEnabled = false
  }
  d[k] = d[k].filter((row) => row !== x)
  if (k === 'categories') for (const c of d.cards) c.categoryIds = without(c.categoryIds)
  for (const b of d.boosters) {
    if (k === 'events' && b.event === id) {
      delete b.event
      b.enabled = false
      warn(b)
    }
    const key = { categories: 'tags', editions: 'editions', cards: 'include' }[k]
    if (key && b[key].includes(id)) {
      b[key] = without(b[key])
      // An empty positive filter can mean "all cards". Require explicit review.
      if (!b[key].length && (key !== 'include' || (!b.tags.length && !b.editions.length))) {
        b.suspended = 'review'
        b.enabled = false
        warn(b)
      }
    }
    if (k === 'cards') {
      b.exclude = without(b.exclude)
      if (b.guaranteed.includes(id)) {
        b.guaranteed = without(b.guaranteed)
        warn(b)
      }
    }
    try {
      prepare(d, b)
    } catch {
      if (!b.suspended) b.suspended = 'archive'
      warn(b)
    }
  }
  for (const row of [...d.events, ...d.achievements]) {
    if (k === 'boosters' && row.booster === id) {
      delete row.booster
      row.enabled = false
      warn(row)
    }
    if (
      row.filter === id &&
      ((row.metric === 'category' && k === 'categories') ||
        (row.metric === 'edition' && k === 'editions'))
    ) {
      row.metric = 'seen'
      delete row.filter
      row.enabled = false
      warn(row)
    }
  }
  for (const b of d.config.home?.banners || []) {
    if (b.link === k && b.targetId === id) {
      b.link = 'none'
      delete b.targetId
      b.enabled = false
      warn(b)
    }
    if (k === 'boosters' && b.boosterId === id) {
      b.visual = 'none'
      delete b.boosterId
      b.enabled = false
      warn(b)
    }
  }
  return impact
}
