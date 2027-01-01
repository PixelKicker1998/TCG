import { cardPicker } from './card-picker.js'
import { formats } from './artwork.js'
import { tiers, tier } from './shared/tiers.js'
import { icon, options, esc as h, btn as B, field, opt } from './shared/ui.js'
import { uid, range } from './shared/rules.js'
export const sections = {
  dashboard: ['Übersicht', 'House'],
  home: ['Startseite', 'Sparkles'],
  cards: ['Karten', 'Layers'],
  media: ['Medien', 'Images'],
  music: ['Musik', 'Music'],
  editions: ['Editionen', 'Library'],
  boosters: ['Booster', 'Package'],
  categories: ['Kategorien', 'List'],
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
    'id name description status collectionOrder editionId artwork minimum maximum full transparent silhouette categoryIds stats obtainable packs',
  bulk: 'editionId status categoryIds packs',
  categories: 'id name color artwork archived',
  editions: 'id name description artwork color order start end rewards archived',
  boosters:
    'id name description artwork special price size bonus editions tags include exclude guaranteed duplicates protection start end event enabled',
  events:
    'id name description type artwork start end rewards booster discount multiplier metric filter target calendar enabled',
  codes: 'rewards start end enabled id',
  achievements: 'id name metric target filter rewards enabled',
  economy: 'name symbol artwork start dailyEnabled daily interval streak',
  config: 'title hiddenTags peer',
}
const labels = {
  name: 'Name',
  id: 'Dauerhafte ID',
  description: 'Beschreibung',
  status: 'Status',
  collectionOrder: 'Sammlungsnummer',
  editionId: 'Edition',
  maximum: 'Höchstseltenheit',
  special: 'Spezialbooster mit Holographic',
  bonus: 'Geldbonus pro Öffnung',
  artwork: 'Bild',
  full: 'Beschriftung bereits im Bild',
  transparent: 'Transparente Vorlage für Schatten',
  silhouette: 'Silhouette',
  categoryIds: 'Kategorien',
  stats: 'Freie Kartenwerte',
  obtainable: 'Aus Boostern ziehbar',
  packs: 'Explizit in Boostern',
  color: 'Farbe',
  order: 'Reihenfolge',
  archived: 'Archiviert',
  start: 'Beginn',
  end: 'Ende',
  rewards: 'Belohnungen',
  event: 'Nur während Event',
  enabled: 'Aktiviert',
  editions: 'Editionen',
  tags: 'Kategorien',
  include: 'Zusätzlich enthalten',
  exclude: 'Immer ausschließen',
  price: 'Preis',
  size: 'Karten pro Pack',
  guaranteed: 'Garantierte Karten',
  minimum: 'Mindestseltenheit',
  duplicates: 'Mehrfachziehungen zulassen',
  protection: 'Neue Karten bevorzugen',
  type: 'Eventtyp',
  booster: 'Booster für Aktion',
  discount: 'Rabatt in %',
  multiplier: 'Multiplikator',
  metric: 'Fortschritt',
  target: 'Zielwert',
  filter: 'Zielgruppe',
  calendar: 'Kalendertage als Belohnungslisten (JSON)',
  codeHash: 'Öffentlicher Hash',
  symbol: 'Symbol',
  dailyEnabled: 'Tägliche Geschenke',
  daily: 'Tagesgeschenk',
  interval: 'Serienlänge',
  streak: 'Serienbonus',
  title: 'Spieltitel',
  hiddenTags: 'Unentdeckte Karten über Kategorien finden',
  peer: 'WebRTC-Signalisierung und ICE-Server (JSON)',
}
const links = {
  editionId: 'editions',
  event: 'events',
  booster: 'boosters',
}
const multi = {
  categoryIds: 'categories',
  packs: 'boosters',
  editions: 'editions',
  tags: 'categories',
  include: 'cards',
  exclude: 'cards',
  guaranteed: 'cards',
}
const choices = {
  status: { published: 'Veröffentlicht', draft: 'Entwurf', archived: 'Archiviert' },
  type: {
    gift: 'Geschenk / Jubiläum',
    daily: 'Täglich',
    calendar: 'Kalender',
    discount: 'Rabatt',
    recycling: 'Verkauf',
    special: 'Sonderangebot',
    quest: 'Aufgabe',
  },
  metric: {
    seen: 'Karten entdeckt',
    open: 'Booster geöffnet',
    upgrade: 'Upgrades',
    score: 'Sammlungspunkte',
    trade: 'Tausch',
    recycle: 'Verkauf',
    category: 'Kategorie',
    rarity: 'Seltenheit',
    edition: 'Edition',
  },
}
const flags =
  'full transparent obtainable archived enabled duplicates protection dailyEnabled hiddenTags special'.split(
    ' ',
  )
