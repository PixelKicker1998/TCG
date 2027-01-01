import {
  purchase,
  confirmPacks,
  confirmUpgrades,
  tickTimers,
  cardCount,
  upgradeCount,
} from './batches.js'
import { upgradePlan } from './shared/game.js'
import { imageURL } from './shared/images.js'
import { opening } from './shared/opening.js'
import { installSfx, mute, sound } from './shared/sound.js'
import { check, uid, item, coupon, active, prepare } from './shared/rules.js'
import {
  apply,
  initialize,
  copies,
  free,
  day,
  count,
  available,
  effective,
  recycling,
  saleOptions,
  upgradeOptions,
  events,
  eventReward,
  progress,
} from './shared/game.js'
import { openDB, load, update, commit } from './shared/store.js'
import {
  $,
  esc as h,
  icon as I,
  logo,
  btn as B,
  opt,
  options,
  field,
  num,
  date,
  modal,
  show,
  toast,
  hook,
  face,
  numberLabel,
  chancePanel,
  fail,
} from './shared/ui.js'
import { visibleCards, categoriesFor, playable } from './shared/catalog.js'
import { guide } from './install.js'
import { music } from './music.js'
import { tiers, tier, higher, score } from './shared/tiers.js'
import { frame } from './shared/frames.js'
import { trade } from './trade.js'
import { bannerActive, bannerHTML, timer } from './shared/banners.js'
import { reduced } from './shared/opening.js'
const appBuild = '6edee6206c'
const routes = {
  start: ['Start', 'House'],
  booster: ['Booster', 'Layers'],
  album: ['Album', 'BookOpen'],
  tausch: ['Tausch', 'ArrowLeftRight'],
  events: ['Events', 'CalendarDays'],
  code: ['Gutscheincodes', 'Ticket'],
  profil: ['Profil', 'User'],
  optionen: ['Einstellungen', 'Settings'],
}
const nav = (k) => B('go:' + k, routes[k][0], routes[k][1], 'plain ' + (route === k ? 'active' : ''))
const go = (k, label) => B('go:' + k, label + ' ' + I('ChevronRight', 16), '', 'link')
const heading = (label, icon, right = '') =>
  '<div class="heading group">' + I(icon, 24) + '<h2>' + label + '</h2><i></i>' + right + '</div>'
let db,
  d,
  s,
  catalog,
  route,
  busy = false,
  reveal
const channel = new BroadcastChannel('dentara:' + new URL('.', location.href).pathname)
const card = (id) => item(d.cards, id),
  variant = tier,
  name = (id) => (s.seen[id] ? h(card(id).name) : 'Karte ' + numberLabel(card(id)))
const rewardText = (rows) =>
  rows
    .map(
      (r) =>
        num(r.quantity) +
        ' ' +
        (r.type === 'currency'
          ? h(d.economy.name)
          : '× ' +
            (r.type === 'card'
              ? name(r.cardId) + ' (' + h(variant(r.variantId).name) + ')'
              : h(item(d.boosters, r.boosterId).name))),
    )
    .join(' + ')
const coin = () =>
  d.economy.artwork
    ? '<img width="23" alt="" src="' + imageURL(d.economy.artwork) + '">'
    : '<span class="coin">' + h(d.economy.symbol) + '</span>'
const dailyReady = () => d.economy.dailyEnabled && s.lastDay < day()
let collection, knownIds
const visible = () => collection
const totalPacks = () => d.boosters.reduce((n, b) => n + (b.suspended ? 0 : s.packs[b.id] || 0), 0)
const recent = () =>
  Object.keys(s.seen)
    .reverse()
    .filter((id) => knownIds.has(id))
    .map(card)
const avatar = () => card(knownIds.has(s.avatar) ? s.avatar : recent()[0].id).artwork
const session = trade({
  get: () => ({ d, s }),
  run,
  render: () => {
    if (route === 'tausch') render()
  },
})
function render() {
  collection = visibleCards(d, s)
  knownIds = new Set(collection.filter((c) => s.seen[c.id]).map((c) => c.id))
  music(s.settings, d.config)
  mute(!!s.settings.muted)
  document.body.classList.toggle('still', !!s.settings.still)
  const gift =
    dailyReady() ||
    events(d).some((e) => {
      let r = eventReward(e)
      return !s.claimed[r.key] && r.rows.length
    })
  $('#app').innerHTML =
    '<header><div class="wrap bar">' +
    B('go:start', logo + '<span>' + h(d.config.title) + '</span>', '', 'brand plain') +
    '<nav>' +
    Object.keys(routes).slice(0, 5).map(nav).join('') +
    B('menu', 'Mehr', 'Menu', 'plain') +
    '</nav><div class="group tools">' +
    B(
      'wallet',
      coin() + num(s.balance) + ' ' + I('Plus', 15),
      '',
      'wallet',
      'aria-label="Guthaben und Belohnungen"',
    ) +
    B('gift', '', 'Gift', 'plain gift ' + (gift ? 'dot' : ''), 'aria-label="Belohnungen"') +
    B(
      'menu',
      (knownIds.size ? '<img alt="" src="' + imageURL(avatar()) + '">' : I('User')) +
        '<span class="score">' +
        num(score(s)) +
        '</span>' +
        I('ChevronDown', 15),
      '',
      'plain avatar',
      'aria-label="Profil und Menü"',
    ) +
    '</div></div></header>' +
    '<main id="content" class="wrap stack">' +
    (!navigator.onLine || catalog.warning
      ? '<small>' + I('WifiOff', 15) + ' Lokaler Katalog · Version ' + catalog.version + '</small>'
      : '') +
    {
      start: home,
      booster: shop,
      album,
      events: eventPage,
      profil: profile,
      code: codes,
      optionen: settings,
      tausch: session.view,
    }[route]() +
    '</main>'
  if (route === 'album') filter()
  if (route === 'optionen') checkVersions()
}
function tile(c, showCount = true) {
  const mine = copies(s, c.id),
    known = !!s.seen[c.id]
  return B(
    'card:' + c.id,
    face(d, c, mine[0]?.variantId, known) +
      (known && showCount
        ? '<span class="badge">' +
          (mine.some((x) => x.favorite) ? I('Heart', 13) + ' ' : '') +
          (mine.length ? '×' + mine.length : 'Fehlt') +
          '</span>'
        : ''),
    '',
    'tile ' + (known && !mine.length ? 'lost' : ''),
    known ? '' : 'disabled aria-label="Unentdeckt ' + numberLabel(c) + '"',
  )
}
function stats(list = visible()) {
  return ['Entdeckt', 'Im Besitz']
    .map((x, i) => {
      const n = list.filter((c) => (i ? copies(s, c.id).length : s.seen[c.id])).length
      return (
        '<div><div class="spread"><b>' +
        x +
        '</b><span>' +
        n +
        ' / ' +
        list.length +
        '</span></div><progress value="' +
        n +
        '" max="' +
        (list.length || 1) +
        '"></progress></div>'
      )
    })
    .join('')
}
let currentSpot = '',
  spotChanged = 0,
  paused = null,
  visibleSpots = ''
