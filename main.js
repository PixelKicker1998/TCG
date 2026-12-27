import { imageURL } from './shared/images.js'
import { opening } from './shared/opening.js'
import { installSfx, mute, sound } from './shared/sound.js'
import { check, uid, item, coupon, ordered, rank, active, pool } from './shared/rules.js'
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
  candidates,
  recipe,
  ready,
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
  fail,
} from './shared/ui.js'
import { trees } from './shared/tree.js'
import { trade } from './trade.js'
const routes = {
  start: ['Start', 'House'],
  booster: ['Booster', 'Layers'],
  album: ['Album', 'BookOpen'],
  tausch: ['Tausch', 'ArrowLeftRight'],
  evolution: ['Evolution', 'Dna'],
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
  reveal,
  selection
const channel = new BroadcastChannel('dentara:' + new URL('.', location.href).pathname)
const card = (id) => item(d.cards, id),
  variant = (id) => item(d.variants, id),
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
const visible = () => ordered(d).filter((c) => c.status === 'published' || s.seen[c.id])
const totalPacks = () => Object.values(s.packs).reduce((a, b) => a + b, 0)
const recent = () => Object.keys(s.seen).reverse().map(card)
const avatar = () => card(s.seen[s.avatar] ? s.avatar : Object.keys(s.seen).at(-1)).artwork
const session = trade({
  get: () => ({ d, s }),
  run,
  render: () => {
    if (route === 'tausch') render()
  },
})
function render() {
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
    Object.keys(routes).slice(0, 6).map(nav).join('') +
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
      (Object.keys(s.seen).length ? '<img alt="" src="' + imageURL(avatar()) + '">' : I('User')) +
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
      evolution,
      profil: profile,
      code: codes,
      optionen: settings,
      tausch: session.view,
    }[route]() +
    '</main>'
  if (route === 'album') filter()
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
function home() {
  const b =
      d.boosters.find((x) => s.packs[x.id]) || d.boosters.find((x) => available(d, x)) || d.boosters[0],
    n = (b && s.packs[b.id]) || 0
  if (!b)
    return (
      '<section class="hero empty"><div class="intro"><div class="eyebrow">' +
      I('Sparkles', 18) +
      ' Sammelalbum</div><h1>' +
      h(d.config.title) +
      '</h1><p>' +
      (d.cards.length
        ? 'Deine Sammlung ist bereit. Entdecke die erste Edition im Album.'
        : 'Die erste Edition erscheint hier, sobald sie veröffentlicht ist.') +
      '</p><div class="row">' +
      (d.cards.length
        ? B('go:album', 'Album ansehen', 'BookOpen', 'primary')
        : B('refresh', 'Aktualisieren', 'RefreshCw', 'primary')) +
      go('code', 'Code einlösen') +
      '</div></div><img class="packs" alt="" src="' +
      imageURL('shared/packs.dta') +
      '"></section><div class="grid dashboard"><div class="panel stack">' +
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
      .filter((x) => x.type === 'evolve')
      .reverse()
      .slice(0, 3)
  return (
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
    (editions.length === 1
      ? 'Edition ' + String(editions[0].order + 1).padStart(2, '0')
      : 'Spezialbooster') +
    '</div><h1>' +
    h(b.name) +
    '</h1><p>' +
    h(b.description) +
    '</p><div class="row">' +
    (n
      ? B('open:' + b.id, 'Booster öffnen <span>' + n + '</span>', 'Layers', 'primary')
      : B('go:booster', 'Booster auswählen', 'Layers', 'primary')) +
    (n ? go('booster', 'Alle Booster') : '') +
    '</div></div><img class="packs" alt="" src="' +
    imageURL(b.artwork || 'shared/foil.dta') +
    '"></section>' +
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
      ? heading('Letzte Evolutionen', 'Dna') +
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
    ' ungeöffnet</span></div><div class="grid shop">' +
    d.boosters
      .filter((b) => available(d, b) || s.packs[b.id])
      .map((base) => {
        const b = effective(d, base),
          r = b.minimum && item(d.rarities, b.minimum),
          n = s.packs[b.id] || 0
        return (
          '<article class="panel stack"><img alt="" src="' +
          imageURL(b.artwork || 'shared/foil.dta') +
          '"><h2>' +
          h(b.name) +
          '</h2><p>' +
          b.size +
          ' Karten' +
          (r ? ' · mind. 1 × ' + h(r.name) : '') +
          '</p>' +
          B('odds:' + b.id, 'Inhalt & Chancen', 'CircleHelp', 'link') +
          B('open:' + b.id, 'Öffnen (' + n + ')', 'Layers', 'primary', n ? '' : 'disabled') +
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
  const list = pool(d, b),
    rs = d.rarities.filter((r) => list.some((c) => c.rarityId === r.id)),
    w = (r) => b.weights[r.id] ?? r.weight,
    total = rs.reduce((n, r) => n + w(r), 0)
  show(
    '<div class="stack"><h2>' +
      h(b.name) +
      '</h2><p>' +
      h(b.description) +
      '</p><b>' +
      list.length +
      ' mögliche Karten</b>' +
      rs
        .map(
          (r) =>
            '<div class="spread"><span style="color:' +
            r.color +
            '">' +
            h(r.name) +
            '</span>' +
            ((w(r) / total || 0) * 100).toFixed(2) +
            ' %</div>',
        )
        .join('') +
      '<p>Grundchancen vor Garantien und Duplikatschutz. ' +
      (b.protection ? 'Neue Karten werden bevorzugt. ' : '') +
      (b.duplicates ? 'Mehrfachziehungen möglich.' : 'Keine Mehrfachziehungen.') +
      '</p>' +
      b.guaranteed.map((id) => 'Garantiert · ' + name(id)).join('<br>') +
      '</div>',
  )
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
        ? '<div class="cards">' +
          cards
            .map(
              (c) =>
                '<div>' +
                face(d, card(c.cardId), c.variantId) +
                '<small>' +
                (c.fresh ? 'Neu · ' : '') +
                h(variant(c.variantId).name) +
                '</small></div>',
            )
            .join('') +
          '</div>' +
          B('close', 'Fertig', 'Check', 'primary')
        : '<button class="single bare" data-act="next" aria-label="Nächste Karte">' +
          face(d, card(x.cardId), x.variantId) +
          '</button><b class="gold">' +
          (x.fresh ? 'Neu entdeckt · ' : '') +
          h(variant(x.variantId).name) +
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
  return (
    '<div class="spread"><h1>Sammelalbum</h1>' +
    B('list', filters.list ? 'Raster' : 'Liste', filters.list ? 'LayoutGrid' : 'List') +
    '</div><div id="progress" class="cols"></div><div id="filters" class="stack"><div class="row"><input data-filter="query" type="search" aria-label="Karten suchen" placeholder="Karten suchen …" value="' +
    h(filters.query) +
    '">' +
    select(
      'edition',
      d.editions.slice().sort((a, b) => a.order - b.order),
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
        'Evolutionen',
        'Entwickelbar',
      ],
      'Alle Karten',
    ) +
    B('filters', 'Filter', 'SlidersHorizontal') +
    '</div><div id="extra" ' +
    (filters.extra ? '' : 'hidden') +
    '><div class="stack panel"><div class="row">' +
    select('rarity', d.rarities, 'Alle Seltenheiten') +
    select('variant', d.variants, 'Alle Varianten') +
    select(
      'sort',
      [
        'Nummer',
        'Edition',
        'Seltenheit',
        'Familie',
        'Stufe',
        'Entdeckungsdatum',
        'Anzahl',
        'Name',
        'Kategorie',
      ],
      'Evolutionsweg',
    ) +
    select('mode', ['ODER'], 'UND') +
    '</div><div class="row">' +
    d.categories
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
  const tags = (c) => (s.seen[c.id] || d.config.hiddenTags ? c.categoryIds : [])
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
      (!f.rarity || c.rarityId === f.rarity) &&
      (!f.variant || x.some((y) => y.variantId === f.variant)) &&
      (!f.tags.length || f.tags[f.mode ? 'some' : 'every']((t) => tags(c).includes(t))) &&
      (!f.state ||
        {
          Unentdeckt: !k,
          Entdeckt: k,
          'Im Besitz': x.length,
          Fehlend: !x.length,
          Duplikate: x.length > 1,
          Favoriten: x.some((y) => y.favorite),
          Tauschbar: x.some(free),
          Evolutionen: c.isEvolution,
          Entwickelbar: d.evolutions.some(
            (r) => r.ingredients.some((i) => i.cardId === id) && ready(d, s, r),
          ),
        }[f.state])
    )
  })
  const sort = (c) =>
    ({
      Nummer: c.collectionOrder,
      Edition: item(d.editions, c.editionId).order,
      Seltenheit: -rank(d, c),
      Familie: c.family,
      Stufe: c.stage,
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
  const c = card(id),
    mine = copies(s, id),
    x = mine.find((c) => c.instanceId === instance) || mine[0]
  check(s.seen[id])
  show(
    '<div class="cols detail"><div>' +
      face(d, c, x?.variantId) +
      '</div><div class="stack"><h2>' +
      h(c.name) +
      '</h2><small>' +
      numberLabel(c) +
      ' · ' +
      h(item(d.editions, c.editionId).name) +
      ' · Stufe ' +
      c.stage +
      '</small><p>' +
      h(c.description) +
      '</p><div class="row">' +
      Object.entries(c.stats || {})
        .map(([k, v]) => '<b>' + h(k) + ' ' + h(v) + '</b>')
        .join('') +
      '</div>' +
      (x
        ? field(
            'Exemplare (' + mine.length + ')',
            '<select id="instance">' +
              mine
                .map((u, i) =>
                  opt(
                    u.instanceId,
                    i +
                      1 +
                      ' · ' +
                      variant(u.variantId).name +
                      ' · ' +
                      date(u.obtainedAt) +
                      (u.reserved ? ' · reserviert' : ''),
                    x.instanceId,
                  ),
                )
                .join('') +
              '</select>',
          ) +
          '<div class="row">' +
          B('favorite:' + x.instanceId, 'Favorit', 'Heart', x.favorite ? 'primary' : '') +
          B(
            'locked:' + x.instanceId,
            x.locked ? 'Gesperrt' : 'Sperren',
            x.locked ? 'Lock' : 'LockOpen',
            x.locked ? 'primary' : '',
          ) +
          '</div>' +
          B(
            'confirmRecycle:' + x.instanceId,
            'Recyceln · +' + recycling(d, x) + ' ' + h(d.economy.name),
            'RefreshCw',
            '',
            free(x) ? '' : 'disabled',
          ) +
          d.variants
            .filter(
              (v) =>
                v.from &&
                !v.archived &&
                c.availableVariants.includes(v.id) &&
                c.availableVariants.includes(v.from),
            )
            .map((v) => B('recipe:' + v.id + ':' + id, 'Veredeln · ' + h(v.name), 'WandSparkles'))
            .join('')
        : '<p>Derzeit kein Exemplar im Besitz.</p>') +
      (d.evolutions.some((r) => r.ingredients.some((i) => i.cardId === id))
        ? go('evolution', 'Evolutionen ansehen')
        : '') +
      '</div></div>',
    'wide',
  )
  if (x) $('#instance').onchange = (e) => details(id, e.target.value)
}
function evolution() {
  return (
    '<h1>Evolutionen</h1><div class="stack">' +
    trees(d, {
      recipes: d.evolutions.filter((r) => available(d, r)),
      known: (id) => !!s.seen[id],
      possible: (r) => ready(d, s, r),
      link: (c, rules) => {
        let options = rules.filter((r) => r.resultCardId === c.id)
        return options.length
          ? 'recipe:' + (options.find((r) => ready(d, s, r)) || options[0]).id
          : s.seen[c.id]
            ? 'card:' + c.id
            : ''
      },
    }) +
    '</div><p>Wähle einen Pfad, um die Zutaten zu prüfen. Geschützte Exemplare bleiben erhalten.</p><div class="grid paths">' +
    d.evolutions
      .filter((r) => available(d, r))
      .map((r) => {
        const c = card(r.resultCardId),
          ok = ready(d, s, r)
        return (
          '<div class="panel stack ' +
          (ok ? 'possible' : '') +
          '"><div class="spread"><b>' +
          h(c.family || 'Evolution') +
          ' · Stufe ' +
          c.stage +
          '</b><small>' +
          r.cost +
          ' ' +
          h(d.economy.name) +
          '</small></div><div class="path">' +
          r.ingredients
            .map(
              (i) =>
                '<div>' +
                tile(card(i.cardId), false) +
                '<small>' +
                candidates(d, s, i).length +
                ' / ' +
                i.quantity +
                '</small></div>',
            )
            .join('<span>+</span>') +
          I('ArrowRight', 28) +
          tile(c, false) +
          '</div>' +
          B('recipe:' + r.id, ok ? 'Entwickeln' : 'Zutaten prüfen', 'Dna', ok ? 'primary' : '') +
          '</div>'
        )
      })
      .join('') +
    '</div>'
  )
}
function choose(key, id) {
  const r = recipe(d, key, id)
  selection = { type: id ? 'fusion' : 'evolve', key, cardId: id, r }
  show(
    '<div class="stack"><h2>' +
      (id ? 'Veredelung' : 'Evolution') +
      '</h2><b>' +
      name(r.resultCardId) +
      ' · ' +
      h(variant(r.variantId).name) +
      '</b>' +
      r.ingredients
        .map((i) => {
          const list = candidates(d, s, i, r.exact)
          return (
            '<div><div class="spread"><b>' +
            name(i.cardId) +
            '</b><span class="' +
            (list.length >= i.quantity ? 'good' : 'muted') +
            '">' +
            list.length +
            ' / ' +
            i.quantity +
            '</span></div><small>' +
            (i.minimum
              ? 'Mindestens ' + h(variant(i.minimum).name)
              : r.exact
                ? h(variant(r.exact).name)
                : 'Alle Varianten') +
            '</small>' +
            list
              .map(
                (x, j) =>
                  '<label><input type="checkbox" name="use" value="' +
                  x.instanceId +
                  '" ' +
                  (j < i.quantity ? 'checked' : '') +
                  '>' +
                  h(variant(x.variantId).name) +
                  ' · ' +
                  date(x.obtainedAt) +
                  ' · ' +
                  x.instanceId.slice(0, 6) +
                  '</label>',
              )
              .join('') +
            '</div>'
          )
        })
        .join('') +
      '<p>' +
      (r.consume ? 'Zutaten werden verbraucht.' : 'Zutaten bleiben erhalten.') +
      ' Kosten · ' +
      r.cost +
      ' ' +
      h(d.economy.name) +
      '</p>' +
      B('craft', 'Auswahl prüfen', 'Check', 'primary', ready(d, s, r) ? '' : 'disabled') +
      '</div>',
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
          '<div class="panel stack">' +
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
function profile() {
  const counts = {
    Karten: s.cards.length,
    Entdeckt: Object.keys(s.seen).length,
    Verschiedene: new Set(s.cards.map((x) => x.cardId)).size,
    Varianten: Object.keys(s.variants).length,
    'Booster geöffnet': count(s, 'open'),
    Getauscht: count(s, 'trade'),
    Entwickelt: count(s, 'evolve'),
    Recycelt: count(s, 'recycle'),
    Veredelt: count(s, 'fusion'),
  }
  const labels = {
    start: 'Start',
    trade: 'Tausch',
    open: 'Booster geöffnet',
    evolve: 'Evolution',
    fusion: 'Veredelung',
    daily: 'Tagesgeschenk',
    event: 'Event',
    recycle: 'Recycling',
    code: 'Gutschein',
    buy: 'Kauf',
    prepare: 'Tausch reserviert',
    ack: 'Tausch bestätigt',
    cancel: 'Tausch abgebrochen',
  }
  return (
    '<div class="spread"><h1>' +
    h(s.name) +
    '</h1>' +
    go('optionen', 'Profil bearbeiten') +
    '</div><p>Dabei seit ' +
    date(s.created) +
    '</p><div class="grid">' +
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
          ' ' +
          (e.delta > 0 ? '+' : '') +
          (e.delta || '') +
          ' ' +
          (e.cards || [e.card])
            .filter(Boolean)
            .map((c) => name(c.cardId))
            .join(', ') +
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
    '>Soundeffekte</label>' +
    B('save', 'Speichern', 'Save', 'primary') +
    '</div><div class="panel stack"><h2>Spielstand</h2><p>Deine Sammlung ist an dieses Browserprofil gebunden. Beim Löschen der Websitedaten geht der Spielstand verloren.</p>' +
    '<small>Katalog v' +
    catalog.version +
    ' · ' +
    (navigator.onLine ? 'Online' : 'Offline') +
    '</small>' +
    B('refresh', 'Aktualisieren', 'RefreshCw') +
    '</div></div>'
  )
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
async function click(act, el) {
  const [type, key, id] = act.split(':')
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
        '</h2>' +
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
        ' erhältst du für Erfolge, Events und recycelte Karten.</p>' +
        daily() +
        go('events', 'Eventbelohnungen') +
        go('code', 'Gutschein einlösen') +
        go('booster', 'Booster kaufen') +
        '</div>',
    )
  if (type === 'odds') return odds(effective(d, item(d.boosters, key)))
  if (type === 'confirmBuy') {
    const b = effective(d, item(d.boosters, key))
    return confirmAction(
      h(b.name),
      b.price + ' ' + h(d.economy.name) + ' für ' + b.size + ' Karten?',
      'buy:' + key,
      'Kaufen',
    )
  }
  if (type === 'open') {
    const entry = await run({ type, key })
    reveal = {
      cards: entry.cards,
      index: 0,
      pack: item(d.boosters, key).name,
    }
    return opening(item(d.boosters, key), entry.cards.length, revealView)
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
  if (type === 'favorite' || type === 'locked') {
    await run({ type, key })
    return details(x.cardId, key)
  }
  if (type === 'confirmRecycle')
    return confirmAction(
      'Recyceln?',
      (copies(s, x.cardId).length === 1 ? '<b class="error">Letztes Exemplar!</b> ' : '') +
        name(x.cardId) +
        ' gegen ' +
        recycling(d, x) +
        ' ' +
        h(d.economy.name) +
        ' eintauschen?',
      'recycle:' + key,
      'Recyceln',
    )
  if (type === 'recipe') return choose(key, id)
  if (type === 'craft') {
    const ids = [...modal.querySelectorAll(':checked')].map((x) => x.value),
      r = selection.r
    selection.ids = ids
    for (const i of r.ingredients)
      check(
        candidates(d, s, i, r.exact).filter((x) => ids.includes(x.instanceId)).length === i.quantity,
        'Bitte genau die benötigten Exemplare wählen.',
      )
    const last = r.consume && r.ingredients.some((i) => copies(s, i.cardId).length === i.quantity)
    return confirmAction(
      'Auswahl bestätigen',
      (last ? '<b class="error">Letztes Exemplar wird verbraucht!</b><br>' : '') +
        r.ingredients.map((i) => i.quantity + ' × ' + name(i.cardId)).join(' + ') +
        (r.consume ? ' verbrauchen' : ' behalten') +
        ' · ' +
        r.cost +
        ' ' +
        h(d.economy.name) +
        '<br>Ergebnis · ' +
        name(r.resultCardId) +
        ' (' +
        h(variant(r.variantId).name) +
        ')',
      'finish',
      'Bestätigen',
    )
  }
  if (type === 'finish') {
    const e = await run(selection)
    reveal = { cards: [e.card], index: 0, pack: e.type === 'fusion' ? 'Veredelt' : 'Entwickelt' }
    return revealView()
  }
  if (type === 'redeem') {
    let hash = await coupon($('#code').value)
    await run({ type: 'code', key: hash })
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
      settings: { still: $('#still').checked, muted: !$('#audio').checked },
    })
    sound('reward')
    return toast('Gespeichert')
  }

  if (type === 'refresh') return location.reload()
  if (['daily', 'event', 'buy', 'recycle'].includes(type)) {
    let e = await run({ type, key })
    sound('reward')
    toast(
      type === 'buy'
        ? 'Booster gekauft'
        : type === 'recycle'
          ? 'Recycelt · +' + e.delta
          : 'Belohnung abgeholt',
    )
  }
}
function navigate() {
  route = Object.hasOwn(routes, location.hash.slice(1)) ? location.hash.slice(1) : 'start'
  modal.close()
  render()
  scrollTo(0, 0)
}
async function start() {
  installSfx()
  hook(click)
  db = await openDB('player')
  catalog = await load(db)
  d = catalog.data
  s = await update(db, 'state', (current) => initialize(d, current))
  channel.onmessage = async () => {
    if (!busy) {
      s = await update(db, 'state')
      modal.close()
      render()
    }
  }
  window.onhashchange = navigate
  window.ononline = window.onoffline = () => {
    if (!modal.open && route !== 'optionen') render()
  }
  document.addEventListener('keydown', (e) => {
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
  setInterval(() => {
    if (!modal.open && ['start', 'events', 'booster', 'evolution'].includes(route)) render()
  }, 60000)
}
start().catch(fail)
