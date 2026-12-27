import { options, esc as h, btn as B, field, opt } from './shared/ui.js'
import { uid } from './shared/rules.js'
export const sections = {
  dashboard: ['Übersicht', 'House'],
  cards: ['Karten', 'Layers'],
  media: ['Medien', 'Images'],
  editions: ['Editionen', 'Library'],
  boosters: ['Booster', 'Package'],
  evolutions: ['Evolutionen', 'GitBranch'],
  categories: ['Kategorien', 'List'],
  rarities: ['Seltenheiten', 'Gem'],
  variants: ['Varianten', 'Palette'],
  events: ['Events', 'CalendarDays'],
  codes: ['Gutscheine', 'Ticket'],
  achievements: ['Erfolge', 'Trophy'],
  economy: ['Ökonomie', 'Coins'],
  config: ['Einstellungen', 'Settings'],
  github: ['Veröffentlichung', 'Upload'],
  backup: ['Sicherung', 'Download'],
}
const fields = {
  cards:
    'id name description status collectionOrder editionId rarityId artwork full transparent silhouette categoryIds availableVariants stats recycle obtainable packs family stage isEvolution',
  bulk: 'editionId rarityId status categoryIds availableVariants packs',
  categories: 'id name color artwork archived',
  editions: 'id name description artwork color order start end rewards archived',
  rarities: 'id name color order weight recycle frame effect archived',
  variants:
    'id name color order weight recycle effect intensity unlock artwork from quantity cost archived',
  evolutions: 'id resultCardId variantId ingredients cost consume event enabled',
  boosters:
    'id name description artwork editions tags include exclude price size weights variantWeights guaranteed minimum duplicates protection start end event enabled',
  events:
    'id name description type artwork start end rewards booster discount rarity multiplier metric filter target calendar enabled',
  codes: 'id codeHash start end rewards enabled',
  achievements: 'id name metric target filter rewards enabled',
  economy: 'name symbol artwork start dailyEnabled daily interval streak',
  config: 'title hiddenTags showRarity showStage peer',
}
const labels = {
  name: 'Name',
  id: 'Dauerhafte ID',
  description: 'Beschreibung',
  status: 'Status',
  collectionOrder: 'Sammlungsnummer',
  editionId: 'Edition',
  rarityId: 'Seltenheit',
  artwork: 'Bild',
  full: 'Fertige Karte ohne Rahmen',
  transparent: 'Transparente Vorlage für Schatten',
  silhouette: 'Silhouette',
  categoryIds: 'Kategorien',
  availableVariants: 'Varianten',
  stats: 'Freie Kartenwerte',
  recycle: 'Recyclingwert',
  obtainable: 'Aus Boostern ziehbar',
  packs: 'Explizit in Boostern',
  family: 'Evolutionsfamilie',
  stage: 'Stufe',
  isEvolution: 'Ist eine Evolution',
  color: 'Farbe',
  order: 'Reihenfolge',
  weight: 'Ziehgewicht',
  archived: 'Archiviert',
  start: 'Beginn',
  end: 'Ende',
  rewards: 'Belohnungen',
  effect: 'Effekt',
  frame: 'Rahmen',
  intensity: 'Intensität in %',
  unlock: 'Freischaltung',
  from: 'Veredeln aus',
  quantity: 'Menge',
  cost: 'Kosten',
  resultCardId: 'Zielkarte',
  variantId: 'Zielvariante',
  ingredients: 'Zutaten',
  consume: 'Zutaten verbrauchen',
  event: 'Nur während Event',
  enabled: 'Aktiviert',
  editions: 'Editionen',
  tags: 'Kategorien',
  include: 'Zusätzlich enthalten',
  exclude: 'Immer ausschließen',
  price: 'Preis',
  size: 'Karten pro Pack',
  weights: 'Seltenheitsgewichte',
  variantWeights: 'Variantengewichte',
  guaranteed: 'Garantierte Karten',
  minimum: 'Mindestseltenheit',
  duplicates: 'Mehrfachziehungen zulassen',
  protection: 'Neue Karten bevorzugen',
  type: 'Eventtyp',
  booster: 'Booster für Aktion',
  discount: 'Rabatt in %',
  rarity: 'Erhöhte Seltenheit',
  multiplier: 'Multiplikator',
  metric: 'Fortschritt',
  target: 'Zielwert',
  filter: 'Kategorie, Seltenheit, Editions-ID oder Familie',
  calendar: 'Kalendertage als Belohnungslisten (JSON)',
  codeHash: 'Öffentlicher Hash',
  symbol: 'Symbol',
  dailyEnabled: 'Tägliche Geschenke',
  daily: 'Tagesgeschenk',
  interval: 'Serienlänge',
  streak: 'Serienbonus',
  title: 'Spieltitel',
  hiddenTags: 'Unentdeckte Karten über Kategorien finden',
  showRarity: 'Seltenheit bei Schatten zeigen',
  showStage: 'Stufe bei Schatten zeigen',
  peer: 'WebRTC-Signalisierung und ICE-Server (JSON)',
}
const links = {
  editionId: 'editions',
  rarityId: 'rarities',
  from: 'variants',
  resultCardId: 'cards',
  variantId: 'variants',
  event: 'events',
  minimum: 'rarities',
  booster: 'boosters',
  rarity: 'rarities',
}
const multi = {
  categoryIds: 'categories',
  availableVariants: 'variants',
  packs: 'boosters',
  editions: 'editions',
  tags: 'categories',
  include: 'cards',
  exclude: 'cards',
  guaranteed: 'cards',
}
const choices = {
  status: { published: 'Veröffentlicht', draft: 'Entwurf', archived: 'Archiviert' },
  frame: { double: 'Doppelt', solid: 'Einfach' },
  effect: {
    none: 'Keiner',
    foil: 'Folie',
    holo: 'Holografisch',
    reverse: 'Umgekehrt',
    prism: 'Prismatisch',
    animated: 'Animiert',
  },
  unlock: { draw: 'Ziehbar', special: 'Nur Belohnung oder Veredelung' },
  type: {
    gift: 'Geschenk / Jubiläum',
    daily: 'Täglich',
    calendar: 'Kalender',
    discount: 'Rabatt',
    recycling: 'Recycling',
    odds: 'Ziehbonus',
    special: 'Sonderangebot',
    quest: 'Aufgabe',
  },
  metric: {
    seen: 'Karten entdeckt',
    open: 'Booster geöffnet',
    evolve: 'Evolutionen',
    trade: 'Tausch',
    recycle: 'Recycling',
    fusion: 'Veredelungen',
    category: 'Kategorie',
    rarity: 'Seltenheit',
    edition: 'Edition',
    family: 'Familie',
  },
}
const flags =
  'full transparent obtainable isEvolution archived consume enabled duplicates protection dailyEnabled hiddenTags showRarity showStage'.split(
    ' ',
  )