const liveSpots = () => (d.config.home?.banners || []).filter((b) => bannerActive(d, b))
function spots() {
  const banners = liveSpots()
  visibleSpots = banners.map((b) => b.id).join(',')
  if (!banners.length) {
    currentSpot = ''
    return ''
  }
  const b = banners.find((b) => b.id === currentSpot) || banners[0]
  if (currentSpot !== b.id) {
    currentSpot = b.id
    spotChanged = Date.now()
  }
  const controls =
    banners.length === 1
      ? ''
      : `<div class="spotNav">
  ${B('spotStep:prev', '', 'ChevronLeft', 'plain', 'aria-label="Vorheriger Banner"')}
  <span aria-live="off">${banners.indexOf(b) + 1} / ${banners.length}</span>
  ${B('spotStep:next', '', 'ChevronRight', 'plain', 'aria-label="Nächster Banner"')}
  ${d.config.home.seconds ? B('spotStep:pause', (paused ?? reduced()) ? 'Abspielen' : 'Pause', 'Clock', 'link') : ''}</div>`
  return (
    '<div id="homeSpots" aria-label="Aktuelles" role="region">' + bannerHTML(d, b) + controls + '</div>'
  )
}
function changeSpot(direction, automatic = false) {
  const node = $('#homeSpots'),
    banners = liveSpots()
  if (!node || !banners.length) return render()
  if (direction === 'pause') paused = !(paused ?? reduced())
  else {
    const index = banners.findIndex((b) => b.id === currentSpot)
    currentSpot =
      banners[(index + (direction === 'prev' ? -1 : 1) + banners.length) % banners.length].id
  }
  spotChanged = Date.now()
  node.outerHTML = spots()
  if (!automatic)
    $('#homeSpots [data-act="spotStep:' + direction + '"]')?.focus({ preventScroll: true })
}
function tickSpots() {
  if (route !== 'start' || document.hidden || !d.config.home?.banners.length) return
  const banners = liveSpots()
  if (visibleSpots !== banners.map((b) => b.id).join(',')) return render()
  if (banners.length < 2 || !d.config.home.seconds || modal.open || (paused ?? reduced())) return
  const node = $('#homeSpots')
  if (
    node?.querySelector('.spot:focus-within') ||
    (node?.querySelector('.spot:hover') && matchMedia('(hover:hover)').matches)
  )
    return
  if (Date.now() - spotChanged >= 1000 * d.config.home.seconds) changeSpot('next', true)
}
function home() {
  const featured = spots()
  const b =
      d.boosters.find((x) => !x.suspended && s.packs[x.id]) || d.boosters.find((x) => available(d, x)),
    n = (b && s.packs[b.id]) || 0
  if (!b)
    return (
      (featured ||
        '<section class="hero empty"><div class="intro"><div class="eyebrow">' +
          I('Sparkles', 18) +
          ' Sammelalbum</div><h1>' +
          h(d.config.title) +
          '</h1><p>' +
          (visible().length
            ? 'Deine Sammlung ist bereit. Entdecke die erste Edition im Album.'
            : 'Die erste Edition erscheint hier, sobald sie veröffentlicht ist.') +
          '</p><div class="row">' +
          (visible().length
            ? B('go:album', 'Album ansehen', 'BookOpen', 'primary')
            : B('refresh', 'Aktualisieren', 'RefreshCw', 'primary')) +
          go('code', 'Code einlösen') +
          '</div></div><img class="packs" alt="" src="' +
          imageURL('shared/packs.dta') +
          '"></section>') +
      '<div class="grid dashboard"><div class="panel stack">' +
      heading('Sammlung', 'BookOpen', go('album', 'Album')) +
      stats() +
      '</div><div class="panel stack">' +
      heading('Belohnungen', 'Gift', go('events', 'Events')) +
      daily() +
      '</div></div>'
    )
  const editions = b.editions.map((id) => item(d.editions, id)),
    latest = recent().slice(0, 6),
    unlocked = s.history
      .filter((x) => x.type === 'upgrade' && knownIds.has(x.card.cardId))
      .reverse()
      .slice(0, 3)
  return (
    (featured ||
      '<section class="hero" data-enter><div class="particles">' +
        Array.from(
          { length: 22 },
          (_, i) =>
            '<i style="left:' +
            ((i * 73) % 100) +
            '%;top:' +
            ((i * 17) % 100) +
            '%;animation-delay:-' +
            i / 7 +
            's"></i>',
        ).join('') +
        '</div><div class="intro"><div class="eyebrow">' +
        I('Sparkles', 18) +
        ' ' +
        (b.special
          ? 'Spezialbooster'
          : editions.length === 1
            ? 'Edition ' + String(editions[0].order + 1).padStart(2, '0')
            : 'Booster') +
        '</div><h1>' +
        h(b.name) +
        '</h1><p>' +
        h(b.description) +
        '</p>' +
        timer(d, b) +
        '<div class="row">' +
        (n
          ? B('open:' + b.id, 'Booster öffnen <span>' + n + '</span>', 'Layers', 'primary')
          : B('go:booster', 'Booster auswählen', 'Layers', 'primary')) +
        (n ? go('booster', 'Alle Booster') : '') +
        '</div></div><img class="packs" alt="" src="' +
        imageURL(b.artwork || 'shared/foil.dta') +
        '"></section>') +
    (latest.length
      ? '<section>' +
        heading('Zuletzt entdeckt', 'Sparkles', go('album', 'Zum Album')) +
        '<div class="cards latest">' +
        latest.map((c) => tile(c, false)).join('') +
        '</div></section>'
      : '') +
    '<section class="grid dashboard"><div class="panel stack">' +
    heading('Sammlung', 'BookOpen', go('album', 'Album')) +
    stats() +
    '</div><div class="panel stack">' +
    heading('Belohnungen', 'Gift') +
    daily() +
    '</div><div class="panel stack">' +
    heading('Events', 'CalendarDays', go('events', 'Alle')) +
    events(d)
      .map((e) => '<b>' + h(e.name) + '</b>')
      .join('') +
    (events(d).length ? '' : '<p>Keine aktiven Events</p>') +
    '</div></section>' +
    (unlocked.length
      ? heading('Letzte Upgrades', 'Sparkles') +
        '<div class="cards">' +
        unlocked.map((x) => tile(card(x.card.cardId))).join('') +
        '</div>'
      : '')
  )
}
function daily() {
  return d.economy.dailyEnabled
    ? '<p>' +
        rewardText(d.economy.daily) +
        ' täglich · Serie von ' +
        s.streak +
        ' Tagen</p>' +
        B(
          'daily',
          dailyReady() ? 'Heute abholen' : 'Heute abgeholt',
          dailyReady() ? 'Gift' : 'Check',
          '',
          '' + (dailyReady() ? '' : 'disabled'),
        )
    : go('code', 'Code einlösen')
}
function shop() {
  if (!d.boosters.some((b) => available(d, b) || s.packs[b.id]))
    return (
      '<h1>Booster</h1><div class="panel stack"><p>Zurzeit sind keine Booster verfügbar.</p>' +
      go('events', 'Zu den Events') +
      '</div>'
    )
  return (
    '<div class="spread"><h1>Booster</h1><span class="gold">' +
    totalPacks() +
    ' ungeöffnet</span>' +
    (totalPacks() ? B('confirmAll', 'Alle öffnen · ' + num(totalPacks()), 'Layers', 'primary') : '') +
    '</div><div class="grid shop">' +
    d.boosters
      .filter((b) => available(d, b) || s.packs[b.id])
      .map((base) => {
        const b = effective(d, base),
          n = s.packs[b.id] || 0
        if (b.suspended)
          return (
            '<article class="panel stack"><h2>' +
            h(b.name) +
            '</h2><p>' +
            num(n) +
            ' ungeöffnet · Pausiert, bis wieder passende Karten verfügbar sind.</p></article>'
          )
        return (
          '<article class="panel stack" tabindex="-1" id="spotTarget-' +
          h(b.id) +
          '"><img alt="" src="' +
          imageURL(b.artwork || 'shared/foil.dta') +
          '"><h2>' +
          h(b.name) +
          '</h2><p>' +
          cardCount(b.size) +
          (b.special ? ' · inkl. Holographic' : '') +
          (b.bonus ? ' · +' + num(b.bonus) + ' ' + h(d.economy.name) : '') +
          '</p>' +
          timer(d, b) +
          B('odds:' + b.id, 'Ziehchancen', 'CircleHelp', 'link') +
          B('open:' + b.id, 'Öffnen (' + n + ')', 'Layers', 'primary', n ? '' : 'disabled') +
          (n > 1
            ? B('confirmAll:' + b.id, 'Alle ' + num(n) + ' dieses Typs öffnen', 'Package', 'link')
            : '') +
          (available(d, b)
            ? B(
                'confirmBuy:' + b.id,
                'Kaufen · ' + coin() + num(b.price),
                '',
                '',
                '' + (s.balance < b.price ? 'disabled' : ''),
              )
            : '') +
          '</article>'
        )
      })
      .join('') +
    '</div>'
  )
}
function odds(b) {
  const plan = prepare(d, b)
  show(`<div class="stack"><h2>Ziehchancen</h2>
    ${chancePanel(plan, new Set(s.cards.map((c) => c.cardId)))}
  </div>`)
}
function revealFace(c) {
  if (!c.bonus) return face(d, card(c.cardId), c.variantId)
  return `<div class="card framed money full" style="--rare:#ffd064">${frame('legendary')}<div>${coin()}</div><strong>+${num(c.bonus)}</strong><span>${h(d.economy.name)}</span></div>`
}
const revealName = (c) => (c.bonus ? 'Geldbonus' : h(tier(c.variantId).name))
function rewardView(before, entry) {
  // Show only committed gains, including streak and achievement bonuses triggered by this claim.
  const prizes = []
  if (entry.delta > 0) {
    prizes.push({
      art: revealFace({ bonus: entry.delta }),
      label: '+' + num(entry.delta) + ' ' + h(d.economy.name),
    })
  }
  for (const pack of d.boosters) {
    const n = (s.packs[pack.id] || 0) - (before.packs[pack.id] || 0)
    if (!n) continue
    prizes.push({
      art: `<div class="prizePack"><img src="${imageURL(pack.artwork || 'shared/foil.dta')}" alt=""></div>`,
      label: num(n) + ' × ' + h(pack.name),
    })
  }
  // Claims only append new copies to the inventory.
  const groups = new Map()
  for (const c of s.cards.slice(before.cards.length)) {
    const id = c.cardId + ':' + c.variantId
    if (!groups.has(id)) groups.set(id, { ...c, quantity: 0 })
    groups.get(id).quantity++
  }
  for (const c of groups.values()) {
    prizes.push({
      art: revealFace(c),
      label: num(c.quantity) + ' × ' + h(card(c.cardId).name) + ' · ' + revealName(c),
    })
  }
  const daily = entry.type === 'daily'
  const subtitle = daily ? 'Sammelserie · Tag ' + num(s.streak) : h(item(d.events, entry.key).name)
  sound('reward')
  show(`<div class="rewardSheet">
    <div class="prizeSeal" aria-hidden="true">${I('Gift', 28)}</div>
    <h2>${daily ? 'Tagesgeschenk' : 'Eventbelohnung'}</h2>
    <p>${subtitle}</p>
    <div class="prizes">${prizes.map((p, i) => `
      <div class="prize" style="--delay:${140 + Math.min(i, 6) * 90}ms">
        ${p.art}<b>${p.label}</b>
      </div>`).join('')}</div>
    ${B('close', 'Fertig', 'Check', 'primary')}
  </div>`, prizes.length > 2 ? 'rewardDialog wide' : 'rewardDialog')
}
function batchResults(entry, title) {
  const groups = new Map()
  for (const card of entry.cards) {
    const key = card.cardId + ':' + card.variantId
    if (!groups.has(key)) groups.set(key, { ...card, amount: 0 })
    groups.get(key).amount++
  }
  const cards = [...groups.values()].sort((a, b) => tier(b.variantId).order - tier(a.variantId).order)
  if (entry.bonus) cards.push({ bonus: entry.bonus })
  reveal = {
    cards,
    index: cards.length,
    pack: title,
    summary:
      cardCount(entry.cards.length) +
      (entry.bonus ? ' · +' + num(entry.bonus) + ' ' + d.economy.name : ''),
  }
  revealView()
}
function revealView() {
  const { cards, index, pack } = reveal,
    all = index >= cards.length,
    x = cards[index]
  sound(all || x?.fresh ? 'reward' : 'card')
  show(
    '<div class="stack reveal ' +
      (all ? 'all' : '') +
      '"><h2>' +
      h(pack) +
      '</h2>' +
      (all
        ? (reveal.summary ? '<b class="gold">' + h(reveal.summary) + '</b>' : '') +
          '<div class="cards">' +
          cards
            .map(
              (c) =>
                '<div>' +
                revealFace(c) +
                '<small>' +
                (c.amount > 1 ? num(c.amount) + ' × ' : '') +
                (c.fresh ? 'Neu · ' : '') +
                revealName(c) +
                '</small></div>',
            )
            .join('') +
          '</div>' +
          B('close', 'Fertig', 'Check', 'primary')
        : '<button class="single bare" data-act="next" aria-label="Nächste Karte">' +
          revealFace(x) +
          '</button><b class="gold">' +
          (x.fresh ? 'Neu entdeckt · ' : '') +
          revealName(x) +
          ' · ' +
          (index + 1) +
          ' / ' +
          cards.length +
          '</b><div class="row">' +
          B('skip', 'Alle zeigen') +
          B(
            'next',
            index === cards.length - 1 ? 'Übersicht' : 'Nächste Karte',
            'ArrowRight',
            'primary',
          ) +
          '</div>') +
      '</div>',
    all ? 'wide' : '',
  )
}
let filters = { tags: [] }
const select = (key, rows, label) =>
  '<select aria-label="' +
  label +
  '" data-filter="' +
  key +
  '">' +
  options(rows, filters[key], label) +
  '</select>'