const nums = 'collectionOrder bonus order price size discount multiplier target interval'.split(' ')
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
        minimum: 'common',
        maximum: 'legendary',
        categoryIds: [],
        editionId: d.editions[0]?.id,
        obtainable: true,
        collectionOrder: d.cards.length + 1,
        stats: {},
      },
      editions: { rewards: [] },
      boosters: {
        editions: [],
        tags: [],
        include: [],
        exclude: [],
        guaranteed: [],
        price: 100,
        size: 5,
        duplicates: true,
        bonus: 0,
        special: false,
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
const hints = {
  id: 'Verknüpft Inhalte dauerhaft. Nach dem Anlegen bleibt die ID unverändert.',
  name: 'Dieser Name erscheint im Spiel.',
  description: 'Kurzer Text für die Detailansicht.',
  status:
    'Entwürfe bleiben im Studio. Archivierte Karten sind nur für Besitzer als Legacy sichtbar. Ziehungen, Tausch und Belohnungen für diese Karte pausieren.',
  editionId: 'Bestimmt das Album, in dem das Motiv erscheint.',
  collectionOrder: 'Nummer und Reihenfolge im Album.',
  artwork: 'Bild aus der Galerie wählen oder eine neue Datei importieren.',
  full: 'Blendet den gedruckten Namen und die Stufenbezeichnung aus. Der Rahmen bleibt sichtbar.',
  transparent: 'Nutzt bei unbekannten Karten die Kontur des Motivs.',
  silhouette: 'Optionales Ersatzbild für unentdeckte Karten.',
  categoryIds: 'Schlagwörter für Filter und Booster.',
  stats: 'Je Zeile ein Name und ein Wert, etwa Stärke und 10.',
  obtainable: 'Ausgeschaltet bleibt die Karte für direkte Belohnungen wie Codes verfügbar.',
  packs: 'Fügt die Karte gezielt zum Inhalt dieser Booster hinzu.',
  minimum: 'Niedrigste ziehbare Stufe. Bei gleichen Grenzen kommt das Motiv nur für diese Stufe infrage.',
  maximum:
    'Höchste ziehbare Stufe. Holographic erscheint nur in Spezialboostern und über Codes. Für ein exklusives Motiv beide Grenzen auf Holographic setzen.',
  special:
    'Garantiert mindestens eine Holographic aus passenden Motiven. Normale Booster überspringen reine Holographic-Karten.',
  bonus:
    'Zusätzlich zur Kartenanzahl als Geldkarte aufdecken und direkt gutschreiben. 0 schaltet den Bonus aus.',
  color: 'Kennfarbe für diese Gruppe.',
  order: 'Kleinere Zahlen erscheinen zuerst.',
  archived: 'Blendet die Kategorie im Spiel aus. Die Karten behalten ihren eigenen Status.',
  start: 'Ab dieser Ortszeit verfügbar. Leer lassen für sofortigen Start.',
  end: 'Ab dieser Ortszeit beendet. Leer lassen für ein offenes Ende.',
  rewards: 'Pro Zeile eine Belohnung mit Menge angeben. Bei Karten eine zulässige Stufe wählen.',
  event: 'Der Booster ist nur während dieses Events erhältlich.',
  enabled: 'Deaktivieren pausiert das Angebot und erhält die Daten.',
  editions:
    'Ohne Auswahl sind alle Editionen möglich. In Kombination mit Kategorien müssen beide Filter passen.',
  tags: 'Eine passende Kategorie genügt.',
  include: 'Ohne andere Filter bildet die Auswahl den gesamten Pool. Sonst ergänzt sie ihn.',
  exclude: 'Überschreibt auch ausdrücklich hinzugefügte Motive.',
  guaranteed: 'Jedes gewählte Motiv belegt einen festen Platz. Seine Stufe wird innerhalb seiner Grenzen gezogen. Ein festes Legendary ist hier garantiert.',
  price: 'Kosten in Spielwährung. Bei 0 ist der Kauf kostenlos.',
  size: 'Anzahl der Sammelkarten, einschließlich Garantien. Die Geldkarte kommt hinzu.',
  duplicates: 'Dasselbe Motiv darf mehrfach in einem Pack vorkommen.',
  protection: 'Bevorzugt fehlende Motive innerhalb der gezogenen Seltenheit.',
  type: 'Geschenke sind einmalig, Tagesboni erneuern sich um 0 Uhr UTC. Aufgaben brauchen ein Ziel.',
  booster: 'Beschränkt einen Rabatt auf dieses Pack.',
  discount: 'Prozentualer Preisnachlass bei einem Rabatt-Event.',
  multiplier: 'Vervielfacht den Verkaufserlös während des Events.',
  metric: 'Legt fest, was für das Ziel zählt.',
  target: 'Ab diesem Wert wird die Belohnung verfügbar.',
  filter: 'Nur passende Karten tragen zum Ziel bei.',
  calendar: 'Pro Tag ab Beginn eine Liste, z. B. [[{"type":"currency","quantity":20}]].',
  codeHash: 'Prüfwert des Codes. Der Klartext bleibt im Studio.',
  symbol: 'Kurzes Zeichen im Guthaben, falls kein Bild gewählt ist.',
  dailyEnabled: 'Erlaubt ein Geschenk pro UTC-Tag.',
  daily: 'Belohnung für die tägliche Anmeldung.',
  interval: 'Nach so vielen aufeinanderfolgenden Tagen gibt es den Serienbonus.',
  streak: 'Zusätzliche Belohnung am Ende jedes Intervalls.',
  title: 'Name in der Kopfzeile des Spiels.',
  hiddenTags: 'Erlaubt die Kategoriesuche auch bei unbekannten Motiven.',
  peer: 'Nur bei eigener Tausch-Infrastruktur ändern. Keine geheimen Zugangsdaten eintragen.',
}
const hint = (key, k) =>
  '<small class="hint">' +
  h(
    k === 'economy' && key === 'start' ? 'Wird beim ersten Start einmalig gutgeschrieben.' : hints[key],
  ) +
  '</small>'
const symbols = {
  published: 'Check',
  draft: 'Pencil',
  archived: 'Archive',
  gift: 'Gift',
  daily: 'Sun',
  calendar: 'CalendarDays',
  discount: 'Coins',
  recycling: 'Coins',
  quest: 'Trophy',
  special: 'Sparkles',
  trade: 'ArrowLeftRight',
  open: 'Package',
  upgrade: 'Sparkles',
  score: 'Trophy',
  rarity: 'Gem',
  edition: 'Library',
  category: 'List',
  seen: 'Eye',
  recycle: 'Coins',
}
export function choicesGrid(key, rows, value, src) {
  return (
    '<div class="picker">' +
    rows
      .map(
        (r) =>
          `<label class="choice" style="--accent:${h(r.color || '#ffda93')}"><input type="radio" name="${key}" value="${h(r.id)}" ${(value ?? rows[0].id) === r.id ? 'checked' : ''}>${r.artwork && src ? '<img alt="" src="' + src(r.artwork) + '">' : icon(symbols[r.id] || 'Gem', 17)}${h(r.name)}</label>`,
      )
      .join('') +
    '</div>'
  )
}
export function line(d, key, r = {}, code = false, src) {
  const input = (key, v, type = 'text') =>
    '<input aria-label="' + key + '" data-part="' + key + '" type="' + type + '" value="' + h(v) + '">'
  const buttons = (k, rows, value) =>
    `<div data-choices="${k}" class="picker">${input(k, value ?? rows[0]?.id, 'hidden')}${rows.map((x) => B('part:' + k + ':' + x.id, (x.artwork && src ? '<img alt="" src="' + src(x.artwork) + '">' : '') + h(x.name), x.icon || '', 'choice', 'aria-pressed="' + (x.id === (value ?? rows[0]?.id)) + '" style="--accent:' + h(x.color || '#ffda93') + '"')).join('') || '<small>Keine passenden Einträge</small>'}</div>`
  const types = [
    { id: 'currency', name: d.economy.name, icon: 'Coins' },
    { id: 'booster', name: 'Booster', icon: 'Package' },
    { id: 'card', name: 'Karte', icon: 'Layers' },
  ]
  const rewards = () =>
    buttons('type', types, r.type) +
    '<label class="rewardCount">Menge' +
    input('quantity', r.quantity ?? 1, 'number') +
    '</label>' +
    buttons('boosterId', d.boosters, r.boosterId) +
    cardPicker('cardId', r.cardId ? [r.cardId] : [], code) +
    buttons('variantId', code ? tiers : tiers.slice(0, -1), r.variantId)
  return (
    '<div class="parts">' +
    (key === 'stats' ? input('name', r.name) + input('value', r.value) : rewards()) +
    B('remove', '', 'X', 'plain', 'aria-label="Zeile entfernen"') +
    '</div>'
  )
}
export function form(k, x, d, media, fresh = false, src) {
  const many = k === 'bulk'
  return fields[k]
    .split(' ')
    .map((key) => {
      const title = k === 'economy' && key === 'start' ? 'Startgeschenk' : labels[key],
        v = x[key],
        attr = 'name="' + key + '"'
      let html = ''
      if (k === 'codes' && key === 'id')
        return (
          '<details><summary>Technische Angaben</summary><div class="stack">' +
          field(
            title,
            '<input name="id" value="' +
              h(x.id) +
              '" ' +
              (fresh ? '' : 'readonly') +
              '>' +
              hint(key, k),
          ) +
          (fresh
            ? ''
            : field(
                labels.codeHash,
                '<input readonly value="' + h(x.codeHash) + '">' + hint('codeHash', k),
              )) +
          '</div></details>'
        )
      if (flags.includes(key))
        return (
          '<label><input ' +
          attr +
          ' type="checkbox" ' +
          (v ? 'checked' : '') +
          '><span>' +
          title +
          hint(key, k) +
          '</span></label>'
        )
      if (key === 'artwork' || key === 'silhouette')
        return (
          '<div class="stack imagefield">' +
          hint(key, k) +
          (key === 'artwork' && formats[k]
            ? `<small class="gold">${formats[k].ratio} · ${formats[k].width} × ${formats[k].height} px · ${formats[k].folder}/</small><small>${formats[k].safe}</small>`
            : '') +
          field(title, '<select ' + attr + '>' + options(media, v, 'Kein Bild') + '</select>') +
          field(
            'Bild importieren',
            '<input type="file" data-upload="' + key + '" accept="image/png,image/jpeg,image/webp">',
          ) +
          '</div>'
        )
      if (multi[key] === 'cards')
        return (
          '<details class="cardSection"><summary>' +
          title +
          '<small class="pickCount"></small></summary>' +
          hint(key, k) +
          cardPicker(key, v) +
          '</details>'
        )
      if (multi[key])
        return (
          '<details><summary>' +
          title +
          (many ? ' hinzufügen' : '') +
          '</summary>' +
          hint(key, k) +
          '<div class="picker">' +
          d[multi[key]]
            .map(
              (y) =>
                '<label class="choice"><input type="checkbox" data-many="' +
                key +
                '" value="' +
                y.id +
                '" ' +
                (v?.includes(y.id) ? 'checked' : '') +
                '>' +
                (y.artwork ? '<img loading="lazy" alt="" src="' + src(y.artwork) + '">' : '') +
                h(y.name) +
                '</label>',
            )
            .join('') +
          '</div></details>'
        )
      if (
        ['stats', 'rewards', 'daily', 'streak'].includes(key) ||
        (k === 'economy' && key === 'start')
      ) {
        const rows =
          key === 'stats' ? Object.entries(v || {}).map(([name, value]) => ({ name, value })) : v || []
        return (
          '<fieldset><legend>' +
          title +
          '</legend>' +
          hint(key, k) +
          '<div class="lines" data-key="' +
          key +
          '">' +
          rows.map((r) => line(d, key, r, k === 'codes', src)).join('') +
          '</div>' +
          B('add:' + key, 'Zeile hinzufügen', 'Plus', 'link') +
          '</fieldset>'
        )
      }
      if (key === 'filter')
        return (
          '<fieldset id="targetGroup" data-filter="' +
          h(v) +
          '"><legend>' +
          title +
          '</legend>' +
          hint(key, k) +
          '<div></div></fieldset>'
        )
      if (links[key] || choices[key] || key === 'minimum' || key === 'maximum') {
        let rows = links[key]
          ? d[links[key]]
          : choices[key]
            ? Object.entries(choices[key]).map(([id, name]) => ({ id, name }))
            : tiers
        if (many || ['event', 'booster'].includes(key))
          rows = [{ id: '', name: many ? 'Unverändert' : 'Keine Einschränkung' }, ...rows]
        return (
          '<fieldset><legend>' +
          title +
          '</legend>' +
          hint(key, k) +
          choicesGrid(key, rows, v, src) +
          '</fieldset>'
        )
      }
      if (['calendar', 'peer', 'description'].includes(key))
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
      return field(title, html + hint(key, k))
    })
    .join('')
}
export function read(k, x, root) {
  let obj = structuredClone(x)
  for (const el of root.querySelectorAll('[name]')) {
    let v = el.value,
      key = el.name
    if (el.parentElement.closest('[hidden]')) {
      delete obj[key]
      continue
    }
    if (el.type === 'radio' && !el.checked) continue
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
  if (!['category', 'edition', 'rarity'].includes(obj.metric)) delete obj.filter
  for (const key of fields[k].split(' ').filter((a) => multi[a]))
    obj[key] = [...root.querySelectorAll('[data-many="' + key + '"]:checked')].map((e) => e.value)
  for (const lines of root.querySelectorAll('.lines')) {
    let key = lines.dataset.key
    let rows = [...lines.children].map((row) => {
      let r = Object.fromEntries(
        [...row.querySelectorAll('[data-part]')].map((e) => [
          e.dataset.part,
          e.type === 'number' ? Number(e.value) : e.value,
        ]),
      )
      if (r.type === 'card' && !r.cardId) throw Error('Bitte eine Karte für die Belohnung auswählen.')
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
export function lineVisibility(root, d, src) {
  for (const el of root.querySelectorAll('[data-part=type]')) {
    const row = el.closest('.parts')
    for (const picker of row.querySelectorAll('[data-choices]')) {
      const key = picker.dataset.choices
      picker.hidden = key !== 'type' && el.value !== (key === 'boosterId' ? 'booster' : 'card')
    }
    if (el.value !== 'card') continue
    const tierOptions = row.querySelector('[data-choices=variantId]')
    const card = d.cards.find((c) => c.id === row.querySelector('[data-part=cardId]').value)
    tierOptions.hidden = !card
    const ids = card ? range(card).map((t) => t.id) : []
    const value = row.querySelector('[data-part=variantId]')
    if (!ids.includes(value.value)) value.value = ids[0] || ''
    for (const btn of value.parentNode.querySelectorAll('button')) {
      const id = btn.dataset.act.split(':')[2]
      btn.hidden = !ids.includes(id)
      btn.setAttribute('aria-pressed', String(value.value === id))
    }
  }
  const type = root.querySelector('[name=type]:checked')?.value
  const goal = root.querySelector('#targetGroup')
  if (type) {
    for (const [name, when] of Object.entries({
      discount: 'discount',
      multiplier: 'recycling',
      calendar: 'calendar',
      booster: 'discount',
      metric: 'quest',
      target: 'quest',
    })) {
      const el = root.querySelector('[name=' + name + ']')
      if (el) (el.closest('fieldset') || el.closest('label')).hidden = type !== when
    }
  }
  if (!goal) return
  const metric = root.querySelector('[name=metric]:checked')?.value
  const rows = { category: d.categories, edition: d.editions, rarity: tiers }[metric]
  goal.hidden = !!(type && type !== 'quest') || !rows
  if (rows && goal.dataset.metric !== metric) {
    goal.dataset.metric = metric
    goal.querySelector('div').innerHTML = choicesGrid(
      'filter',
      rows,
      rows.some((x) => x.id === goal.dataset.filter) ? goal.dataset.filter : undefined,
      src,
    )
  }
}