const nums =
  'collectionOrder stage recycle order weight intensity quantity cost price size discount multiplier target interval'.split(
    ' ',
  )
export function blank(k, d) {
  const id = () => uid().slice(0, 8),
    common = { id: k + '-' + id(), name: '', enabled: true, color: '#ecc46c', order: d[k].length }
  let row = {
    id: common.id,
    name: '',
    color: common.color,
    order: common.order,
    ...{
      cards: {
        status: 'draft',
        availableVariants: d.variants.slice(0, 1).map((v) => v.id),
        categoryIds: [],
        editionId: d.editions[0]?.id,
        rarityId: d.rarities[0]?.id,
        obtainable: true,
        collectionOrder: d.cards.length + 1,
        stage: 1,
        stats: {},
      },
      editions: { rewards: [] },
      rarities: { weight: 1, recycle: 5 },
      variants: { weight: 1, recycle: 0, quantity: 2, cost: 0, intensity: 50 },
      evolutions: { ingredients: [], cost: 0, consume: true, enabled: true },
      boosters: {
        editions: [],
        tags: [],
        include: [],
        exclude: [],
        guaranteed: [],
        price: 100,
        size: 5,
        duplicates: true,
        weights: {},
        variantWeights: {},
        enabled: true,
      },
      events: { enabled: true, rewards: [], calendar: [], multiplier: 1 },
      codes: { enabled: true, rewards: [] },
      achievements: { enabled: true, rewards: [], target: 1 },
    }[k],
  }
  return Object.fromEntries(
    fields[k]
      .split(' ')
      .filter((x) => Object.hasOwn(row, x))
      .map((x) => [x, row[x]]),
  )
}
export function line(d, key, r = {}) {
  const sel = (k, rows, empty) =>
    '<select aria-label="' + k + '" data-part="' + k + '">' + options(rows, r[k], empty) + '</select>'
  const input = (key, v, type = 'text') =>
    '<input aria-label="' + key + '" data-part="' + key + '" type="' + type + '" value="' + h(v) + '">'
  return (
    '<div class="parts">' +
    (key === 'stats'
      ? input('name', r.name) + input('value', r.value)
      : (key === 'ingredients'
          ? ''
          : sel('type', [
              { id: 'currency', name: 'Währung' },
              { id: 'booster', name: 'Booster' },
              { id: 'card', name: 'Karte' },
            ])) +
        input('quantity', r.quantity ?? 1, 'number') +
        (key === 'ingredients'
          ? sel('cardId', d.cards) + sel('minimum', d.variants, 'Alle Varianten')
          : sel('boosterId', d.boosters) + sel('cardId', d.cards) + sel('variantId', d.variants))) +
    B('remove', '', 'X', 'plain', 'aria-label="Zeile entfernen"') +
    '</div>'
  )
}
export function form(k, x, d, media, fresh = false) {
  const many = k === 'bulk'
  return fields[k]
    .split(' ')
    .map((key) => {
      const title = k === 'economy' && key === 'start' ? 'Startgeschenk' : labels[key],
        v = x[key],
        attr = 'name="' + key + '"'
      let html = ''
      if (key === 'codeHash' && fresh) return ''
      if (flags.includes(key))
        return (
          '<label><input ' +
          attr +
          ' type="checkbox" ' +
          (v ? 'checked' : '') +
          '>' +
          title +
          '</label>'
        )
      if (key === 'artwork' || key === 'silhouette')
        return (
          '<div class="stack imagefield">' +
          field(title, '<select ' + attr + '>' + options(media, v, 'Kein Bild') + '</select>') +
          field(
            'Bild importieren',
            '<input type="file" data-upload="' + key + '" accept="image/png,image/jpeg,image/webp">',
          ) +
          '</div>'
        )
      if (multi[key])
        return (
          '<details><summary>' +
          title +
          (many ? ' hinzufügen' : '') +
          '</summary><div class="row">' +
          d[multi[key]]
            .map(
              (y) =>
                '<label><input type="checkbox" data-many="' +
                key +
                '" value="' +
                y.id +
                '" ' +
                (v?.includes(y.id) ? 'checked' : '') +
                '>' +
                h(y.name) +
                '</label>',
            )
            .join('') +
          '</div></details>'
        )
      if (key === 'weights' || key === 'variantWeights')
        return (
          '<details><summary>' +
          title +
          '</summary><div class="cols">' +
          d[key === 'weights' ? 'rarities' : 'variants']
            .map((r) =>
              field(
                r.name,
                '<input type="number" min="0" data-weight="' +
                  key +
                  '" data-id="' +
                  r.id +
                  '" placeholder="' +
                  r.weight +
                  '" value="' +
                  h(v?.[r.id]) +
                  '">',
              ),
            )
            .join('') +
          '</div></details>'
        )
      if (
        ['stats', 'ingredients', 'rewards', 'daily', 'streak'].includes(key) ||
        (k === 'economy' && key === 'start')
      ) {
        const rows =
          key === 'stats' ? Object.entries(v || {}).map(([name, value]) => ({ name, value })) : v || []
        return (
          '<fieldset><legend>' +
          title +
          '</legend><div class="lines" data-key="' +
          key +
          '">' +
          rows.map((r) => line(d, key, r)).join('') +
          '</div>' +
          B('add:' + key, 'Zeile hinzufügen', 'Plus', 'link') +
          '</fieldset>'
        )
      }
      if (links[key])
        html =
          '<select ' +
          attr +
          '>' +
          options(
            d[links[key]],
            v,
            many
              ? 'Unverändert'
              : ['event', 'from', 'booster', 'rarity', 'minimum'].includes(key)
                ? 'Keine Einschränkung'
                : '',
          ) +
          '</select>'
      else if (choices[key]) {
        let opts =
          k === 'rarities' && key === 'effect' ? { none: 'Keiner', glow: 'Leuchten' } : choices[key]
        html =
          '<select ' +
          attr +
          '>' +
          (many ? opt('', 'Unverändert', v) : '') +
          Object.entries(opts)
            .map(([id, label]) => opt(id, label, v))
            .join('') +
          '</select>'
      } else if (['calendar', 'peer', 'description'].includes(key))
        html =
          '<textarea ' +
          attr +
          '>' +
          h(key === 'description' ? v : JSON.stringify(v ?? [], null, 2)) +
          '</textarea>'
      else if (key === 'start' || key === 'end')
        html =
          '<input ' +
          attr +
          ' type="datetime-local" value="' +
          (v
            ? new Date(Date.parse(v) - new Date(v).getTimezoneOffset() * 60000)
                .toISOString()
                .slice(0, 16)
            : '') +
          '">'
      else
        html =
          '<input ' +
          attr +
          ' type="' +
          (nums.includes(key) ? 'number' : key === 'color' ? 'color' : 'text') +
          '" value="' +
          h(v) +
          '" ' +
          ((key === 'id' && !fresh) || key === 'codeHash' ? 'readonly' : '') +
          '>'
      return field(title, html)
    })
    .join('')
}
export function read(k, x, root) {
  let obj = structuredClone(x)
  for (const el of root.querySelectorAll('[name]')) {
    let v = el.value,
      key = el.name
    if (el.type === 'checkbox') v = el.checked
    if (el.type === 'number') {
      if (!v) {
        delete obj[key]
        continue
      }
      v = Number(v)
    }
    if (el.type === 'datetime-local' && v) v = new Date(v).toISOString()
    if (['peer', 'calendar'].includes(key)) {
      try {
        v = JSON.parse(v)
      } catch {
        throw Error('Ungültiges JSON · ' + labels[key])
      }
    }
    obj[key] = v
  }
  for (const key of fields[k].split(' ').filter((a) => multi[a]))
    obj[key] = [...root.querySelectorAll('[data-many="' + key + '"]:checked')].map((e) => e.value)
  for (const key of ['weights', 'variantWeights'])
    if (k === 'boosters')
      obj[key] = Object.fromEntries(
        [...root.querySelectorAll('[data-weight="' + key + '"]')]
          .filter((e) => e.value !== '')
          .map((e) => [e.dataset.id, Number(e.value)]),
      )
  for (const lines of root.querySelectorAll('.lines')) {
    let key = lines.dataset.key
    let rows = [...lines.children].map((row) => {
      let r = Object.fromEntries(
        [...row.querySelectorAll('[data-part]')].map((e) => [
          e.dataset.part,
          e.type === 'number' ? Number(e.value) : e.value,
        ]),
      )
      if (r.type !== 'booster') delete r.boosterId
      if (r.type && r.type !== 'card') {
        delete r.cardId
        delete r.variantId
      }
      return r
    })
    obj[key] = key === 'stats' ? Object.fromEntries(rows.map((r) => [r.name, r.value])) : rows
  }
  return obj
}
export function lineVisibility(root) {
  for (const el of root.querySelectorAll('[data-part="type"]'))
    for (const part of el.parentNode.querySelectorAll('select:not([data-part="type"])'))
      part.hidden = el.value !== (part.dataset.part === 'boosterId' ? 'booster' : 'card')
}