function album() {
  const upgrades = upgradePlan(s).quantity
  return (
    '<div class="spread"><h1>Sammelalbum</h1>' +
    '<div class="row">' +
    B(
      'confirmUpgrades',
      'Alle Upgrades · ' + num(upgrades),
      'Sparkles',
      upgrades ? 'primary' : '',
      upgrades ? '' : 'disabled',
    ) +
    B('list', filters.list ? 'Raster' : 'Liste', filters.list ? 'LayoutGrid' : 'List') +
    '</div></div><div id="progress" class="cols"></div><div id="filters" class="stack"><div class="row"><input data-filter="query" type="search" aria-label="Karten suchen" placeholder="Karten suchen …" value="' +
    h(filters.query) +
    '">' +
    select(
      'edition',
      d.editions
        .filter((e) => visible().some((c) => c.editionId === e.id))
        .sort((a, b) => a.order - b.order),
      'Alle Editionen',
    ) +
    select(
      'state',
      [
        'Unentdeckt',
        'Entdeckt',
        'Im Besitz',
        'Fehlend',
        'Duplikate',
        'Favoriten',
        'Tauschbar',
        ...(visible().some((c) => c.status === 'archived') ? ['Legacy'] : []),
        'Upgrade möglich',
      ],
      'Alle Karten',
    ) +
    B('filters', 'Filter', 'SlidersHorizontal') +
    '</div><div id="extra" ' +
    (filters.extra ? '' : 'hidden') +
    '><div class="stack panel"><div class="row">' +
    select('rarity', tiers, 'Alle Seltenheiten') +
    select(
      'sort',
      ['Nummer', 'Edition', 'Seltenheit', 'Entdeckungsdatum', 'Anzahl', 'Name', 'Kategorie'],
      'Sammlungsnummer',
    ) +
    select('mode', ['ODER'], 'UND') +
    '</div><div class="row">' +
    categoriesFor(d, visible())
      .map(
        (t) =>
          '<label><input type="checkbox" data-tag="' +
          t.id +
          '" ' +
          (filters.tags.includes(t.id) ? 'checked' : '') +
          '>' +
          h(t.name) +
          '</label>',
      )
      .join('') +
    B('reset', 'Zurücksetzen', 'RotateCcw', 'link') +
    '</div></div></div></div><div id="results"></div>'
  )
}
function filter() {
  $('#filters').oninput = (e) => {
    const x = e.target
    if (x.dataset.tag)
      filters.tags = [...document.querySelectorAll('[data-tag]:checked')].map((t) => t.dataset.tag)
    else filters[x.dataset.filter] = x.value
    filter()
  }
  const f = filters,
    base = visible().filter((c) => !f.edition || c.editionId === f.edition)
  const ed = f.edition && item(d.editions, f.edition)
  $('#progress').innerHTML =
    (ed
      ? '<div class="edition group">' +
        (ed.artwork ? '<img alt="" src="' + imageURL(ed.artwork) + '">' : '') +
        '<div class="stack"><h2>' +
        h(ed.name) +
        '</h2><p>' +
        h(ed.description) +
        '</p><small>' +
        (ed.start || ed.end
          ? (ed.start ? date(ed.start) : '') + ' – ' + (ed.end ? date(ed.end) : '') + ' · '
          : '') +
        (s.claimed['award:edition:' + ed.id]
          ? 'Abgeschlossen'
          : ed.rewards.length
            ? 'Abschluss · ' + rewardText(ed.rewards)
            : '') +
        '</small></div></div>'
      : '') + stats(base)
  const tags = (c) =>
    s.seen[c.id] || d.config.hiddenTags
      ? c.categoryIds.filter((id) => !item(d.categories, id).archived)
      : []
  const result = base.filter((c) => {
    const id = c.id,
      x = copies(s, id),
      k = !!s.seen[id]
    return (
      (!f.query ||
        (
          (k ? c.name : '') +
          ' ' +
          numberLabel(c) +
          ' ' +
          tags(c)
            .map((t) => item(d.categories, t).name)
            .join(' ')
        )
          .toLowerCase()
          .includes(f.query.toLowerCase())) &&
      (!f.rarity || x[0]?.variantId === f.rarity) &&
      (!f.tags.length || f.tags[f.mode ? 'some' : 'every']((t) => tags(c).includes(t))) &&
      (!f.state ||
        {
          Unentdeckt: !k,
          Entdeckt: k,
          'Im Besitz': x.length,
          Fehlend: !x.length,
          Duplikate: x.length > 1,
          Favoriten: x.some((y) => y.favorite),
          Tauschbar: c.status === 'published' && x.some(free),
          Legacy: c.status === 'archived',
          'Upgrade möglich': tiers.some((r) => upgradeOptions(x, r.id).length >= 5),
        }[f.state])
    )
  })
  const sort = (c) =>
    ({
      Nummer: c.collectionOrder,
      Edition: item(d.editions, c.editionId).order,
      Seltenheit: -(tier(copies(s, c.id)[0]?.variantId)?.order ?? -1),
      Entdeckungsdatum: -(s.seen[c.id] || 0),
      Anzahl: -copies(s, c.id).length,
      Name: s.seen[c.id] ? c.name : '',
      Kategorie: tags(c).join(),
    })[f.sort]
  if (f.sort)
    result.sort((a, b) =>
      typeof sort(a) === 'number'
        ? sort(a) - sort(b)
        : String(sort(a)).localeCompare(String(sort(b)), 'de', { numeric: true }),
    )
  $('#results').className = f.list ? 'stack compact' : 'cards'
  $('#results').innerHTML =
    result
      .map((c) =>
        f.list
          ? '<div class="row">' +
            tile(c) +
            '<b>' +
            name(c.id) +
            '</b> · ' +
            copies(s, c.id).length +
            ' im Besitz</div>'
          : tile(c),
      )
      .join('') || '<p>Keine passenden Karten.</p>'
}
function details(id, instance) {
  check(knownIds.has(id))
  const c = card(id),
    stack = copies(s, id),
    selected = stack.find((x) => x.instanceId === instance) || stack[0]
  const sell = saleOptions(stack)
  const rows = tiers
    .slice()
    .reverse()
    .map((t) => {
      const list = stack.filter((x) => x.variantId === t.id)
      if (!list.length) return ''
      const available = upgradeOptions(stack, t.id).length
      return `<section class="copies"><div class="spread"><b style="color:${t.color}">${list.length} × ${t.name}</b>
     ${available >= 5 ? B('confirmUpgrade:' + t.id + ':' + id, 'Upgrade · ' + higher(t.id).name, 'Sparkles', 'primary') : higher(t.id) ? '<small>' + available + ' / 5 frei</small>' : ''}</div>
     ${list
       .map(
         (x) => `<div class="copy ${x === selected ? 'chosen' : ''}">
       ${B('inspect:' + id + ':' + x.instanceId, face(d, c, t.id), '', 'bare mini')}
       <small>${date(x.obtainedAt)}${x.reserved ? '<br>Reserviert' : x === stack[0] ? '<br>Beste Karte' : ''}</small>
       ${B('favorite:' + x.instanceId, '', 'Heart', x.favorite ? 'primary' : 'plain', 'aria-label="Favorit" aria-pressed="' + x.favorite + '" ' + (x.reserved ? 'disabled' : ''))}
       ${sell.includes(x) ? B('confirmRecycle:' + x.instanceId, 'Verkaufen · ' + num(recycling(d, x)), '', 'sell') : ''}
       </div>`,
       )
       .join('')}</section>`
    })
    .join('')
  show(
    `<div class="cols detail"><div>${face(d, c, selected?.variantId || c.minimum)}</div><div class="stack">
   <h2>${h(c.name)} ${c.status === 'archived' ? '<span class="legacy">Legacy</span>' : ''}</h2><small>${numberLabel(c)} · ${h(item(d.editions, c.editionId).name)} · ${stack.length} im Besitz</small>
   ${c.description ? '<p>' + h(c.description) + '</p>' : ''}
   ${
     Object.keys(c.stats || {}).length
       ? '<div class="row">' +
         Object.entries(c.stats)
           .map(([k, v]) => '<b>' + h(k) + ' ' + h(v) + '</b>')
           .join('') +
         '</div>'
       : ''
   }
   ${rows || '<p>Zurzeit kein Exemplar im Besitz.</p>'}
   <small>Fünf freie Exemplare derselben Stufe ergeben eine Karte der nächsten Stufe, bis Legendary. Favoriten und reservierte Karten bleiben erhalten.</small>
   </div></div>`,
    'wide',
  )
}
function confirmAction(title, text, act, label) {
  show(
    '<div class="stack"><h2>' +
      title +
      '</h2><p>' +
      text +
      '</p><div class="row">' +
      B('close', 'Abbrechen') +
      B(act, label, 'Check', 'primary') +
      '</div></div>',
  )
}
function remaining(end) {
  const mins = Math.max(1, Math.ceil((Date.parse(end) - Date.now()) / 60000))
  return mins >= 1440
    ? Math.floor(mins / 1440) + ' Tage, ' + Math.floor((mins % 1440) / 60) + ' Std.'
    : Math.floor(mins / 60) + ' Std. ' + (mins % 60) + ' Min.'
}
function eventPage() {
  return (
    '<h1>Events</h1><div class="grid"><div class="panel stack"><h2>Tägliches Geschenk</h2>' +
    daily() +
    go('code', 'Gutschein einlösen') +
    '</div>' +
    d.events
      .filter((e) => e.enabled && (!e.end || Date.parse(e.end) > Date.now()))
      .map((e) => {
        const { rows, key } = eventReward(e),
          done = s.claimed[key]
        return (
          '<div class="panel stack" tabindex="-1" id="spotTarget-' +
          h(e.id) +
          '">' +
          (e.artwork ? '<img class="banner" src="' + imageURL(e.artwork) + '" alt="">' : '') +
          '<h2>' +
          h(e.name) +
          '</h2><small>' +
          (active(e) ? 'Aktiv' + (e.end ? ' · noch ' + remaining(e.end) : '') : 'Ab ' + date(e.start)) +
          '</small><p>' +
          h(e.description) +
          '</p>' +
          (e.target ? '<b>Fortschritt · ' + progress(d, s, e) + ' / ' + e.target + '</b>' : '') +
          (rows.length
            ? '<b>' +
              rewardText(rows) +
              '</b>' +
              B(
                'event:' + e.id,
                done ? 'Abgeholt' : 'Abholen',
                'Gift',
                'primary',
                done || !active(e) || (e.target && progress(d, s, e) < e.target) ? 'disabled' : '',
              )
            : go('booster', 'Booster ansehen')) +
          '</div>'
        )
      })
      .join('') +
    '</div>'
  )
}
function codes() {
  return (
    '<div class="panel stack narrow"><h1>Gutschein einlösen</h1><p>Jeder Code gilt einmal pro lokaler Sammlung. Offline gilt der letzte geladene Katalog.</p>' +
    field(
      'Sechs Buchstaben',
      '<input id="code" maxlength="8" autocapitalize="characters" placeholder="ABCDEF">',
    ) +
    B('redeem', 'Code einlösen', 'Ticket', 'primary') +
    '</div>'
  )
}
const historyCards = (e) => (e.cards || [e.card]).filter((c) => c && knownIds.has(c.cardId))
function discoveredTiers() {
  if (knownIds.size === Object.keys(s.seen).length) return Object.keys(s.variants).length
  const discovered = new Set(s.cards.map((c) => c.variantId))
  for (const entry of s.history) {
    for (const c of [...(entry.cards || []), ...(entry.inputs || []), entry.card])
      if (c && knownIds.has(c.cardId)) discovered.add(c.variantId)
  }
  for (const t of Object.values(s.trades))
    if (['committed', 'done'].includes(t.status))
      for (const c of t.incoming) if (knownIds.has(c.cardId)) discovered.add(c.variantId)
  return discovered.size
}
function profile() {
  const counts = {
    Karten: s.cards.length,
    Entdeckt: knownIds.size,
    Verschiedene: new Set(s.cards.map((x) => x.cardId)).size,
    'Entdeckte Seltenheiten': discoveredTiers(),
    'Booster geöffnet': count(s, 'open'),
    Getauscht: count(s, 'trade'),
    Verkauft: count(s, 'recycle'),
    Upgrades: count(s, 'upgrade'),
  }
  const labels = {
    start: 'Start',
    trade: 'Tausch',
    open: 'Booster geöffnet',
    upgrade: 'Upgrade',
    daily: 'Tagesgeschenk',
    event: 'Event',
    recycle: 'Verkauf',
    code: 'Gutschein',
    buy: 'Kauf',
    prepare: 'Tausch reserviert',
    ack: 'Tausch bestätigt',
    cancel: 'Tausch abgebrochen',
  }
  return (
    '<div class="spread"><h1>' +
    h(s.name) +
    ' <span class="score">' +
    I('Trophy') +
    ' ' +
    num(score(s)) +
    ' Punkte</span></h1>' +
    go('optionen', 'Profil bearbeiten') +
    '</div><p>Dabei seit ' +
    date(s.created) +
    '</p><details><summary>So zählt deine Sammlung</summary><p>Jedes Exemplar im Besitz zählt, auch Duplikate.</p>' +
    tiers
      .map(
        (t) =>
          '<div class="spread"><span style="color:' +
          t.color +
          '">' +
          t.name +
          '</span><b>' +
          s.cards.filter((x) => x.variantId === t.id).length +
          ' × ' +
          num(t.points) +
          '</b></div>',
      )
      .join('') +
    '</details><div class="grid">' +
    Object.entries(counts)
      .map(([k, v]) => '<div class="panel spread">' + k + '<h2>' + num(v) + '</h2></div>')
      .join('') +
    '</div><div class="cols">' +
    stats() +
    '</div>' +
    heading('Erfolge', 'Trophy') +
    d.achievements
      .filter((x) => x.enabled)
      .map(
        (x) =>
          '<div class="spread panel"><b>' +
          h(x.name) +
          '</b>' +
          rewardText(x.rewards) +
          '<span class="gold">' +
          (s.claimed['award:' + x.id] ? 'Erreicht' : progress(d, s, x) + ' / ' + x.target) +
          '</span></div>',
      )
      .join('') +
    '<details><summary>Verlauf</summary>' +
    s.history
      .slice()
      .reverse()
      .filter((e) => labels[e.type])
      .map(
        (e) =>
          '<p>' +
          date(e.time) +
          ' · ' +
          labels[e.type] +
          (e.quantity > 1 ? ' × ' + num(e.quantity) : '') +
          ' ' +
          (e.delta > 0 ? '+' : '') +
          (e.delta || '') +
          ' ' +
          (historyCards(e).length > 10
            ? cardCount(historyCards(e).length)
            : historyCards(e)
                .map((c) => name(c.cardId))
                .join(', ')) +
          '</p>',
      )
      .join('') +
    '</details>'
  )
}
function settings() {
  return (
    '<h1>Einstellungen</h1><div class="cols"><div class="stack panel">' +
    field('Anzeigename', '<input id="name" maxlength="40" value="' + h(s.name) + '">') +
    field(
      'Profilbild',
      '<select id="avatar">' + options(recent(), s.avatar, 'Zuletzt entdeckt') + '</select>',
    ) +
    '<label><input type="checkbox" id="still" ' +
    (s.settings.still ? 'checked' : '') +
    '>Animationen reduzieren</label><label><input id="audio" type="checkbox" ' +
    (s.settings.muted ? '' : 'checked') +
    '>Soundeffekte</label><label><input id="music" type="checkbox" ' +
    (s.settings.musicOff ? '' : 'checked') +
    '>Soundtrack</label>' +
    field(
      'Musiklautstärke',
      '<input id="volume" type="range" min="0" max="100" value="' + (s.settings.volume ?? 32) + '">',
    ) +
    B('save', 'Speichern', 'Save', 'primary') +
    '</div><div class="panel stack"><h2>Spielstand</h2><p>Deine Sammlung ist an dieses Browserprofil gebunden. Beim Löschen der Websitedaten geht der Spielstand verloren.</p>' +
    `<div class="versions" aria-live="polite">
      <small>App-Version ${appBuild} · <span id="appStatus"></span></small>
      <small>Katalog v${catalog.version} · <span id="catalogStatus"></span></small>
    </div>` +
    B('refresh', 'Aktualisieren', 'RefreshCw') +
    '</div></div>'
  )
}
let versionCheck
function checkVersions() {
  const app = $('#appStatus'),
    content = $('#catalogStatus')
  if (!app || !content) return
  versionCheck?.abort()
  const controller = new AbortController()
  versionCheck = controller
  if (!navigator.onLine) {
    app.textContent = content.textContent = 'Offline · Stand unbekannt'
    app.className = content.className = ''
    return
  }
  async function compare(el, path, key, current, valid) {
    el.textContent = 'Prüfe …'
    el.className = ''
    const stop = setTimeout(() => controller.abort(), 8000)
    try {
      const response = await fetch(path, { cache: 'no-store', signal: controller.signal })
      if (!response.ok) throw Error()
      const remote = (await response.json())[key]
      if (!valid(remote)) throw Error()
      if (controller !== versionCheck) return
      const same = remote === current
      el.className = same ? 'good' : 'gold'
      el.textContent = same
        ? 'Aktuell'
        : typeof remote === 'number' && remote < current
          ? 'Lokaler Stand neuer'
          : 'Update verfügbar'
    } catch {
      if (controller === versionCheck) el.textContent = 'Prüfung nicht möglich'
    } finally {
      clearTimeout(stop)
    }
  }
  compare(app, './app-version.json', 'build', appBuild, (v) => typeof v === 'string' && /^[a-f0-9]{10}$/.test(v))
  compare(content, './data/manifest.json', 'contentVersion', catalog.version, Number.isSafeInteger)
}
async function run(action) {
  check(!busy, 'Vorgang läuft.')
  busy = true
  try {
    let entry
    s = await commit(db, s.revision, (current) => {
      entry = apply(d, current, { id: uid(), ...action })
      return current
    })
    channel.postMessage(s.revision)
    modal.close()
    render()
    return entry
  } finally {
    busy = false
  }
}
async function refreshPlayer() {
  check(!busy && !session.active(), 'Bitte zuerst den Tausch verlassen.')
  if (!navigator.onLine || !navigator.serviceWorker) return location.reload()
  const reg = await navigator.serviceWorker.getRegistration()
  if (!reg) return location.reload()
  toast('Prüfe App-Version …')
  await reg.update()
  const next = reg.waiting || reg.installing
  if (next)
    await new Promise((resolve, reject) => {
      const stop = setTimeout(
        () => end('Update läuft noch. Bitte die App später erneut öffnen.'),
        45000,
      )
      function end(reason) {
        clearTimeout(stop)
        next.removeEventListener('statechange', changed)
        if (reason) reject(Error(reason))
        else resolve()
      }
      function changed() {
        if (next.state === 'redundant')
          return end('Update fehlgeschlagen. Die bisherige Version bleibt erhalten.')
        if (next.state === 'activated') return end()
        if (next.state === 'installed') {
          if (session.active() || busy)
            return end('Update bereit. Nach dem Tausch erneut aktualisieren.')
          next.postMessage('activate-update')
        }
      }
      next.addEventListener('statechange', changed)
      changed()
    })
  if (!busy && !session.active() && !modal.open) location.reload()
  else toast('Bitte die App nach dem aktuellen Vorgang neu öffnen.')
}
async function click(act, el) {
  const [type, key, id] = act.split(':')
  if (type === 'spotStep') return changeSpot(key)
  if (type === 'spotLink') {
    const b = liveSpots().find((b) => b.id === key)
    if (!b) {
      render()
      return toast('Dieses Angebot ist beendet.')
    }
    location.hash =
      b.link === 'album' ? 'album' : (b.link === 'boosters' ? 'booster' : 'events') + '/' + b.targetId
    return
  }
  if (type === 'go') {
    modal.close()
    location.hash = key
    if (key === route) render()
    return
  }
  if (type === 'tradeUI') return session.click(key, id)
  if (type === 'menu')
    return show(
      '<div class="stack"><h2>' +
        h(s.name) +
        ' <span class="score">' +
        num(score(s)) +
        ' Punkte</span></h2>' +
        Object.keys(routes).slice(4).map(nav).join('') +
        '<small>Katalog v' +
        catalog.version +
        ' · ' +
        (navigator.onLine && !catalog.warning ? 'Synchronisiert' : 'Lokale Version') +
        '</small></div>',
    )
  if (type === 'gift' || type === 'wallet')
    return show(
      '<div class="stack"><h2>' +
        coin() +
        ' ' +
        num(s.balance) +
        ' ' +
        h(d.economy.name) +
        '</h2><p>' +
        h(d.economy.name) +
        ' erhältst du für Erfolge, Events und verkaufte Karten.</p>' +
        daily() +
        go('events', 'Eventbelohnungen') +
        go('code', 'Gutschein einlösen') +
        go('booster', 'Booster kaufen') +
        '</div>',
    )
  if (type === 'odds') return odds(effective(d, item(d.boosters, key)))
  if (type === 'confirmBuy') return purchase(d, s, key)
  if (type === 'buy') {
    const quantity = $('#buyQty').valueAsNumber,
      price = Number(modal.querySelector('[data-purchase]').dataset.price)
    const result = await run({ type, key, quantity, price })
    sound('reward')
    return toast(num(result.quantity) + ' Booster gekauft')
  }
  if (type === 'confirmAll') return confirmPacks(d, s, key)
  if (type === 'openAll') {
    const entry = await run({ type, key })
    const first = item(d.boosters, Object.keys(entry.packs)[0])
    const title = num(entry.quantity) + ' Booster geöffnet'
    return opening({ ...first, name: title }, entry.cards.length, () => batchResults(entry, title))
  }
  if (type === 'confirmUpgrades') return confirmUpgrades(d, s)
  if (type === 'upgradeAll') {
    const entry = await run({ type })
    return batchResults(entry, upgradeCount(entry.quantity) + ' abgeschlossen')
  }
  if (type === 'open') {
    const entry = await run({ type, key })
    reveal = {
      cards: entry.bonus ? [...entry.cards, { bonus: entry.bonus }] : entry.cards,
      index: 0,
      pack: item(d.boosters, key).name,
    }
    return opening(item(d.boosters, key), reveal.cards.length, revealView)
  }
  if (type === 'next' || type === 'skip') {
    reveal.index = type === 'skip' ? reveal.cards.length : reveal.index + 1
    return revealView()
  }
  if (type === 'filters') {
    filters.extra = !filters.extra
    $('#extra').hidden = !filters.extra
    return
  }
  if (type === 'list' || type === 'reset') {
    if (type === 'list') filters.list = !filters.list
    else filters = { tags: [] }
    return render()
  }
  if (type === 'card') return details(key)
  const x = s.cards.find((c) => c.instanceId === key)
  if (type === 'inspect') return details(key, id)
  if (type === 'favorite') {
    const top = modal.scrollTop
    await run({ type, key })
    details(x.cardId, key)
    modal.scrollTop = top
    return
  }
  if (type === 'confirmRecycle')
    return confirmAction(
      'Karte verkaufen?',
      name(x.cardId) +
        ' · ' +
        tier(x.variantId).name +
        ' für ' +
        num(recycling(d, x)) +
        ' ' +
        h(d.economy.name) +
        ' verkaufen?',
      'recycle:' + key,
      'Verkaufen',
    )
  if (type === 'confirmUpgrade')
    return confirmAction(
      'Upgrade',
      name(id) + '<br>5 × ' + tier(key).name + ' → 1 × ' + higher(key).name,
      'upgrade:' + key + ':' + id,
      'Upgrade bestätigen',
    )
  if (type === 'upgrade') {
    const e = await run({ type, key, cardId: id })
    reveal = { cards: [e.card], index: 0, pack: 'Upgrade' }
    return revealView()
  }
  if (type === 'redeem') {
    let hash = await coupon($('#code').value)
    const previous = new Set(s.cards.map((c) => c.instanceId))
    await run({ type: 'code', key: hash })
    const cards = s.cards.filter((c) => !previous.has(c.instanceId))
    if (cards.length) {
      reveal = { cards, index: 0, pack: 'Gutschein eingelöst' }
      return revealView()
    }
    return toast(
      'Eingelöst · ' +
        rewardText(d.codes.find((c) => c.codeHash === hash).rewards).replace(/&amp;/g, '&'),
    )
  }
  if (type === 'save') {
    await run({
      type: 'profile',
      name: $('#name').value,
      avatar: $('#avatar').value,
      settings: {
        still: $('#still').checked,
        muted: !$('#audio').checked,
        musicOff: !$('#music').checked,
        volume: Number($('#volume').value),
      },
    })
    sound('reward')
    return toast('Gespeichert')
  }

  if (type === 'refresh') return refreshPlayer()
  if (type === 'daily' || type === 'event') {
    const before = s
    const entry = await run({ type, key })
    return rewardView(before, entry)
  }
  if (type === 'recycle') {
    const e = await run({ type, key })
    sound('reward')
    details(x.cardId)
    toast('Verkauft · +' + e.delta)
  }
}
function navigate() {
  const [page, target] = location.hash.slice(1).split('/')
  route = Object.hasOwn(routes, page) ? page : 'start'
  if (route === 'start') spotChanged = Date.now()
  modal.close()
  render()
  $('#content').classList.add('routeIn')
  scrollTo(0, 0)
  if (target && ['booster', 'events'].includes(route)) {
    const row = document.getElementById('spotTarget-' + target)
    row?.focus({ preventScroll: true })
    row?.scrollIntoView({ block: 'center' })
  }
}
async function start() {
  await guide()
  installSfx()
  hook(click)
  db = await openDB('player')
  catalog = await load(db, true)
  d = playable(catalog.data)
  s = await update(db, 'state', (current) => initialize(d, current, catalog.ranks))
  channel.onmessage = async () => {
    if (!busy) {
      s = await update(db, 'state')
      modal.close()
      render()
    }
  }
  window.onhashchange = navigate
  window.ononline = window.onoffline = () => {
    if (route === 'optionen') return checkVersions()
    if (!modal.open) render()
  }
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.id === 'lobby') $('button[data-act="tradeUI:join"]').click()
    if (e.key === 'Enter' && e.target.id === 'code') $('button[data-act=redeem]').click()
  })
  let startTouch
  modal.addEventListener(
    'touchstart',
    (e) => {
      startTouch = e.touches.length === 1 && e.target.closest('.reveal .single') ? e.touches[0] : null
    },
    { passive: true },
  )
  modal.addEventListener(
    'touchend',
    (e) => {
      if (!startTouch) return
      const finger = e.changedTouches[0]
      const dx = finger.clientX - startTouch.clientX,
        dy = finger.clientY - startTouch.clientY
      startTouch = null
      if (
        Math.abs(dx) > 55 &&
        Math.abs(dx) > Math.abs(dy) * 1.5 &&
        modal.querySelector('.reveal .single')
      ) {
        if (e.cancelable) e.preventDefault()
        click('next')
      }
    },
    { passive: false },
  )
  navigate()
  const tick = () => {
    tickSpots()
    tickTimers(d, () => {
      if (['start', 'booster'].includes(route)) render()
    })
  }
  setInterval(tick, 1000)
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && route === 'optionen') checkVersions()
    if (!document.hidden) tick()
  })
  setInterval(() => {
    if (!document.hidden && route === 'optionen') checkVersions()
    if (!modal.open && ['start', 'events', 'booster'].includes(route)) render()
  }, 60000)
}
start().catch(fail)
